import type { CloudflareEnv } from '../../types/env'

/**
 * ChKSz API Key 的私有存储。
 *
 * 优先级：后台填写的 D1 site_secrets（source = 'db'）> Worker 环境变量 CHKSZ_API_KEY（source = 'env'）。
 * 该表只由 /api/music/secret 的管理员接口读写，不会进入 /api/site-settings、
 * 前端产物或构建期的 .site-settings.local.json。
 */

export const CHKSZ_KEY_NAME = 'chksz_api_key'

export type ChkszKeySource = 'db' | 'env' | null

export interface ChkszKeyInfo {
  key: string
  source: ChkszKeySource
}

/** 后台填写的 Key 只接受 chksz_ 开头的非空白字符串 */
export function isValidChkszKey(value: string): boolean {
  return /^chksz_\S{1,250}$/.test(value)
}

export async function resolveChkszKey(env: CloudflareEnv): Promise<ChkszKeyInfo> {
  try {
    const row = await env.DB.prepare('SELECT value FROM site_secrets WHERE name = ?')
      .bind(CHKSZ_KEY_NAME)
      .first<{ value: string }>()
    const value = typeof row?.value === 'string' ? row.value.trim() : ''
    if (value)
      return { key: value, source: 'db' }
  }
  catch {
    // 迁移尚未应用或本地无 D1 时回退环境变量
  }

  const envKey = env.CHKSZ_API_KEY?.trim()
  if (envKey)
    return { key: envKey, source: 'env' }
  return { key: '', source: null }
}

export async function saveChkszKey(env: CloudflareEnv, value: string): Promise<void> {
  await env.DB.prepare(`
    INSERT INTO site_secrets (name, value, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(name) DO UPDATE SET
      value = excluded.value,
      updated_at = datetime('now')
  `).bind(CHKSZ_KEY_NAME, value).run()
}

export async function clearChkszKey(env: CloudflareEnv): Promise<void> {
  await env.DB.prepare('DELETE FROM site_secrets WHERE name = ?').bind(CHKSZ_KEY_NAME).run()
}
