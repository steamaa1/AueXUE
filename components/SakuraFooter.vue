<script lang="ts" setup>
import type { Pkg } from 'valaxy'
import { useConfig } from 'valaxy'
import { useAddonVercount } from 'valaxy-addon-vercount'
import { isClient } from '@vueuse/core'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useSiteConfig } from 'valaxy'
import { useDynamicLinks } from '../composables/useDynamicLinks'
import RecentComments from './RecentComments.vue'

const siteConfig = useSiteConfig()
/** 页脚社交图标：直接复用站点配置里的 social 列表 */
const socialLinks = computed(() =>
  ((siteConfig.value as { social?: Array<{ name?: string, link?: string, icon?: string, color?: string }> }).social ?? [])
    .filter(item => item?.link && item?.icon),
)

interface FooterConfig {
  icp?: string
  powered?: boolean
  runtimeSince?: string
  visitors?: boolean
  /** 是否在页脚显示友链导航（取友链前两个分组，共 12 条） */
  footLinks?: boolean
}

interface RuntimeParts {
  days: number
  hours: number
  minutes: number
  seconds: number
}

const props = defineProps<{
  footer?: FooterConfig
  pkg?: Pkg
}>()

const config = useConfig()

const footer = computed(() => {
  if (props.footer)
    return props.footer

  return (config.value?.themeConfig as { footer?: FooterConfig } | undefined)?.footer ?? {}
})

const runtime = ref<RuntimeParts | null>(null)

/* ---------- 页脚友链导航 ---------- */
const { linksData, loadLinks } = useDynamicLinks()
const footerLinks = ref<Array<{ url: string, name: string }>>([])

const SHOW_FOOT_LINKS = computed(() => footer.value.footLinks === true)
const FOOT_LINK_TOTAL = 12
const FIRST_GROUP_MAX = 8

onMounted(() => {
  if (SHOW_FOOT_LINKS.value)
    void loadLinks()
})

/** 只取前两个分组：第一组最多 8 条，第二组补足到 12 条（与上游 footer-links-prepare 一致） */
function rebuildFooterLinks() {
  const groups = linksData.value?.linkGroups ?? []
  const toItems = (group?: { links?: Array<{ url?: string, name?: string, blog?: string }> }) =>
    (group?.links ?? [])
      .filter(item => item?.url)
      .map(item => ({ url: String(item.url), name: String(item.blog || item.name || item.url) }))

  const g1 = toItems(groups[0]).slice(0, FIRST_GROUP_MAX)
  const need = Math.max(0, FOOT_LINK_TOTAL - g1.length)
  const g2 = toItems(groups[1]).slice(0, need)
  footerLinks.value = [...g1, ...g2]
}

watch([linksData, SHOW_FOOT_LINKS], () => {
  if (SHOW_FOOT_LINKS.value)
    rebuildFooterLinks()
}, { immediate: true })

let timer: ReturnType<typeof setInterval> | undefined

function parseStartTime(since: string) {
  const trimmed = since.trim()

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map(Number)
    return new Date(year, month - 1, day, 0, 0, 0, 0)
  }

  const start = new Date(trimmed)
  if (Number.isNaN(start.getTime()))
    return null

  return start
}

function updateRuntime() {
  const since = footer.value.runtimeSince
  if (!since) {
    runtime.value = null
    return
  }

  const start = parseStartTime(since)
  if (!start) {
    runtime.value = null
    return
  }

  let diffMs = Date.now() - start.getTime()
  if (diffMs < 0) {
    runtime.value = null
    return
  }

  const days = Math.floor(diffMs / 86_400_000)
  diffMs -= days * 86_400_000

  const hours = Math.floor(diffMs / 3_600_000)
  diffMs -= hours * 3_600_000

  const minutes = Math.floor(diffMs / 60_000)
  diffMs -= minutes * 60_000

  const seconds = Math.floor(diffMs / 1000)

  runtime.value = { days, hours, minutes, seconds }
}

function stopTimer() {
  if (timer !== undefined) {
    clearInterval(timer)
    timer = undefined
  }
}

function startTimer() {
  updateRuntime()
  stopTimer()

  if (isClient)
    timer = setInterval(updateRuntime, 1000)
}

watch(() => footer.value.runtimeSince, startTimer)

onMounted(startTimer)
onUnmounted(stopTimer)

/**
 * 页脚访客统计：受 themeConfig.footer.visitors 控制，默认 false 不渲染。
 *
 * 【降级说明】无法提供「今日访客 / 今日访问」：
 * 1. valaxy-addon-vercount（0.0.7）上游接口只返回 page_pv / page_uv / site_pv / site_uv，
 *    没有「按日」维度，因此拿不到今日数据；
 * 2. 项目的 patches/vercountComposable.ts 已移除 PeerJS 在线人数，online 恒为占位符 "-"，
 *    因此也不能展示在线人数。
 * 所以这里只展示「本站访客（site.uv）+ 本站访问（site.pv）」两项。
 */
const visitorsEnabled = computed(() => footer.value.visitors === true)

// 注意：useAddonVercount() 内部会注册 router.beforeEach 并在 onMounted 时才发请求，
// 整个组件只调用一次（多次调用会叠加路由守卫）；开关关闭时完全不调用，
// 保证关闭状态下页脚行为与改动前完全一致（无额外请求、无守卫）。
const vercount = visitorsEnabled.value ? useAddonVercount() : null

/** 只接受非负数字或纯数字字符串；占位符 "-"、undefined、异常值一律视为无数据 */
function toVisitorCount(value: number | string | undefined): number | null {
  if (typeof value === 'number')
    return Number.isFinite(value) && value >= 0 ? value : null

  if (typeof value === 'string' && /^\d+$/.test(value.trim()))
    return Number(value.trim())

  return null
}

