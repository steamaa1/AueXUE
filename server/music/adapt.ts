import type { ChkszPlaylistData, ChkszSingleData, ChkszSongData } from './chksz'
import type { MusicAudio, MusicServer } from './types'

/** 站内播放代理地址：播放时才解析真实直链，避免一次拉歌单消耗全部额度 */
export function playUrl(server: MusicServer, id: string): string {
  return `/api/music/play?server=${server}&id=${encodeURIComponent(id)}`
}

/** 站内歌词代理地址：切到某首歌时才取歌词 */
export function lyricUrl(server: MusicServer, id: string): string {
  return `/api/music/lyric?server=${server}&id=${encodeURIComponent(id)}`
}

export interface ChkszMapOptions {
  loadLyric: boolean
}

export function mapChkszSong(detail: ChkszSongData, fallbackId: string, options: ChkszMapOptions): MusicAudio {
  const id = String(detail.id ?? fallbackId)
  return {
    name: detail.name || '未知歌曲',
    artist: detail.artist || '未知歌手',
    url: playUrl('netease', id),
    cover: detail.picUrl || '',
    lrc: options.loadLyric ? lyricUrl('netease', id) : '',
    type: 'auto',
  }
}

export function mapChkszPlaylist(data: ChkszPlaylistData, options: ChkszMapOptions): MusicAudio[] {
  const fallbackCover = data.coverImgUrl || ''
  return (data.tracks || [])
    .map((track): MusicAudio | null => {
      const id = track.id === undefined || track.id === null ? '' : String(track.id)
      if (!id)
        return null
      return {
        name: track.name || '未知歌曲',
        artist: (track.ar || []).map(item => item.name).filter(Boolean).join(' / ') || '未知歌手',
        url: playUrl('netease', id),
        cover: track.al?.picUrl || fallbackCover,
        lrc: options.loadLyric ? lyricUrl('netease', id) : '',
        type: 'auto',
      }
    })
    .filter((item): item is MusicAudio => Boolean(item))
}

export function mapChkszSingle(
  server: 'tencent' | 'kugou',
  detail: ChkszSingleData,
  fallbackId: string,
  options: ChkszMapOptions,
): MusicAudio {
  const id = detail.mid || detail.id || fallbackId
  return {
    name: detail.name || '未知歌曲',
    artist: detail.singer || '未知歌手',
    url: id ? playUrl(server, id) : (detail.url || ''),
    cover: detail.cover || '',
    // 没有歌曲标识时无法构造歌词代理，宁可不显示歌词
    lrc: options.loadLyric && id ? lyricUrl(server, id) : '',
    type: 'auto',
  }
}
