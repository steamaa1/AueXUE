/**
 * 音乐列表的页面会话级缓存。
 *
 * 模块只在当前页面加载期间存在：SPA 路由切换、播放器组件重新挂载都会复用，
 * 刷新页面（整页重新加载）后自动清空。这样面板收起后再展开不会重复请求
 * /api/music/list，也避免重复消耗 ChKSz 额度。
 */

export interface MusicListAudio {
  name: string
  artist: string
  url: string
  cover: string
  lrc: string
  type?: string
}

const cache = new Map<string, MusicListAudio[]>()

export function readMusicListCache(key: string): MusicListAudio[] | null {
  const list = cache.get(key)
  return list && list.length ? list : null
}

export function writeMusicListCache(key: string, list: MusicListAudio[]): void {
  if (list.length)
    cache.set(key, list)
}