function formatVisitorCount(value: number) {
  return value.toLocaleString('zh-CN')
}

const visitorItems = computed(() => {
  if (!visitorsEnabled.value || !vercount)
    return []

  const site = vercount.site.value
  const uv = toVisitorCount(site.uv)
  const pv = toVisitorCount(site.pv)

  // 接口失败 / 超时 / 返回异常时两个值都无效 → 整行静默隐藏
  if (uv === null && pv === null)
    return []

  const items: Array<{ key: string, label: string, value: string }> = []

  if (uv !== null)
    items.push({ key: 'uv', label: '本站访客', value: formatVisitorCount(uv) })

  if (pv !== null)
    items.push({ key: 'pv', label: '本站访问', value: formatVisitorCount(pv) })

  return items
})
</script>

<template>
  <footer class="sakura-footer h-$sakura-footer-height" text="center sm" style="color:var(--va-c-text-light)">
    <!-- 近期评论：置于页脚内容最上方 -->
    <RecentComments class="sakura-footer-recent" />

    <div v-if="footer.icp" class="icp" p="y-2" v-html="footer.icp" />

    <SakuraCopyright />

    <p v-if="runtime" class="sakura-footer-runtime">
      本站已经流畅运行
      <span class="sakura-footer-runtime__num">{{ runtime.days }}</span>天
      <span class="sakura-footer-runtime__num">{{ runtime.hours }}</span>小时
      <span class="sakura-footer-runtime__num">{{ runtime.minutes }}</span>分钟
      <span class="sakura-footer-runtime__num">{{ runtime.seconds }}</span>秒
    </p>

    <p v-if="visitorItems.length" class="sakura-footer-visitors">
      <template v-for="(item, index) in visitorItems" :key="item.key">
        <span v-if="index" class="sakura-footer-visitors__sep" aria-hidden="true">·</span>
        <span class="sakura-footer-visitors__label">{{ item.label }}</span>
        <span class="sakura-footer-visitors__num">{{ item.value }}</span>
      </template>
    </p>

    <SakuraPowered v-if="footer.powered" />

    <!-- 友链导航：与上游页脚一致，取友链前两个分组共 12 条 -->
    <nav v-if="footerLinks.length" class="sakura-footer-links" aria-label="友链">
      <ul class="sakura-footer-links__list">
        <li v-for="item in footerLinks" :key="item.url">
          <a :href="item.url" target="_blank" rel="friend noopener">{{ item.name }}</a>
        </li>
      </ul>
    </nav>

    <!-- 社交图标行 -->
    <div v-if="socialLinks.length" class="sakura-footer-social">
      <a
        v-for="item in socialLinks"
        :key="item.link"
        class="sakura-footer-social__btn"
        :href="item.link"
        target="_blank"
        rel="noopener"
        :title="item.name"
        :aria-label="item.name"
      >
        <span :class="item.icon" aria-hidden="true" />
      </a>
    </div>

    <slot />
  </footer>
</template>

<style lang="scss" scoped>
.sakura-footer {
  min-height: var(--sakura-footer-height);
  padding: 16px 16px 20px;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.35;
  color: var(--sakura-color-text-muted);
  background: var(--sakura-color-background);
  border-top: 1px dashed color-mix(in srgb, var(--sakura-color-primary) 45%, transparent);
  transition: background-color var(--va-transition-duration) ease, color var(--va-transition-duration) ease, border-color var(--va-transition-duration) ease;
}

.sakura-footer-recent {
  margin-inline: auto;
  width: min(100%, 720px);
}

.icp {
  padding-block: 2px !important;
}

.sakura-footer-links {
  margin-top: 2px;
  padding-top: 2px;

  &__list {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 2px 8px;
    max-width: 440px;
    margin: 0 auto;
    padding: 0;
    list-style: none;
  }

  li {
    flex: 0 0 100px;
    width: 100px;
    text-align: center;
  }

  a {
    display: block;
    width: 100%;
    overflow: hidden;
    color: var(--sakura-color-text-muted);
    font-size: 0.72rem;
    line-height: 1.3;
    text-decoration: none;
    text-overflow: ellipsis;
    white-space: nowrap;
    transition: color 0.2s ease;

    &:hover {
      color: var(--sakura-color-primary);
    }
  }
}

.sakura-footer-social {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.4rem;
  margin-top: 0.55rem;

  &__btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: color-mix(in srgb, var(--sakura-color-primary) 8%, var(--sakura-color-background));
    color: var(--sakura-color-text-muted);
    text-decoration: none;
    transition: transform 0.2s ease, color 0.2s ease, background-color 0.2s ease;

    &:hover,
    &:focus-visible {
      transform: translateY(-2px);
      color: #fff;
      background: var(--sakura-color-primary);
    }
  }
}

.sakura-footer-runtime,
.sakura-footer-visitors {
  margin: 0;
  padding: 2px 0;
  color: var(--sakura-color-text-muted);
  font-size: 0.875rem;
  line-height: 1.35;
}

.sakura-footer-runtime__num,
.sakura-footer-visitors__num {
  color: var(--sakura-color-primary);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.sakura-footer-visitors {
  font-variant-numeric: tabular-nums;
}

.sakura-footer-visitors__sep {
  margin-inline: 6px;
  color: color-mix(in srgb, var(--sakura-color-text-muted) 65%, transparent);
}

@media (max-width: 480px) {
  .sakura-footer-links__list {
    max-width: 260px;
    gap: 2px 6px;
  }

  .sakura-footer-links li {
    flex-basis: calc(50% - 3px);
    width: calc(50% - 3px);
  }

  .sakura-footer-links li:nth-child(n + 5) {
    display: none;
  }
}
</style>
