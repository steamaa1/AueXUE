<script lang="ts" setup>
import type { Post } from 'valaxy'
import { useConfig } from 'valaxy'
import { computed, onMounted, ref } from 'vue'
import { loadDynamicTaxonomy, useDynamicTaxonomyState } from '../../composables/useDynamicTaxonomy'
import { fetchPostList } from '../../utils/postsApi'
import { toValaxyCompatiblePosts } from '../../utils/dynamicPostIndex'

type ArchivesStyle = 'list' | 'chart'

interface ArchivesThemeConfig {
  style?: ArchivesStyle
  startMonth?: string
}

const config = useConfig()
const { archives, loaded: taxonomyLoaded } = useDynamicTaxonomyState()
const timelinePosts = ref<Post[]>([])

const archiveStyle = computed(() => {
  const themeConfig = config.value?.themeConfig as { archives?: ArchivesThemeConfig } | undefined
  return themeConfig?.archives?.style ?? 'list'
})

const startMonth = computed(() => {
  const themeConfig = config.value?.themeConfig as { archives?: ArchivesThemeConfig } | undefined
  return themeConfig?.archives?.startMonth ?? '2020-01'
})

onMounted(async () => {
  await loadDynamicTaxonomy()
  const data = await fetchPostList({ pageSize: 100 })
  timelinePosts.value = toValaxyCompatiblePosts(data.posts) as Post[]
})
</script>

<template>
  <SakuraPage class="sakura-archivers-page sakura-archives-page">
    <RouterView v-slot="{ Component }">
      <component :is="Component">
        <template #main-content>
          <slot name="content">
            <div v-if="archiveStyle === 'chart'" class="sakura-archives-chart-section">
              <SakuraArchivesChart
                :posts="timelinePosts"
                :months="taxonomyLoaded ? archives : undefined"
                :start-month="startMonth"
              />
              <SakuraTimeLine :posts="timelinePosts" />
            </div>
            <SakuraTimeLine v-else :posts="timelinePosts" />
          </slot>
        </template>
      </component>
    </RouterView>
  </SakuraPage>
</template>

<style lang="scss">
.sakura-archivers-page,
.sakura-archives-page {
  .sakura-one-columns,
  .sakura-triple-columns {
    width: 100%;
  }

  .sakura-page-content {
    width: 100%;
    max-width: none;
    padding: 0 0 48px;
  }

  main {
    width: 100%;
  }

  .sakura-archives-chart-section {
    width: 100%;
    overflow: visible;
  }

  /* 对齐上游 page-header__inner：标题与页头说明收在内容宽内 */
  .sakura-page-header .sakura-header-container {
    width: 100%;
    max-width: var(--sakura-content-max-width, 960px);
    margin-inline: auto;
    padding-inline: var(--sakura-content-padding-x, 16px);
    box-sizing: border-box;
  }

  /* 上游归档/分类/标签页的统计图去边框与底色，融入页面内容 */
  .sakura-stat-chart {
    border: none;
    background: transparent;
  }

  .post-collapse {
    width: 100%;
    max-width: var(--sakura-content-max-width, 960px);
    margin-inline: auto;
    padding-inline: var(--sakura-content-padding-x, 16px);
    box-sizing: border-box;

    .archive-year {
      color: var(--sakura-color-primary);
      text-align: center;
    }
  }
}

html.dark .sakura-archivers-page,
html.dark .sakura-archives-page {
  .sakura-stat-chart {
    border-color: transparent;
    background: transparent;
  }
}
</style>
