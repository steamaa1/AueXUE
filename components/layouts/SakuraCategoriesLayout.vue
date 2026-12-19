<script lang="ts" setup>
import type { Post } from 'valaxy'
import { useCategories, useConfig } from 'valaxy'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { getDynamicCategoryMap, loadDynamicTaxonomy, useDynamicTaxonomyState } from '../../composables/useDynamicTaxonomy'
import { fetchFilteredPosts } from '../../utils/postsApi'
import { toValaxyCompatiblePosts } from '../../utils/dynamicPostIndex'

type CategoriesStyle = 'list' | 'chart'

interface CategoriesThemeConfig {
  style?: CategoriesStyle
}

const config = useConfig()
const builtInCategories = useCategories()
const { loaded: taxonomyLoaded } = useDynamicTaxonomyState()
const filteredPosts = ref<Post[]>([])

const { t } = useI18n()
const route = useRoute()
const curCategory = computed(() => (route.query.category || '') as string)

const categories = computed(() => {
  if (taxonomyLoaded.value) {
    const dynamic = getDynamicCategoryMap()
    if (dynamic.size) {
      return {
        children: dynamic,
      } as typeof builtInCategories.value
    }
  }
  return builtInCategories.value
})

const categoryStyle = computed(() => {
  const themeConfig = config.value?.themeConfig as { categories?: CategoriesThemeConfig } | undefined
  return themeConfig?.categories?.style ?? 'list'
})

async function loadCategoryPosts(category: string) {
  if (!category || !taxonomyLoaded.value) {
    filteredPosts.value = []
    return
  }
  const data = await fetchFilteredPosts({ category, pageSize: 100 })
  filteredPosts.value = toValaxyCompatiblePosts(data.posts) as Post[]
}

onMounted(() => {
  void loadDynamicTaxonomy()
})

watch([curCategory, taxonomyLoaded], () => {
  void loadCategoryPosts(curCategory.value)
}, { immediate: true })
</script>

<template>
  <SakuraPage class="sakura-categories-page sakura-taxonomy-page">
    <RouterView v-slot="{ Component }">
      <component :is="Component">
        <template #main-content>
          <slot name="content">
            <div>
              <div text="center" class="yun-text-light sakura-taxonomy-count" p="2">
                {{ t('counter.categories', Array.from(categories.children).length) }}
              </div>

              <SakuraCategoriesChart
                v-if="categoryStyle === 'chart'"
                :categories="categories.children"
              />
              <div v-else class="sakura-categories-list">
                <SakuraCategories
                  :categories="categories.children"
                />
              </div>
            </div>
          </slot>
        </template>

        <template #main-nav-before>
          <slot name="posts">
            <div v-if="curCategory" class="sakura-categories-posts">
              <SakuraPostList w="full" :posts="filteredPosts" />
            </div>
          </slot>
        </template>
      </component>
    </RouterView>
  </SakuraPage>
</template>

<style lang="scss">
.sakura-categories-page {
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

  /* 对齐上游 page-header__inner：标题与页头说明收在内容宽内 */
  .sakura-page-header .sakura-header-container {
    width: 100%;
    max-width: var(--sakura-content-max-width, 960px);
    margin-inline: auto;
    padding-inline: var(--sakura-content-padding-x, 16px);
    box-sizing: border-box;
  }

  .sakura-taxonomy-count {
    width: 100%;
    max-width: var(--sakura-content-max-width, 960px);
    margin: 0 auto 8px;
    padding-inline: var(--sakura-content-padding-x, 16px);
    box-sizing: border-box;
    color: var(--sakura-color-text-muted);
    text-align: center;
  }

  .sakura-categories-list {
    width: 100%;
    max-width: var(--sakura-content-max-width, 960px);
    margin: 8px auto 0;
    padding-inline: var(--sakura-content-padding-x, 16px);
    box-sizing: border-box;
  }

  .sakura-categories-posts {
    width: 100%;
    max-width: var(--sakura-content-max-width, 960px);
    margin: 8px auto 0;
    padding-inline: var(--sakura-content-padding-x, 16px);
    box-sizing: border-box;

    .sakura-post-list {
      width: 100%;
      max-width: 100%;
      margin-inline: 0;
      padding-inline: 0;
    }
  }

  /* 上游分类/标签/归档页的统计图去边框与底色，融入页面内容 */
  .sakura-stat-chart {
    border: none;
    background: transparent;
  }

  /* 上游 section-divider：无底边、居中、图标用主色 */
  .sakura-page-content .sakura-divider,
  .sakura-categories-posts .sakura-divider {
    justify-content: center;
    gap: 8px;
    margin: 24px auto 16px;
    padding: 0;
    border-bottom: none;
    color: var(--sakura-color-text-muted);
    font-size: 0.95rem;

    .sakura-divider-icon {
      color: var(--sakura-color-primary);
    }
  }
}

html.dark .sakura-categories-page {
  .sakura-stat-chart {
    border-color: transparent;
    background: transparent;
  }
}
</style>
