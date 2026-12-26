import type { CloudflareEnv } from '../../types/env'
import type { MusicSettings } from '../../types/siteSettings'
import { getSiteSettings } from '../siteSettings/service'
import { readMusicCache, writeMusicCache } from './cache'
import { resolveChkszKey } from './secret'
import {
  chkszKugouSong,
  chkszLyric,
  chkszPlaylist,
  chkszQqSong,
  chkszSong,
  ChkszError,
} from './chksz'
import type { ChkszSingleData, ChkszSongData } from './chksz'
import { fetchMetingAudios } from './meting'
import { mapChkszPlaylist, mapChkszSingle, mapChkszSong } from './adapt'
import { MusicError } from './types'
import type { MusicAudio, MusicServer } from './types'

/**
 * 音乐播放器服务层。
 *
 * 两套音源（Meting / ChKSz）都从这里输出统一的 MusicAudio 数组：
 * - Meting：每次实时转发 i-meto；
 * - ChKSz：缓存歌单元数据，播放地址与歌词走站内代理按需解析，尽量节省免费额度。
 */

export const MUSIC_CACHE_TTL = {
  /** 歌单曲目 / 单曲元数据 */
  list: 6 * 60 * 60,
  /** 音频直链（会过期，短缓存） */
  detail: 10 * 60,
  /** 歌词 */
  lyric: 7 * 24 * 60 * 60,
} as const

const MUSIC_SERVERS: MusicServer[] = ['netease', 'tencent', 'kugou']
const SONG_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

export async function getMusicConfig(env: CloudflareEnv): Promise<MusicSettings> {
  const settings = await getSiteSettings(env)
  return settings.music
}

export function normalizeMusicServer(value: unknown): MusicServer {
  const server = typeof value === 'string' ? value.trim() : ''
  if (!(MUSIC_SERVERS as string[]).includes(server))
    throw new MusicError('不支持的平台', 400)
  return server as MusicServer
}

export function normalizeMusicId(value: unknown): string {
  const id = typeof value === 'string' ? value.trim() : ''
  if (!SONG_ID_PATTERN.test(id))
    throw new MusicError('歌曲 ID 格式无效', 400)
  return id
}

export async function getMusicStatus(env: CloudflareEnv, music: MusicSettings) {
  const { source } = await resolveChkszKey(env)
  const chkszConfigured = source !== null
  return {
    enabled: music.enable === true,
    api: music.api,
    configured: music.api === 'chkapi'
      ? chkszConfigured
      : Boolean(music.id.trim()),
    chkszConfigured,
    chkszKeySource: source,
  }
}

async function readCachedList(env: CloudflareEnv, key: string): Promise<MusicAudio[] | null> {
  const cached = await readMusicCache<MusicAudio[]>(env, key)
  return Array.isArray(cached) && cached.length ? cached : null
}

async function cacheLyric(env: CloudflareEnv, server: MusicServer, id: string, lrc: string): Promise<void> {
  if (!lrc)
    return
  await writeMusicCache(env, `chk:lyric:${server}:${id}`, { lrc }, MUSIC_CACHE_TTL.lyric)
}

async function getNeteaseDetail(env: CloudflareEnv, id: string, level: MusicSettings['chkLevel']): Promise<ChkszSongData> {
  const key = `chk:detail:netease:${id}:${level}`
  const cached = await readMusicCache<ChkszSongData>(env, key)
  if (cached?.url)
    return cached

  const detail = await chkszSong(env, id, level)
  await writeMusicCache(env, key, detail, MUSIC_CACHE_TTL.detail)
  return detail
}

async function getQqDetail(env: CloudflareEnv, mid: string, size: MusicSettings['chkSize']): Promise<ChkszSingleData> {
  const key = `chk:detail:tencent:${mid}:${size}`
  const cached = await readMusicCache<ChkszSingleData>(env, key)
  if (cached?.url)
    return cached

  const detail = await chkszQqSong(env, { mid, size })
  await writeMusicCache(env, key, detail, MUSIC_CACHE_TTL.detail)
  if (detail.lrc)
    await cacheLyric(env, 'tencent', detail.mid || mid, detail.lrc)
  return detail
}

async function getKugouDetail(env: CloudflareEnv, id: string, size: MusicSettings['chkSize']): Promise<ChkszSingleData> {
  const key = `chk:detail:kugou:${id}:${size}`
  const cached = await readMusicCache<ChkszSingleData>(env, key)
  if (cached?.url)
    return cached

  const detail = await chkszKugouSong(env, { id, size })
  await writeMusicCache(env, key, detail, MUSIC_CACHE_TTL.detail)
  if (detail.lrc)
    await cacheLyric(env, 'kugou', detail.id || id, detail.lrc)
  return detail
}

