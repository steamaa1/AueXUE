<script setup lang="ts">
import type { Post } from 'valaxy'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useMergedPostList } from '../composables/useMergedPostList'
import { useThemeConfig } from '../node_modules/valaxy-theme-sakura/composables'
import { isHomePaginationPath } from '../utils/homePagination'

const props = defineProps<{
  icon?: string
  text?: string
  posts?: Post[]
}>()

const themeConfig = useThemeConfig()
const postsList = useMergedPostList()
const route = useRoute()

const isImageReversed = computed(() => themeConfig.value.postList?.isImageReversed)

const icon = computed(() => props.icon ?? themeConfig.value.ui.postList?.icon)
const text = computed(() => props.text ?? themeConfig.value.postList?.text)
const posts = computed(() => props.posts || postsList.value)

/**
 * 首页卡片排版：只在「首页/分页路由」且未外部传入 posts 时生效。
 * 分类页、标签页等传入 posts 的列表保持原有左右交替样式，不受后台设置影响。
 */
const isHomeList = computed(() => !props.posts && isHomePaginationPath(route.path))

/** 首页卡片设置来自后台「站点设置」，类型上按可选字段读取，避免主题类型缺字段时报错 */
const homeConfig = computed(() => (themeConfig.value.home ?? {}) as { cardSize?: string, cardLayout?: string })
const cardLayout = computed<'side' | 'stack'>(() => homeConfig.value.cardLayout === 'stack' ? 'stack' : 'side')
const cardSize = computed<'compact' | 'normal' | 'wide'>(() => {
  const size = homeConfig.value.cardSize
  return size === 'compact' || size === 'wide' ? size : 'normal'
})

/** 左右过渡：封面固定居左，标题居右；其它页面沿用原来的交替排列 */
function resolvePosition(index: number): 'left' | 'right' {
  if (isHomeList.value)
    return 'right'
  return index % 2 === (isImageReversed.value ? 1 : 0) ? 'left' : 'right'
}
</script>

<template>
  <div id="home-post-list" class="sakura-post-list">
    <!-- 上游首页/列表页没有空分隔线：仅在后台显式配置了图标或文字时才渲染标题分隔 -->
    <SakuraDivider v-if="icon || text" :icon :text />
    <div class="post-list-container">
      <SakuraPostCard
        v-for="(post, index) in posts"
        :id="`article-${index}`"
        :key="post.path || index"
        class="article-list"
        :cols="1"
        :position="resolvePosition(index)"
        :size="isHomeList ? cardSize : undefined"
        :layout="isHomeList ? cardLayout : undefined"
        :post
      />
    </div>
  </div>
</template>
