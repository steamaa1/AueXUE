import type { CloudflareEnv } from '../../types/env'
import type { MusicChkLevel, MusicChkSize } from '../../types/siteSettings'
import { resolveChkszKey } from './secret'
import { MusicError } from './types'

/**
 * ChKSz API 客户端（https://api.chksz.com）。
 *
 * - apikey 由 secret.ts 解析（后台私有表优先、环境变量兜底），绝不写入响应或日志；
 * - 业务错误统一转成带中文说明的 ChkszError，前端直接展示 message；
 * - 仅用到的接口：网易云解析/歌单/歌词、QQ 音乐点歌、酷狗点歌。
 */

const CHKSZ_BASE_URL = 'https://api.chksz.com'
const CHKSZ_TIMEOUT_MS = 12000

export class ChkszError extends MusicError {
  code?: number

  constructor(message: string, status = 502, code?: number) {
    super(message, status)
    this.name = 'ChkszError'
    this.code = code
  }
}

export interface ChkszResponse<T> {
  code?: number
  msg?: string
  data?: T
}

export interface ChkszSongData {
  id?: number | string
  url?: string
  br?: number
  level?: string
  size?: number
  md5?: string
  name?: string
  artist?: string
  album?: string
  picUrl?: string
}

export interface ChkszPlaylistTrack {
  id?: number | string
  name?: string
  ar?: Array<{ name?: string }>
  al?: { name?: string, picUrl?: string }
}

export interface ChkszPlaylistData {
  id?: number | string
  name?: string
  coverImgUrl?: string
  trackCount?: number
  creator?: { nickname?: string }
  tracks?: ChkszPlaylistTrack[]
}

export interface ChkszLyricData {
  lrc?: string
  tlyric?: string
  romalrc?: string
  klyric?: string
  yrc?: string
  ytlrc?: string
  yromalrc?: string
}

/** QQ / 酷狗点歌接口返回的歌曲详情（顶层字段，不包 data） */
export interface ChkszSingleData {
  name?: string
  singer?: string
  album?: string
  url?: string
  cover?: string
  lrc?: string
  mid?: string
  id?: string
  interval?: string
  bitrate?: string
  format?: string
}

function describeChkszError(status: number, detail: string, retryAfter: string | null): string {
  switch (status) {
    case 400:
      return detail || 'ChKSz 请求参数错误'
    case 401:
      return 'ChKSz API Key 无效或缺少授权，请检查后台填写的 Key 或 Worker 环境变量 CHKSZ_API_KEY'
    case 402:
      return 'ChKSz 今日免费额度已用尽，请明日再试或为该 Key 充值额度'
    case 403:
      return `ChKSz 拒绝访问：${detail || 'Key 或 IP 被封禁'}`
    case 429:
      return `ChKSz 请求过于频繁${retryAfter ? `，请 ${retryAfter} 秒后再试` : '，请稍后再试'}`
    case 503:
      return 'ChKSz 服务暂时不可用，请稍后重试'
    default:
      return `ChKSz 请求失败（${status}）${detail ? `：${detail}` : ''}`
  }
}

export type MusicFetch = typeof fetch

export async function chkszRequest<T>(
  env: CloudflareEnv,
  path: string,
  params: Record<string, string | number | undefined>,
  fetchImpl: MusicFetch = fetch,
): Promise<ChkszResponse<T>> {
  const { key } = await resolveChkszKey(env)
  if (!key)
    throw new ChkszError('未配置 ChKSz API Key，请在后台音乐设置填写，或配置 Worker 环境变量 CHKSZ_API_KEY', 503)

  const url = new URL(path, CHKSZ_BASE_URL)
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== '')
      url.searchParams.set(name, String(value))
  }
  url.searchParams.set('apikey', key)

  let response: Response
  try {
    response = await fetchImpl(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(CHKSZ_TIMEOUT_MS),
    })
  }
  catch {
    throw new ChkszError('ChKSz API 请求失败或超时，请稍后重试', 504)
  }

  let payload: ChkszResponse<T> | null = null
  try {
    payload = await response.json() as ChkszResponse<T>
  }
  catch {
    payload = null
  }

  if (!response.ok) {
    const detail = typeof payload?.msg === 'string' ? payload.msg : ''
    const retryAfter = response.headers.get('Retry-After')
    throw new ChkszError(
      describeChkszError(response.status, detail, retryAfter),
      response.status,
      typeof payload?.code === 'number' ? payload.code : response.status,
    )
  }

  if (payload && typeof payload.code === 'number' && payload.code !== 200)
    throw new ChkszError(describeChkszError(payload.code, payload.msg || '', null), 502, payload.code)

  return payload || {}
}

export async function chkszSong(
  env: CloudflareEnv,
  id: string,
  level: MusicChkLevel,
  fetchImpl: MusicFetch = fetch,
): Promise<ChkszSongData> {
  const payload = await chkszRequest<ChkszSongData>(env, '/api/163_music', { id, level, type: 'json' }, fetchImpl)
  const data = payload.data
  if (!data || !data.url)
    throw new ChkszError('ChKSz 未返回可播放地址（可能无版权或该音质不可用）', 502)
  return data
}

export async function chkszPlaylist(
  env: CloudflareEnv,
  id: string,
  fetchImpl: MusicFetch = fetch,
): Promise<ChkszPlaylistData> {
  const payload = await chkszRequest<ChkszPlaylistData>(env, '/api/163_playlist', { id }, fetchImpl)
  const data = payload.data
  if (!data || !Array.isArray(data.tracks))
    throw new ChkszError('ChKSz 未返回歌单曲目', 502)
  return data
}

export async function chkszLyric(
  env: CloudflareEnv,
  id: string,
  fetchImpl: MusicFetch = fetch,
): Promise<ChkszLyricData> {
  const payload = await chkszRequest<ChkszLyricData>(env, '/api/163_lyric', { id }, fetchImpl)
  return payload.data || {}
}

export async function chkszQqSong(
  env: CloudflareEnv,
  options: { msg?: string, n?: number, mid?: string, size: MusicChkSize },
  fetchImpl: MusicFetch = fetch,
): Promise<ChkszSingleData> {
  const payload = await chkszRequest<ChkszSingleData>(env, '/api/qq_music', {
    msg: options.msg,
    n: options.n,
    mid: options.mid,
    size: options.size,
    type: 'json',
  }, fetchImpl) as ChkszSingleData & ChkszResponse<ChkszSingleData>
  if (!payload.url)
    throw new ChkszError('ChKSz 未返回 QQ 音乐播放地址（可能无版权或该音质不可用）', 502)
  return payload
}

export async function chkszKugouSong(
  env: CloudflareEnv,
  options: { msg?: string, n?: number, id?: string, size: MusicChkSize },
  fetchImpl: MusicFetch = fetch,
): Promise<ChkszSingleData> {
  const payload = await chkszRequest<ChkszSingleData>(env, '/api/kugou_music', {
    msg: options.msg,
    n: options.n,
    id: options.id,
    size: options.size,
    type: 'json',
  }, fetchImpl) as ChkszSingleData & ChkszResponse<ChkszSingleData>
  if (!payload.url)
    throw new ChkszError('ChKSz 未返回酷狗音乐播放地址（可能无版权或该音质不可用）', 502)
  return payload
}