async function listNetease(env: CloudflareEnv, music: MusicSettings): Promise<MusicAudio[]> {
  if (!music.chkId.trim())
    throw new MusicError('请先在后台填写 ChKSz 歌单 / 歌曲 ID', 400)
  const id = normalizeMusicId(music.chkId)
  const loadLyric = music.chkLoadLyric

  if (music.chkType === 'playlist') {
    const key = `chk:list:netease:playlist:${id}`
    const cached = await readCachedList(env, key)
    if (cached)
      return cached

    const data = await chkszPlaylist(env, id)
    const audios = mapChkszPlaylist(data, { loadLyric })
    if (!audios.length)
      throw new MusicError('ChKSz 歌单为空或没有可播放的歌曲', 404)
    await writeMusicCache(env, key, audios, MUSIC_CACHE_TTL.list)
    return audios
  }

  if (music.chkType === 'song') {
    const key = `chk:list:netease:song:${id}:${music.chkLevel}`
    const cached = await readCachedList(env, key)
    if (cached)
      return cached

    const detail = await getNeteaseDetail(env, id, music.chkLevel)
    const audio = mapChkszSong(detail, id, { loadLyric })
    if (!audio.url)
      throw new ChkszError('ChKSz 未返回可播放地址（可能无版权或该音质不可用）', 502)
    const audios = [audio]
    await writeMusicCache(env, key, audios, MUSIC_CACHE_TTL.list)
    return audios
  }

  throw new MusicError('ChKSz 暂不支持网易云专辑，请改用歌单或单曲', 400)
}

async function listSingle(env: CloudflareEnv, music: MusicSettings, server: 'tencent' | 'kugou'): Promise<MusicAudio[]> {
  const keyword = music.chkKeyword.trim()
  const directId = keyword ? '' : normalizeMusicId(music.chkId)
  if (!keyword && !directId)
    throw new MusicError('请填写歌曲 ID / mid 或关键词', 400)

  const index = Math.min(50, Math.max(1, Math.floor(music.chkIndex || 1)))
  const size = music.chkSize
  const target = keyword ? `kw:${keyword}:${index}` : `id:${directId}`
  const listKey = `chk:list:${server}:${target}:${size}`
  const cached = await readCachedList(env, listKey)
  if (cached)
    return cached

  let detail: ChkszSingleData
  if (keyword) {
    detail = server === 'tencent'
      ? await chkszQqSong(env, { msg: keyword, n: index, size })
      : await chkszKugouSong(env, { msg: keyword, n: index, size })
  }
  else {
    detail = server === 'tencent'
      ? await getQqDetail(env, directId, size)
      : await getKugouDetail(env, directId, size)
  }

  const songId = String(detail.mid || detail.id || directId || '')
  if (songId) {
    if (detail.lrc)
      await cacheLyric(env, server, songId, detail.lrc)
    if (keyword) {
      // 关键词点歌已经消耗过一次解析，缓存详情供播放 / 歌词代理复用
      await writeMusicCache(env, `chk:detail:${server}:${songId}:${size}`, detail, MUSIC_CACHE_TTL.detail)
    }
  }

  const audio = mapChkszSingle(server, detail, directId, { loadLyric: music.chkLoadLyric })
  if (!audio.url)
    throw new ChkszError('ChKSz 未返回可播放地址', 502)
  const audios = [audio]
  // 缺少歌曲标识时只能缓存直链，按直链有效期处理
  await writeMusicCache(env, listKey, audios, songId ? MUSIC_CACHE_TTL.list : MUSIC_CACHE_TTL.detail)
  return audios
}

export async function listMusicAudios(env: CloudflareEnv, music: MusicSettings): Promise<MusicAudio[]> {
  if (music.api !== 'chkapi')
    return fetchMetingAudios(music)

  const server = normalizeMusicServer(music.chkServer)
  if (server === 'netease')
    return listNetease(env, music)
  if (music.chkType !== 'song')
    throw new MusicError('ChKSz 暂不支持 QQ 音乐 / 酷狗的歌单与专辑，请将资源类型改为单曲', 400)
  return listSingle(env, music, server)
}

export async function resolveMusicPlayUrl(
  env: CloudflareEnv,
  music: MusicSettings,
  serverValue: unknown,
  idValue: unknown,
): Promise<string> {
  if (music.api !== 'chkapi')
    throw new MusicError('当前未使用 ChKSz 音源', 400)

  const server = normalizeMusicServer(serverValue)
  const id = normalizeMusicId(idValue)

  const detail = server === 'netease'
    ? await getNeteaseDetail(env, id, music.chkLevel)
    : server === 'tencent'
      ? await getQqDetail(env, id, music.chkSize)
      : await getKugouDetail(env, id, music.chkSize)

  if (!detail.url)
    throw new ChkszError('ChKSz 未返回可播放地址（可能无版权或该音质不可用）', 502)
  return detail.url
}

export async function resolveMusicLyric(
  env: CloudflareEnv,
  music: MusicSettings,
  serverValue: unknown,
  idValue: unknown,
): Promise<string> {
  if (music.api !== 'chkapi')
    throw new MusicError('当前未使用 ChKSz 音源', 400)
  if (!music.chkLoadLyric)
    return ''

  const server = normalizeMusicServer(serverValue)
  const id = normalizeMusicId(idValue)
  const key = `chk:lyric:${server}:${id}`

  const cached = await readMusicCache<{ lrc?: string }>(env, key)
  if (cached && typeof cached.lrc === 'string')
    return cached.lrc

  let lrc = ''
  if (server === 'netease') {
    const data = await chkszLyric(env, id)
    lrc = typeof data.lrc === 'string' ? data.lrc : ''
  }
  else {
    const detail = server === 'tencent'
      ? await getQqDetail(env, id, music.chkSize)
      : await getKugouDetail(env, id, music.chkSize)
    lrc = typeof detail.lrc === 'string' ? detail.lrc : ''
  }

  await writeMusicCache(env, key, { lrc }, MUSIC_CACHE_TTL.lyric)
  return lrc
}
