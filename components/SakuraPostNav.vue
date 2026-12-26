<script setup lang="ts">
import { computed } from 'vue'
import { useThemeConfig } from '../node_modules/valaxy-theme-sakura/composables'
import type { SakuraImageCardProps } from '../node_modules/valaxy-theme-sakura/components/SakuraImageCard.vue'
import { resolveImage } from '../node_modules/valaxy-theme-sakura/utils'
import { usePostNeighbors } from '../composables/usePostNeighbors'

const props = withDefaults(defineProps<{
  [key: string]: any
} & Partial<SakuraImageCardProps>>(), {
  overlay: true,
  overlayOpacity: 0,
  overlayOpacityInitial: 0.5,
})

const themeConfig = useThemeConfig()
const { prev, next } = usePostNeighbors()

const navigationMerge = computed(() => themeConfig.value.postFooter?.navigationMerge || false)

// 与首页卡片、文章头图保持一致：文章未设置封面时回退到站点默认封面，
// 否则 SakuraImageCard 会显示空白占位图标。
const defaultCover = computed(() => {
  const image = themeConfig.value.postList?.defaultImage
  return (image ? resolveImage(image) : '') || ''
})
</script>

<template>
  <div v-if="prev?.path || next?.path" class="sakura-post-nav" :class="{ 'flex is-merge': navigationMerge }">
    <SakuraImageCard
      v-if="prev?.path" v-bind="{ ...props, src: prev.cover || defaultCover, to: prev.path }"
      class="card-prev"
    >
      <div class="sakura-post-nav-content">
        <span class="sakura-post-nav-label">
          上一篇
        </span>
        <RouterLink :to="prev.path" class="sakura-post-nav-title">
          {{ prev.title }}
        </RouterLink>
      </div>
    </SakuraImageCard>
    <SakuraImageCard
      v-if="next?.path" v-bind="{ ...props, src: next.cover || defaultCover, to: next.path }"
      class="card-next"
    >
      <div class="sakura-post-nav-content">
        <span flex justify-end class="sakura-post-nav-label">
          下一篇
        </span>
        <RouterLink :to="next.path" class="sakura-post-nav-title" flex justify-end>
          {{ next.title }}
        </RouterLink>
      </div>
    </SakuraImageCard>
  </div>
</template>

<style lang="scss" scoped>
.sakura-post-nav {
  --sakura-post-nav-height: 150px;
  width: 100%;

  &.is-merge {
    display: flex;
  }

  &-content {
    display: flex;
    flex-direction: column;
    justify-content: center;
    height: 100%;
    margin-left: 2.5rem;
    margin-right: 2.5rem;
  }

  &-content > * {
    z-index: 2;
  }

  &-label {
    font-size: 0.75rem;
    line-height: 1rem;
    letter-spacing: 0.025em;
    text-transform: uppercase;
    color: oklch(100% 0 0 / 70%);
  }

  &-title {
    color: oklch(97.51% 0.01 244.25);
    font-weight: 700;
    text-decoration: none;
  }

  .sakura-image-card {
    position: relative;
    display: block;
    overflow: hidden;
    width: 100%;
    height: var(--sakura-post-nav-height);
    border-radius: var(--sakura-radius, 12px);
    text-decoration: none;

    /* 上游导航卡片只保留一层 ::before 遮罩，去掉主题 ImageCard 自带的叠加层 */
    .sakura-image-card-overlay {
      display: none;
    }

    &::before {
      content: '';
      transition: opacity 0.3s ease-in-out;
      background-color: var(--sakura-color-overlay-background);
      opacity: 0.6;
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
    }

    &:hover::before {
      opacity: 0.4;
    }

    &:hover .sakura-image-card-img {
      transform: scale(1.2);
    }
  }

  .sakura-image-card-img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
    transition: transform var(--va-transition-duration, 0.3s) ease;
  }

  /* 合并导航：左右并排并保持外侧圆角，与上游 is-merge 行为一致 */
  &.is-merge .sakura-image-card {
    width: 50%;
    border-radius: 0;

    &.card-prev {
      border-radius: var(--sakura-radius, 12px) 0 0 var(--sakura-radius, 12px);
    }

    &.card-next {
      border-radius: 0 var(--sakura-radius, 12px) var(--sakura-radius, 12px) 0;
    }

    &:only-child {
      width: 100%;
      border-radius: var(--sakura-radius, 12px);
    }
  }

  /* 非合并：下一篇与上一篇拉开间距（上游 .card-next 才有 mt） */
  &:not(.is-merge) .card-next {
    margin-top: 2.5rem;
  }
}
</style>
