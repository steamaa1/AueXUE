<script lang="ts" setup>
import type { Post } from 'valaxy'
import { computed } from 'vue'
import { useThemeConfig } from '../node_modules/valaxy-theme-sakura/composables'
import { resolveImage } from '../node_modules/valaxy-theme-sakura/utils'

const props = defineProps<{
  post: Post
  position: 'left' | 'right'
  cols?: number
  /** 卡片排版：side = 封面在左、标题在右；stack = 封面在上、标题在下 */
  layout?: 'side' | 'stack'
  /** 卡片尺寸档位：紧凑 / 正常 / 宽大 */
  size?: 'compact' | 'normal' | 'wide'
}>()

const themeConfig = useThemeConfig()

const defaultImage = computed(() => themeConfig.value.postList && resolveImage(themeConfig.value.postList?.defaultImage))
const cover = computed(() => props.post.cover || defaultImage.value)
const imageCard = computed(() => themeConfig.value.ui.postList?.image)

const isGroup = computed(() => (props.cols ?? 1) > 1)

/** 仅当显式传入档位时追加尺寸类，避免影响分类页/标签页等原有卡片外观 */
const sizeClass = computed(() => (props.size ? `size-${props.size}` : ''))
const layoutClass = computed(() => (props.layout ? `layout-${props.layout}` : ''))

/** 系列名：动态文章索引与静态 frontmatter 两种来源都认 */
const seriesName = computed(() => {
  const post = props.post as Post & { series?: string, frontmatter?: { series?: string } }
  return (post.series || post.frontmatter?.series || '').trim()
})

/** 置顶标记：动态文章把 pinned 放在顶层或 frontmatter 里，两种都认 */
const isPinned = computed(() => {
  const post = props.post as Post & { pinned?: boolean, frontmatter?: { pinned?: boolean } }
  return post.pinned === true || post.frontmatter?.pinned === true
})
</script>

<template>
  <article
    class="sakura-card sakura-post-card"
    :class="[position, sizeClass, layoutClass, { group: isGroup, 'is-pinned': isPinned }]"
  >
    <!-- 置顶徽章：与上游一致，卡片左上角倾斜图钉 -->
    <span v-if="isPinned" class="sakura-post-pin" title="置顶" aria-label="置顶">
      <span class="i-mdi-pin" aria-hidden="true" />
    </span>

    <!-- 系列徽章：有封面时显示在封面左上角；置顶卡片下移避开图钉 -->
    <span
      v-if="cover && seriesName"
      class="sakura-post-series"
      :title="`系列：${seriesName}`"
    >{{ seriesName }}</span>

    <SakuraImageCard v-if="cover" class="sakura-post-card__cover aspect-video" :to="post.path" :src="cover || defaultImage" v-bind="imageCard" />

    <div flex="~ col" class="post-card-content" :class="cover && 'has-cover'">
      <slot>
        <SakuraPostCardInfo :post />
      </slot>
    </div>
  </article>
</template>

<style lang="scss" scoped>
@use 'valaxy/client/styles/mixins/index.scss' as *;

