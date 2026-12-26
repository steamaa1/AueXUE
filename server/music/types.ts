/**
 * 音乐服务的公共类型。
 *
 * PlayerAudio 的字段与 Meting API / APlayer 的 audio 配置对齐，
 * 前端组件只消费这一种结构，不再关心底层是 Meting 还是 ChKSz。
 */

export interface MusicAudio {
  name: string
  artist: string
  url: string
  cover: string
  lrc: string
  type?: string
}

export type MusicServer = 'netease' | 'tencent' | 'kugou'

/** 音乐服务业务错误：status 直接作为 /api/music 的 HTTP 状态码 */
export class MusicError extends Error {
  status: number

  constructor(message: string, status = 500) {
    super(message)
    this.name = 'MusicError'
    this.status = status
  }
}
