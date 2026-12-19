<script lang="ts" setup>
import type { Post } from 'valaxy'
import { useConfig, useTags } from 'valaxy'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getDynamicTagMap, loadDynamicTaxonomy, useDynamicTaxonomyState } from '../../composables/useDynamicTaxonomy'
import { fetchFilteredPosts } from '../../utils/postsApi'
import { toValaxyCompatiblePosts } from '../../utils/dynamicPostIndex'

type TagsStyle = 'list' | 'chart'

interface TagsPageThemeConfig {
  style?: TagsStyle
  chartLength?: number
}

const route = useRoute()
const router = useRouter()
const builtInTags = useTags()
const { loaded: taxonomyLoaded } = useDynamicTaxonomyState()
const filteredPosts = ref<Post[]>([])
const config = useConfig()
const { t } = useI18n()

const tags = computed(() => {
  if (taxonomyLoaded.value) {
    const dynamic = getDynamicTagMap()
    if (dynamic.size)
      return dynamic
  }
  return builtInTags.value
})

const tagStyle = computed(() => {
  const themeConfig = config.value?.themeConfig as { tagsPage?: TagsPageThemeConfig } | undefined
  return themeConfig?.tagsPage?.style ?? 'list'
})

const chartLength = computed(() => {
  const themeConfig = config.value?.themeConfig as { tagsPage?: TagsPageThemeConfig } | undefined
  return themeConfig?.tagsPage?.chartLength ?? 10
})

const curTag = computed(() => route.query.tag as string || '')

async function loadTagPosts(tag: string) {
  if (!tag || !taxonomyLoaded.value) {
    filteredPosts.value = []
    return
  }
  const data = await fetchFilteredPosts({ tag, pageSize: 100 })
  filteredPosts.value = toValaxyCompatiblePosts(data.posts) as Post[]
}

onMounted(() => {
  void loadDynamicTaxonomy()
})

watch([curTag, taxonomyLoaded], () => {
  void loadTagPosts(curTag.value)
}, { immediate: true })

function displayTag(tag: string) {
  router.push({ query: { tag } })
}
</script>

<template>
  <SakuraPage class="sakura-tags-page sakura-taxonomy-page">
    <RouterView v-slot="{ Component }">
      <component :is="Component">
        <template #main-content>
          <slot name="content">
            <div>
              <div class="sakura-text-light sakura-taxonomy-count" text="center" p="2">
                {{ t('counter.tags', Array.from(tags).length) }}
              </div>

              <template v-if="tagStyle === 'chart'">
                <SakuraTagsChart :display-length="chartLength" />

                <div class="sakura-tags-list items-end justify-center" flex="~ wrap" gap="1">
                  <SakuraButton
                    v-for="([key, tag]) in Array.from(tags).sort()"
                    :key="key"
                    class="sakura-tag-button"
                    :class="{ clicked: curTag === key.toString() }"
                    @click="displayTag(key.toString())"
                  >
                    <span mx-1 inline-flex>{{ key }}</span>
                    <span inline-flex text="xs">[{{ tag.count }}]</span>
                  </SakuraButton>
                </div>

                <SakuraDivider icon="i-fa6-solid:water" text="文章列表" :divider="false" />
              </template>

              <template v-else>
                <div class="sakura-tags-list items-end justify-center" flex="~ wrap" gap="1">
                  <SakuraButton
                    v-for="([key, tag]) in Array.from(tags).sort()"
                    :key="key"
                    class="sakura-tag-button"
                    :class="{ clicked: curTag === key.toString() }"
                    @click="displayTag(key.toString())"
                  >
                    <span mx-1 inline-flex>{{ key }}</span>
                    <span inline-flex text="xs">[{{ tag.count }}]</span>
                  </SakuraButton>
                </div>

                <SakuraDivider icon="i-fa6-solid:water" text="文章列表" :divider="false" />
              </template>
            </div>
          </slot>
        </template>

        <template #main-nav-before>
          <slot name="post">
            <div v-if="curTag" class="sakura-tags-posts">
              <SakuraPostList :posts="filteredPosts" />
            </div>
          </slot>
        </template>
      </component>
    </RouterView>
  </SakuraPage>
</template>

<style lang="scss" scoped>
.sakura-tags-list {
  width: 100%;
  max-width: var(--sakura-content-max-width, 960px);
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
  margin-inline: auto;
  padding-inline: var(--sakura-content-padding-x, 16px);
  box-sizing: border-box;
}
</style>

<style lang="scss">
.sakura-tags-page {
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

  /* 上游胶囊筛选标签：透明底、细边框、主色悬停/选中态，不显示 # 前缀 */
  .sakura-tags-list .sakura-tag-button {
    display: inline-block;
    padding: 4px 12px;
    border: 1px solid var(--sakura-color-border);
    border-radius: 999px;
    color: inherit !important;
    background-color: transparent;
    box-shadow: none;
    font-size: 0.88rem;
    line-height: 1.5;
    cursor: pointer;
    transition:
      color 0.3s ease-in-out,
      border-color 0.2s ease-in-out;

    &:hover,
    &.clicked {
      color: var(--sakura-color-primary) !important;
      border-color: var(--sakura-color-primary);
    }

    &::before {
      content: none;
    }
  }

  .sakura-tags-posts {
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
  .sakura-page-content .sakura-divider {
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

html.dark .sakura-tags-page {
  .sakura-stat-chart {
    border-color: transparent;
    background: transparent;
  }
}
</style>
