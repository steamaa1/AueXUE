<script setup lang="ts">
import { useOutline } from 'valaxy'
import { ref } from 'vue'
import { useActiveAnchor } from '../node_modules/valaxy-theme-sakura/composables/outlineAnchor'
import { useThemeConfig } from '../node_modules/valaxy-theme-sakura/composables'

const { viewScroll } = defineProps<{
  viewScroll: boolean
}>()

const themeConfig = useThemeConfig()
const container = ref<HTMLElement>()
const marker = ref<HTMLElement>()

useActiveAnchor(container, marker, !viewScroll)

const { headers } = useOutline()
</script>

<template>
  <div v-show="headers.length" ref="container">
    <div class="content">
      <div class="outline-title">
        {{ themeConfig.outlineTitle || '文章目录' }}
      </div>

      <div ref="marker" class="outline-marker" />

      <nav aria-labelledby="doc-outline-aria-label">
        <span id="doc-outline-aria-label" class="visually-hidden">
          Table of Contents for current page
        </span>

        <SakuraOutlineItem
          class="va-toc css-i18n-toc relative z-1"
          :headers="headers"
          root
        />
      </nav>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.va-toc {
  text-align: left;
}

.content {
  position: relative;
  padding-left: 16px;
  font-size: 14px;
  text-align: left;
}

.outline-marker {
  position: absolute;
  top: 28px;
  left: -2px;
  z-index: 0;
  opacity: 0;
  width: 4px;
  height: 18px;
  background-color: var(--sakura-color-primary);
  transition:
    top 0.25s cubic-bezier(0, 1, 0.5, 1),
    height 0.25s cubic-bezier(0, 1, 0.5, 1),
    background-color 0.5s,
    opacity 0.25s;
}

.outline-title {
  letter-spacing: 0.4px;
  line-height: 28px;
  font-size: 14px;
  font-weight: 700;
  color: var(--sakura-color-text-deep);
}

.outline-link {
  display: block;
  line-height: 28px;
  color: var(--sakura-color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color 0.5s;
}

.outline-link:hover,
.outline-link.active {
  color: var(--sakura-color-primary);
  transition: color 0.25s;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  white-space: nowrap;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  overflow: hidden;
}
</style>

<style lang="scss">
/*
 * 文章页目录标题：主题 SakuraToc 会在目录上方额外渲染一个 h2（文章目录），
 * 上游只保留目录容器内的 outline-title，这里隐藏重复标题避免出现两行“文章目录”。
 */
.sakura-post .sakura-aside > h2 {
  display: none;
}
</style>
