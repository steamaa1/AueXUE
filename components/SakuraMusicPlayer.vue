<!--
  固定位置音乐播放器：
  左下/右下角一枚唱片按钮，点开后面板内嵌 APlayer。

  歌曲列表由站内 /api/music/list 统一提供（后台可切换 Meting / ChKSz 音源），
  因此不再依赖 Meting.js；APlayer 仍按需从 CDN 加载，加载失败不影响页面其它功能。
-->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useThemeConfig } from '../node_modules/valaxy-theme-sakura/composables'
import type { MusicListAudio } from '../utils/musicListCache'
import { readMusicListCache, writeMusicListCache } from '../utils/musicListCache'

interface MusicConfig {
  enable?: boolean
  api?: 'meting' | 'chkapi'
  server?: string
  type?: string
  id?: string
  position?: 'left' | 'right'
  chkServer?: string
  chkType?: string
  chkId?: string
  chkLevel?: string
  chkSize?: string
  chkKeyword?: string
  chkIndex?: number
  chkLoadLyric?: boolean
}

type MusicAudio = MusicListAudio

interface APlayerInstance {
  destroy?: () => void
}

const APLAYER_CSS_URL = 'https://cdn.jsdelivr.net/npm/aplayer@1.10.1/dist/APlayer.min.css'
const APLAYER_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/aplayer@1.10.1/dist/APlayer.min.js'
const STORAGE_KEY = 'sakura-music-open'

const themeConfig = useThemeConfig()
const music = computed<MusicConfig>(() =>
  ((themeConfig.value as { music?: MusicConfig } | undefined)?.music) ?? {},
)

const enabled = computed(() => music.value.enable === true)
const position = computed(() => (music.value.position === 'right' ? 'right' : 'left'))
const api = computed(() => (music.value.api === 'chkapi' ? 'chkapi' : 'meting'))
const trackId = computed(() => music.value.id || '')
const chkId = computed(() => (music.value.chkId || '').trim())
const keyword = computed(() => (music.value.chkKeyword || '').trim())
/** Meting 用 server/type/id；ChKSz 用 chk* 独立配置，QQ / 酷狗还允许只用关键词 */
const hasSource = computed(() => api.value === 'chkapi'
  ? Boolean(chkId.value || keyword.value)
  : Boolean(trackId.value))

const open = ref(false)
const loading = ref(false)
const failed = ref(false)
const errorMessage = ref('')
const hostRef = ref<HTMLElement | null>(null)
let aplayer: APlayerInstance | null = null
let mountToken = 0
/** 当前 APlayer 已加载的配置指纹：展开 / 收起面板时用于复用实例，避免重复请求列表 */
let loadedConfigKey = ''
let pendingConfigKey = ''

/** 影响歌曲列表与播放地址的配置指纹；只有这些值变化时才重建播放器 */
const configKey = computed(() => JSON.stringify([
  api.value,
  trackId.value,
  chkId.value,
  keyword.value,
  music.value.server,
  music.value.type,
  music.value.chkServer,
  music.value.chkType,
  music.value.chkLevel,
  music.value.chkSize,
  music.value.chkIndex,
  music.value.chkLoadLyric,
]))

/** 依次注入 script，已存在则复用 */
function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const scriptError = () => reject(new Error('音乐播放器脚本加载失败，请稍后重试'))
    const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null
    if (existing) {
      if ((existing as any).dataset.loaded === '1')
        resolve()
      else {
        existing.addEventListener('load', () => resolve(), { once: true })
        existing.addEventListener('error', scriptError, { once: true })
      }
      return
    }
    const el = document.createElement('script')
    el.src = src
    el.async = true
    el.addEventListener('load', () => {
      el.dataset.loaded = '1'
      resolve()
    }, { once: true })
    el.addEventListener('error', scriptError, { once: true })
    document.head.appendChild(el)
  })
}

function loadStyle(href: string) {
  if (document.querySelector(`link[href="${href}"]`))
    return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  document.head.appendChild(link)
}

