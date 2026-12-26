import type { CloudflareEnv } from '../../../types/env'
import { verifyAdminRequest } from '../../../server/auth/adminSession'
import { clearChkszCache } from '../../../server/music/cache'
import { clearChkszKey, isValidChkszKey, saveChkszKey } from '../../../server/music/secret'
import { MusicError } from '../../../server/music/types'
import {
  getMusicConfig,
  getMusicStatus,
  listMusicAudios,
  resolveMusicLyric,
  resolveMusicPlayUrl,
} from '../../../server/music/service'

/**
 * 音乐播放器接口（统一数据源）：
 * - GET    /api/music/list    当前引擎（meting / chkapi）的 APlayer 音频数组
 * - GET    /api/music/play    ChKSz 播放代理：解析真实直链并 302
 * - GET    /api/music/lyric   ChKSz 歌词代理：返回 LRC 文本
 * - GET    /api/music/status  当前引擎与 Key / 歌单是否已配置
 * - PUT    /api/music/secret  管理员保存 ChKSz API Key（存 D1 私有表）
 * - DELETE /api/music/secret  管理员清除后台保存的 Key（回退环境变量）
 */

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function failure(error: unknown) {
  if (error instanceof MusicError)
    return json({ message: error.message }, error.status)
  return json({ message: '音乐服务出现错误，请稍后重试' }, 500)
}

export async function onRequest(context: {
  request: Request
  env: CloudflareEnv
  params: { path?: string[] }
}) {
  const { request, env, params } = context
  const segments = params.path || []
  const url = new URL(request.url)
  const action = segments[0] || 'list'

  try {
    // ChKSz API Key 的写入 / 清除：仅管理员
    if (action === 'secret') {
      if (!(await verifyAdminRequest(request, env)))
        return json({ message: '未授权' }, 401)

      if (request.method === 'PUT') {
        let body: unknown
        try {
          body = await request.json()
        }
        catch {
          return json({ message: '请求体不是合法 JSON' }, 400)
        }
        const raw = body && typeof body === 'object' ? (body as { apikey?: unknown }).apikey : undefined
        const apikey = typeof raw === 'string' ? raw.trim() : ''
        if (!isValidChkszKey(apikey))
          return json({ message: 'API Key 格式无效（应为 chksz_ 开头的字符串）' }, 400)

        await saveChkszKey(env, apikey)
        await clearChkszCache(env)
        return json({ ok: true, chkszKeySource: 'db' })
      }

      if (request.method === 'DELETE') {
        await clearChkszKey(env)
        await clearChkszCache(env)
        return json({ ok: true })
      }

      return json({ message: 'Method not allowed' }, 405)
    }

    if (request.method !== 'GET')
      return json({ message: 'Method not allowed' }, 405)

    const music = await getMusicConfig(env)

    if (action === 'status')
      return json(await getMusicStatus(env, music))

    if (action === 'list' && segments.length <= 1)
      return json(await listMusicAudios(env, music))

    if (action === 'play') {
      const target = await resolveMusicPlayUrl(
        env,
        music,
        url.searchParams.get('server'),
        url.searchParams.get('id'),
      )
      return new Response(null, {
        status: 302,
        headers: {
          Location: target,
          'Cache-Control': 'no-store',
        },
      })
    }

    if (action === 'lyric') {
      const lrc = await resolveMusicLyric(
        env,
        music,
        url.searchParams.get('server'),
        url.searchParams.get('id'),
      )
      return new Response(lrc, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      })
    }

    return json({ message: 'Not found' }, 404)
  }
  catch (error) {
    return failure(error)
  }
}