.sakura-post-card {
  position: relative;
  display: flex;
  overflow: hidden;
  justify-content: space-between;
  color: var(--sakura-color-text);
  background: var(--sakura-post-card-bg);
  min-height: var(--sakura-post-card-height);
  border-radius: var(--sakura-post-card-rd);
  /* 上游：浅色模式为 1px 黑色描边，卡片本体不带投影 */
  border: 1px solid rgba(0, 0, 0, 0.85);
  filter: none;
  transition: transform 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease;

  &:hover {
    transform: scale(1.01);
    border-color: var(--sakura-color-primary);
  }

  /* 置顶卡片：主色描边 */
  &.is-pinned {
    border-color: color-mix(in srgb, var(--sakura-color-primary) 55%, rgba(0, 0, 0, 0.85));
  }

  /* 图钉徽章：上游卡片左上角 24px 圆形，主色混合底 + 内高光 */
  .sakura-post-pin {
    position: absolute;
    top: 6px;
    left: 6px;
    right: auto;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    margin: 0;
    border: 1px solid color-mix(in srgb, var(--sakura-color-primary) 24%, #fff);
    border-radius: 999px;
    background: color-mix(in srgb, var(--sakura-post-card-bg) 82%, var(--sakura-color-primary));
    color: color-mix(in srgb, var(--sakura-color-primary) 88%, #fff);
    box-shadow:
      0 3px 8px color-mix(in srgb, #000 12%, transparent),
      inset 0 1px 0 color-mix(in srgb, #fff 46%, transparent);
    transform: rotate(-24deg);
    pointer-events: none;

    .i-mdi-pin {
      width: 15px;
      height: 15px;
      font-size: 15px;
    }
  }

  .post-card-content {
    padding: 20px 39px;
    min-width: 0;
  }

  /* 卡片内文字层级（上游基准；首页 size-* 档位会在后面覆盖字号与间距） */
  :deep(.sakura-post-title) {
    margin: 0;
    padding-bottom: 16px;
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.25;
    color: var(--sakura-color-text-deep);
  }

  :deep(.sakura-post-excerpt) {
    margin: 0 0 9px;
    padding-bottom: 8px;
    font-size: 1rem;
    line-height: 1.6;
    color: var(--sakura-color-text);
  }

  :deep(.sakura-post-meta) {
    padding-bottom: 8px;
  }

  /* 封面：上游卡片封面占比由 --sakura-post-card-img-width 控制（非分组/非上下排列） */
  &:not(.group):not(.layout-stack) > .sakura-post-card__cover {
    flex: 0 0 var(--sakura-post-card-img-width);
    width: var(--sakura-post-card-img-width);
    max-width: var(--sakura-post-card-img-width);
    height: 100%;
    align-self: stretch;
    display: block;
    overflow: hidden;
    min-height: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center;
      display: block;
    }
  }

  @at-root html.dark & {
    border-color: var(--sakura-color-divider);

    &:hover {
      border-color: var(--sakura-color-primary);
    }

    &.is-pinned {
      border-color: color-mix(in srgb, var(--sakura-color-primary) 45%, var(--sakura-color-divider));
    }
  }

  &.group {
    flex-direction: column;

    .post-card-content {
      padding-inline: 20px;

      &.has-cover {
        width: 100%;
      }
    }

    .sakura-image-card {
      width: 100%;
      max-width: 100%;
    }
  }

  &:not(.group) {
    height: var(--sakura-post-card-height);

    .post-card-content {
      padding: 20px 39px;

      &.has-cover {
        width: calc(100% - var(--sakura-post-card-img-width));
      }
    }

    &.left {
      flex-direction: row-reverse;
    }

    &.right {
      text-align: right;
    }

    @media (max-width: 767px) {
      height: auto;
      flex-direction: column;

      &.left,
      &.right {
        flex-direction: column;
        text-align: inherit;
      }

      .post-card-content {
        padding-inline: 20px;

        &.has-cover {
          width: 100%;
        }
      }

      .sakura-image-card {
        width: 100%;
      }
    }
  }

  @media (max-width: 767px) {
    --sakura-post-card-height: 200px;
  }

  /* ===== 系列徽章：封面左上角 8px（既有需求），红渐变底、白字 ===== */
  .sakura-post-series {
    position: absolute;
    top: 8px;
    left: 8px;
    right: auto;
    z-index: 3;
    display: inline-flex;
    align-items: center;
    max-width: calc(100% - 16px);
    margin: 0;
    padding: 2px 10px;
    border-radius: 7px;
    background: linear-gradient(
      120deg,
      color-mix(in srgb, var(--sakura-color-primary) 55%, #fff) 0%,
      var(--sakura-color-primary) 55%,
      color-mix(in srgb, var(--sakura-color-primary) 82%, #000) 100%
    );
    color: #fff;
    font-size: 12.5px;
    font-weight: 500;
    line-height: 1.5;
    letter-spacing: 0.02em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
    box-shadow:
      0 0 10px color-mix(in srgb, var(--sakura-color-primary) 40%, transparent),
      0 4px 10px rgba(0, 0, 0, 0.26),
      0 1px 3px rgba(0, 0, 0, 0.16);
  }

  /* 置顶卡片：图钉占 top 6px + 24px 高，系列徽章下移到图钉下方 8px 处，避免重叠 */
  &.is-pinned .sakura-post-series {
    top: 38px;
  }

  /* ===== 首页卡片尺寸档位：高度 + 封面占比 + 字号一起分档 ===== */
  &.size-compact {
    --sakura-post-card-height: 200px;
    --sakura-post-card-img-width: 42%;
    --sakura-post-card-pad-y: 14px;
    --sakura-post-card-pad-x: 24px;
    --sakura-post-card-title-size: 1.25rem;
    --sakura-post-card-title-line: 1.55rem;
    --sakura-post-card-title-gap: 8px;
    --sakura-post-card-excerpt-size: 0.875rem;
    --sakura-post-card-excerpt-line: 1.35rem;
    --sakura-post-card-stack-cover-height: 170px;
  }

  &.size-normal {
    --sakura-post-card-height: 250px;
    --sakura-post-card-img-width: 50%;
    --sakura-post-card-pad-y: 20px;
    --sakura-post-card-pad-x: 32px;
    --sakura-post-card-title-size: 1.5rem;
    --sakura-post-card-title-line: 1.9rem;
    --sakura-post-card-title-gap: 12px;
    --sakura-post-card-excerpt-size: 1rem;
    --sakura-post-card-excerpt-line: 1.55rem;
    --sakura-post-card-stack-cover-height: 230px;
  }

  &.size-wide {
    --sakura-post-card-height: 320px;
    --sakura-post-card-img-width: 56%;
    --sakura-post-card-pad-y: 26px;
    --sakura-post-card-pad-x: 40px;
    --sakura-post-card-title-size: 1.75rem;
    --sakura-post-card-title-line: 2.2rem;
    --sakura-post-card-title-gap: 16px;
    --sakura-post-card-excerpt-size: 1.125rem;
    --sakura-post-card-excerpt-line: 1.7rem;
    --sakura-post-card-stack-cover-height: 300px;
  }

  &.size-compact,
  &.size-normal,
  &.size-wide {
    .post-card-content {
      padding: var(--sakura-post-card-pad-y) var(--sakura-post-card-pad-x);
    }

    :deep(.sakura-post-title) {
      padding-bottom: var(--sakura-post-card-title-gap, 16px);
      font-size: var(--sakura-post-card-title-size);
      line-height: var(--sakura-post-card-title-line);
    }

    :deep(.sakura-post-excerpt) {
      font-size: var(--sakura-post-card-excerpt-size);
      line-height: var(--sakura-post-card-excerpt-line);
    }
  }

  /* ===== 左右过渡：封面固定居左，标题居右并左对齐 ===== */
  &.layout-side:not(.group) {
    flex-direction: row;
    height: var(--sakura-post-card-height);
    text-align: left;

    .sakura-image-card {
      flex: none;
      width: var(--sakura-post-card-img-width);
      height: 100%;
      aspect-ratio: auto;
    }

    .post-card-content {
      text-align: left;

      &.has-cover {
        width: calc(100% - var(--sakura-post-card-img-width));
        padding: var(--sakura-post-card-pad-y, 20px) var(--sakura-post-card-pad-x, 39px);
      }
    }
  }

  /* ===== 上下过渡：封面在上，标题在下 ===== */
  &.layout-stack:not(.group) {
    flex-direction: column;
    height: auto;
    min-height: 0;
    text-align: left;

    .sakura-image-card {
      flex: none;
      width: 100%;
      max-width: 100%;
      height: var(--sakura-post-card-stack-cover-height, 230px);
      aspect-ratio: auto;
    }

    .post-card-content {
      width: 100%;
      padding: var(--sakura-post-card-pad-y, 20px) var(--sakura-post-card-pad-x, 39px);
      text-align: left;

      &.has-cover {
        width: 100%;
      }
    }
  }

  @media (max-width: 767px) {
    /* 手机端左右过渡自动改为上下排列，保持原有窄屏体验 */
    &.layout-side:not(.group) {
      flex-direction: column;
      height: auto;
      text-align: left;

      .sakura-image-card {
        width: 100%;
        max-width: 100%;
        height: auto;
        aspect-ratio: 16 / 9;
      }

      .post-card-content.has-cover {
        width: 100%;
        padding-inline: 20px;
      }
    }

    &.layout-stack:not(.group) {
      .sakura-image-card {
        width: 100%;
        max-width: 100%;
        height: var(--sakura-post-card-stack-cover-height, 230px);
      }

      .post-card-content {
        padding-inline: 20px;
      }
    }

    /* 未指定排版档位（分类/标签等）的卡片：窄屏封面同样铺满并保持 16:9 */
    &:not(.group):not(.layout-stack) > .sakura-post-card__cover {
      flex: 0 0 auto;
      width: 100%;
      max-width: 100%;
      height: auto;
      aspect-ratio: 16 / 9;
    }
  }
}
</style>