function destroyPlayer() {
  if (aplayer?.destroy) {
    try {
      aplayer.destroy()
    }
    catch {
      // APlayer 已销毁或初始化不完整时忽略
    }
  }
  aplayer = null
  loadedConfigKey = ''
  if (hostRef.value)
    hostRef.value.innerHTML = ''
}

/** 拉取统一列表：字段与 APlayer 的 audio 配置一致，错误信息原样展示给用户 */
async function fetchAudios(key: string): Promise<MusicAudio[]> {
  // 同一页面会话内复用（刷新页面后缓存清空）；面板收起再展开、SPA 重挂都不重复请求
  const cached = readMusicListCache(key)
  if (cached)
    return cached

  let response: Response
  try {
    response = await fetch('/api/music/list', { cache: 'no-store' })
  }
  catch {
    throw new Error('音乐列表请求失败，请检查网络后重试')
  }

  let data: unknown = null
  try {
    data = await response.json()
  }
  catch {
    data = null
  }

  if (!response.ok) {
    const message = data && typeof data === 'object' && typeof (data as { message?: unknown }).message === 'string'
      ? (data as { message: string }).message
      : `音乐列表加载失败（${response.status}）`
    throw new Error(message)
  }

  if (!Array.isArray(data))
    throw new Error('音乐接口返回格式异常')

  const audios = (data as unknown[])
    .filter((item): item is MusicAudio => {
      if (!item || typeof item !== 'object')
        return false
      const url = (item as { url?: unknown }).url
      return typeof url === 'string' && url.length > 0
    })

  writeMusicListCache(key, audios)
  return audios
}

async function mountPlayer() {
  if (!hostRef.value || !hasSource.value)
    return

  const key = configKey.value

  // 已加载且配置未变：直接复用现有 APlayer，不重新请求列表、不重置播放进度
  if (aplayer && loadedConfigKey === key)
    return
  // 同一配置正在加载：避免连续展开 / 收起触发重复请求
  if (loading.value && pendingConfigKey === key)
    return

  const token = ++mountToken
  pendingConfigKey = key
  loading.value = true
  failed.value = false
  errorMessage.value = ''
  destroyPlayer()

  try {
    loadStyle(APLAYER_CSS_URL)
    await loadScript(APLAYER_SCRIPT_URL)
    const audios = await fetchAudios(key)
    if (token !== mountToken)
      return

    if (!audios.length) {
      failed.value = true
      errorMessage.value = '歌曲列表为空'
      return
    }

    const APlayerCtor = (window as unknown as {
      APlayer?: new (options: Record<string, unknown>) => APlayerInstance
    }).APlayer
    if (!APlayerCtor)
      throw new Error('APlayer 加载失败')
    if (!hostRef.value)
      return

    aplayer = new APlayerCtor({
      container: hostRef.value,
      audio: audios,
      lrcType: 3,
      mutex: true,
      storageName: 'sakura-music',
      theme: '#DF9193',
      listFolded: true,
    })
    loadedConfigKey = key
  }
  catch (error) {
    if (token !== mountToken)
      return
    failed.value = true
    errorMessage.value = error instanceof Error && error.message
      ? error.message
      : '音乐播放器加载失败，请稍后重试'
  }
  finally {
    if (token === mountToken) {
      loading.value = false
      pendingConfigKey = ''
    }
  }
}

function toggle() {
  open.value = !open.value
}

watch(open, (value) => {
  if (typeof window !== 'undefined')
    window.localStorage.setItem(STORAGE_KEY, value ? '1' : '0')
  // 收起面板只隐藏不销毁；再次展开复用已有 APlayer（配置变化时才重建）
  if (value)
    void mountPlayer()
})

/** 后台切换音源 / 歌单 / 音质后，若面板已打开则重建播放器 */
watch(configKey, () => {
  if (!hasSource.value) {
    destroyPlayer()
    return
  }
  if (open.value)
    void mountPlayer()
})

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value)
    open.value = false
}

