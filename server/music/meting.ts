import type { MusicSettings } from '../../types/siteSettings'
import type { MusicAudio } from './types'
import type { MusicFetch } from './chksz'
import { MusicError } from './types'

/**
 * Meting API 适配。
 *
 * 以前由前端 Meting.js 直接请求 i-meto，现在统一由 Worker 拉取并规范化成
 * APlayer 音频数组，前端只消费 /api/music/list 这一种协议。
 */

const METING_API = 'https://api.i-meto.com/meting/api'
/** i-meto 偶尔响应很慢（歌单较大时需要数秒），留足超时时间 */
const METING_TIMEOUT_MS = 30000

export function buildMetingUrl(
  music: Pick<MusicSettings, 'server' | 'type' | 'id'>,
  random: number | string = Math.random(),
): string {
  const params = new URLSearchParams({
    server: music.server,
    type: music.type,
    id: music.id,
    r: String(random),
  })
  return `${METING_API}?${params.toString()}`
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** 把 Meting API 返回的数组规范成 APlayer 需要的字段（name/title、artist/author、cover/pic 等差异在这里抹平） */
export function normalizeMetingItems(input: unknown): MusicAudio[] {
  if (!Array.isArray(input))
    throw new MusicError('Meting 接口返回格式异常', 502)

  const list = input
    .map((item): MusicAudio | null => {
      if (!item || typeof item !== 'object')
        return null
      const raw = item as Record<string, unknown>
      const url = text(raw.url)
      if (!url)
        return null
      const type = text(raw.type)
      return {
        name: text(raw.name) || text(raw.title) || '未知歌曲',
        artist: text(raw.artist) || text(raw.author) || '未知歌手',
        url,
        cover: text(raw.cover) || text(raw.pic) || '',
        lrc: text(raw.lrc) || '',
        ...(type ? { type } : {}),
      }
    })
    .filter((item): item is MusicAudio => Boolean(item))

  if (!list.length)
    throw new MusicError('Meting 接口未返回可播放的歌曲', 502)
  return list
}

export async function fetchMetingAudios(
  music: MusicSettings,
  fetchImpl: MusicFetch = fetch,
): Promise<MusicAudio[]> {
  if (!music.id)
    throw new MusicError('请先在后台填写歌单 / 专辑 / 单曲 ID', 400)

  let response: Response
  try {
    response = await fetchImpl(buildMetingUrl(music), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(METING_TIMEOUT_MS),
    })
  }
  catch {
    throw new MusicError('Meting 接口请求失败或超时，请稍后重试', 504)
  }

  if (!response.ok)
    throw new MusicError(`Meting 接口请求失败（${response.status}）`, 502)

  let data: unknown
  try {
    data = await response.json()
  }
  catch {
    throw new MusicError('Meting 接口返回的不是合法 JSON', 502)
  }

  return normalizeMetingItems(data)
}
