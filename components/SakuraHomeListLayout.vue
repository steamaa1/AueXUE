<!--
  首页 list 布局：文章以横向列表行呈现，可选右侧栏（随机文章 + 标签云）。
  受后台「站点设置 → 首页布局」控制：layout = list、listSidebar = 是否显示侧栏。
  视觉对齐上游 AIOVTUE 的 list 模式：无卡片底色的分隔行、3:2 封面、单行标题/摘要、
  底部分类标签信息 + 右侧日期。
-->
<script setup lang="ts">
import { computed } from 'vue'
import { useMergedPostList } from '../composables/useMergedPostList'

const posts = useMergedPostList()

function formatDate(value?: string) {
  if (!value)
    return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime()))
    return ''
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

const rows = computed(() =>
  (posts.value || []).map((post) => {
    const item = post as typeof post & { pinned?: boolean, frontmatter?: { pinned?: boolean } }
    return {
      title: post.title || '未命名',
      link: post.path || post.url || '#',
      date: formatDate(post.date),
      excerpt: post.excerpt || post.description || '',
      tags: Array.isArray(post.tags) ? post.tags.slice(0, 3) : [],
      cover: typeof post.cover === 'string' ? post.cover : '',
      pinned: item.pinned === true || item.frontmatter?.pinned === true,
    }
  }),
)
</script>

<template>
  <div id="home-post-list" class="home-list">
    <ul class="home-list__rows">
      <li v-for="row in rows" :key="row.link" class="home-list__row" :class="{ 'is-pinned': row.pinned }">
        <a class="home-list__link" :href="row.link">
          <div v-if="row.cover" class="home-list__cover">
            <img :src="row.cover" :alt="row.title" loading="lazy" decoding="async">
          </div>

          <div class="home-list__body">
            <h3 class="home-list__title">
              {{ row.title }}
            </h3>
            <p v-if="row.excerpt" class="home-list__excerpt">{{ row.excerpt }}</p>

            <div class="home-list__meta">
              <div v-if="row.tags.length" class="home-list__tags">
                <span v-for="tag in row.tags" :key="tag" class="home-list__tag">
                  <span class="home-list__tag-icon i-mdi-tag-multiple" aria-hidden="true" />
                  {{ tag }}
                </span>
              </div>
              <time v-if="row.date" class="home-list__date">
                <span class="home-list__date-icon i-mdi-clock-outline" aria-hidden="true" />
                {{ row.date }}
              </time>
            </div>
          </div>

          <span v-if="row.pinned" class="home-list__pin" title="置顶" aria-label="置顶">
            <span class="i-mdi-pin" aria-hidden="true" />
          </span>
        </a>
      </li>
    </ul>

    <p v-if="!rows.length" class="home-list__empty">
      暂无文章
    </p>
  </div>
</template>

<style lang="scss" scoped>
.home-list {
  width: 100%;
  min-width: 0;

  &__rows {
    display: flex;
    flex-direction: column;
    gap: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__row {
    border-bottom: 1px solid var(--sakura-color-divider);

    &:last-child {
      border-bottom: none;
    }
  }

  &__link {
    position: relative;
    display: flex;
    align-items: center;
    gap: 16px;
    box-sizing: border-box;
    min-height: 116px;
    padding: 8px 0;
    color: inherit;
    text-decoration: none;
    background: transparent;
    transition: color 0.2s ease;
  }

  &__cover {
    flex: 0 0 auto;
    align-self: center;
    width: auto;
    height: calc(116px - 16px);
    max-height: calc(116px - 16px);
    aspect-ratio: 3 / 2;
    border-radius: 6px;
    overflow: hidden;
    background: color-mix(in srgb, var(--sakura-color-primary) 8%, var(--sakura-post-card-bg));

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center;
      transition: transform 0.3s ease;
    }
  }

  &__body {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    align-self: stretch;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    gap: 3px;
    padding-top: 4px;
  }

  &__title {
    margin: 0;
    font-size: 1.0625rem;
    font-weight: 700;
    line-height: 1.3;
    color: var(--sakura-color-text-deep);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    overflow: hidden;
    transition: color 0.2s ease-out;
  }

  &__link:hover &__title {
    color: var(--sakura-color-action);
  }

  &__link:hover &__cover img {
    transform: scale(1.04);
  }

  &__excerpt {
    margin: 0;
    font-size: 0.8125rem;
    line-height: 1.35;
    color: var(--sakura-color-text-muted);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    overflow: hidden;
    min-height: 1.35em;
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
    margin-top: auto;
    font-size: 0.6875rem;
    line-height: 1.2;
    color: var(--sakura-color-text-muted);
  }

  &__tags {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    overflow: hidden;
  }

  &__tag {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
    max-width: 100%;
    line-height: 1.2;
    color: inherit;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__tag-icon,
  &__date-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1em;
    height: 1em;
    font-size: 0.875em;
    line-height: 1;
  }

  &__date {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 4px;
    flex: none;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    color: inherit;
  }

  /* 列表模式置顶标记：上游 list 卡片右上角、顺向倾斜 */
  &__pin {
    position: absolute;
    top: 8px;
    right: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border: 1px solid color-mix(in srgb, var(--sakura-color-primary) 24%, #fff);
    border-radius: 999px;
    background: color-mix(in srgb, var(--sakura-post-card-bg) 82%, var(--sakura-color-primary));
    color: color-mix(in srgb, var(--sakura-color-primary) 88%, #fff);
    box-shadow:
      0 3px 8px color-mix(in srgb, #000 12%, transparent),
      inset 0 1px 0 color-mix(in srgb, #fff 46%, transparent);
    transform: rotate(24deg);
    pointer-events: none;

    .i-mdi-pin {
      width: 16px;
      height: 16px;
      font-size: 16px;
    }
  }

  &__empty {
    margin: 2rem 0;
    text-align: center;
    color: var(--sakura-color-text-muted);
  }
}

@media (max-width: 767px) {
  .home-list {
    &__link {
      gap: 10px;
      min-height: 92px;
      padding: 8px 0;
    }

    &__cover {
      height: calc(92px - 16px);
      max-height: calc(92px - 16px);
      aspect-ratio: 4 / 3;
    }

    &__body {
      padding-top: 2px;
      gap: 2px;
    }

    &__title {
      font-size: 1.0625rem;
    }

    &__excerpt {
      font-size: 0.75rem;
    }

    &__tags {
      display: none;
    }

    &__date-icon {
      display: none;
    }
  }
}
</style>
