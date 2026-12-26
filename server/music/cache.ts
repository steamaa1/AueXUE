import type { CloudflareEnv } from '../../types/env'

/**
 * 音乐接口缓存（D1 music_cache）。
 *
 * ChKSz 免费额度有限（默认 50 次/天），歌单曲目、播放直链、歌词都需要缓存，
 * 避免每次打开播放器或重复播放都重复消耗额度。
 * 缓存表尚未迁移（或本地无 D1）时静默退化为不缓存，不影响播放功能。
 */

interface MusicCacheRow {
  payload: string
  expires_at: number
}

export async function readMusicCache<T>(env: CloudflareEnv, key: string): Promise<T | null> {
  try {
    const row = await env.DB.prepare('SELECT payload, expires_at FROM music_cache WHERE cache_key = ?')
      .bind(key)
      .first<MusicCacheRow>()

    if (!row)
      return null

    if (row.expires_at <= Date.now()) {
      try {
        await env.DB.prepare('DELETE FROM music_cache WHERE cache_key = ?').bind(key).run()
      }
      catch {
        // 清理过期缓存失败不影响读取结果
      }
      return null
    }

    return JSON.parse(row.payload) as T
  }
  catch {
    return null
  }
}

export async function writeMusicCache(
  env: CloudflareEnv,
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  try {
    await env.DB.prepare(`
      INSERT INTO music_cache (cache_key, payload, expires_at)
      VALUES (?, ?, ?)
      ON CONFLICT(cache_key) DO UPDATE SET
        payload = excluded.payload,
        expires_at = excluded.expires_at
    `).bind(key, JSON.stringify(value), Date.now() + ttlSeconds * 1000).run()
  }
  catch {
    // 无缓存表时退化为不缓存
  }
}

/** 后台更换 / 清除 ChKSz Key 后清掉 ChKSz 缓存，避免继续使用旧 Key 的解析结果 */
export async function clearChkszCache(env: CloudflareEnv): Promise<void> {
  try {
    await env.DB.prepare("DELETE FROM music_cache WHERE cache_key LIKE 'chk:%'").run()
  }
  catch {
    // 缓存表不存在时忽略
  }
}