onMounted(() => {
  if (!enabled.value)
    return
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  mountToken++
  destroyPlayer()
})
</script>

<template>
  <div
    v-if="enabled && hasSource"
    class="sakura-music"
    :class="[`sakura-music--${position}`, { 'is-open': open }]"
  >
    <div v-show="open" class="sakura-music__panel" :class="{ 'is-loading': loading }">
      <div class="sakura-music__head">
        <span class="sakura-music__title">正在播放</span>
        <button type="button" class="sakura-music__close" aria-label="收起播放器" @click="toggle">
          <span class="i-ri-arrow-down-s-line" aria-hidden="true" />
        </button>
      </div>

      <p v-if="loading" class="sakura-music__hint">
        播放器加载中…
      </p>
      <p v-else-if="failed" class="sakura-music__hint sakura-music__hint--error">
        {{ errorMessage || '音乐播放器加载失败，请稍后重试' }}
      </p>

      <div ref="hostRef" class="sakura-music__host" />
    </div>

    <button
      type="button"
      class="sakura-music__toggle"
      :aria-expanded="open"
      :aria-label="open ? '收起音乐播放器' : '打开音乐播放器'"
      @click="toggle"
    >
      <span class="sakura-music__disc i-ri-disc-line" aria-hidden="true" />
    </button>
  </div>
</template>

<style lang="scss" scoped>
.sakura-music {
  --sakura-music-size: 44px;
  --sakura-music-gap: 10px;
  --sakura-music-edge-x: max(16px, env(safe-area-inset-left, 0px));
  --sakura-music-edge-y: max(20px, env(safe-area-inset-bottom, 0px));

  position: fixed;
  bottom: var(--sakura-music-edge-y);
  z-index: 200;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--sakura-music-gap);

  &--left {
    left: var(--sakura-music-edge-x);
  }

  &--right {
    left: auto;
    right: max(16px, env(safe-area-inset-right, 0px));
    align-items: flex-end;
  }

  &__toggle {
    width: var(--sakura-music-size);
    height: var(--sakura-music-size);
    border-radius: 50%;
    border: none;
    background: var(--sakura-color-background);
    color: var(--va-c-primary-dark);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18);
    transition: transform 0.2s ease;

    &:hover {
      transform: scale(1.06);
    }
  }

    &.is-open .sakura-music__toggle {
      background: var(--va-c-primary);
      color: #fff;
      box-shadow: 0 8px 24px rgba(var(--va-c-primary-rgb), 0.45);
    }

  &__disc {
    width: 1.5rem;
    height: 1.5rem;
    display: block;
  }

  &__panel {
    width: min(360px, calc(100vw - 32px));
    border-radius: var(--sakura-radius);
    background: var(--sakura-color-background);
    border: 1px solid var(--sakura-color-divider, rgba(0, 0, 0, 0.1));
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.16);
    padding: 0.6rem 0.7rem 0.8rem;
    overflow: hidden;
    transition: width 0.25s ease;

    /* 加载中的面板收窄，加载完成后恢复常规宽度 */
    &.is-loading {
      width: min(240px, calc(100vw - 32px));
    }
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.4rem;
  }

  &__title {
    font-size: 0.8125rem;
    font-weight: 700;
  }

  &__close {
    border: none;
    background: transparent;
    color: inherit;
    cursor: pointer;
    display: inline-flex;
    padding: 0.15rem;
    opacity: 0.7;

    &:hover {
      opacity: 1;
    }
  }

  &__hint {
    margin: 0.4rem 0;
    font-size: 0.75rem;
    color: var(--sakura-color-text-muted);

    &--error {
      color: #c0392b;
    }
  }

  &__host {
    width: 100%;

    /* APlayer 在窄面板里铺满 */
    :deep(.aplayer) {
      margin: 0;
      border-radius: 10px;
    }
  }
}

@media (max-width: 640px) {
  .sakura-music__panel {
    width: calc(100vw - 32px);
  }
}
</style>
