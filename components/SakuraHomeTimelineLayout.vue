<!--
  首页 timeline 布局：沿中间时间轴左右交替排列文章（日期贴近轴线、内容向外展开）。
  受后台「站点设置 → 首页布局」控制：layout = timeline。
  视觉对齐上游 AIOVTUE 的 timeline 模式，窄屏改为左侧单轴。
-->
<script setup lang="ts">
import { computed } from 'vue'
import { useMergedPostList } from '../composables/useMergedPostList'

const posts = useMergedPostList()

const items = computed(() =>
  (posts.value || []).map((post) => {
    const item = post as typeof post & { pinned?: boolean, frontmatter?: { pinned?: boolean } }
    const raw = post.date ? new Date(post.date) : null
    const valid = raw && !Number.isNaN(raw.getTime())
    return {
      title: post.title || '未命名',
      link: post.path || post.url || '#',
      year: valid ? String(raw.getFullYear()) : '',
      md: valid ? `${String(raw.getMonth() + 1).padStart(2, '0')}-${String(raw.getDate()).padStart(2, '0')}` : '',
      excerpt: post.excerpt || post.description || '',
      tags: Array.isArray(post.tags) ? post.tags.slice(0, 3) : [],
      pinned: item.pinned === true || item.frontmatter?.pinned === true,
    }
  }),
)
</script>

<template>
  <div id="home-post-list" class="home-timeline">
    <ol v-if="items.length" class="home-timeline__list">
      <li
        v-for="(item, index) in items"
        :key="item.link"
        class="home-timeline__item"
        :class="[index % 2 === 0 ? 'is-left' : 'is-right', { 'is-pinned': item.pinned }]"
      >
        <div class="home-timeline__inner">
          <div class="home-timeline__content">
            <a class="home-timeline__link" :href="item.link">
              <h3 class="home-timeline__title">
                <span v-if="item.pinned" class="home-timeline__title-pin" title="置顶" aria-label="置顶">
                  <span class="i-mdi-pin" aria-hidden="true" />
                </span>
                {{ item.title }}
              </h3>
              <p v-if="item.excerpt" class="home-timeline__excerpt">{{ item.excerpt }}</p>
              <div v-if="item.tags.length" class="home-timeline__tags">
                <span v-for="tag in item.tags" :key="tag" class="home-timeline__tag">
                  <span class="home-timeline__tag-icon i-mdi-tag-multiple" aria-hidden="true" />
                  {{ tag }}
                </span>
              </div>
            </a>
          </div>

          <time v-if="item.year || item.md" class="home-timeline__date">
            <span class="home-timeline__year">{{ item.year }}</span>
            <span class="home-timeline__md">{{ item.md }}</span>
          </time>
        </div>

        <span class="home-timeline__dot" aria-hidden="true" />
      </li>
    </ol>

    <p v-else class="home-timeline__empty">
      暂无文章
    </p>
  </div>
</template>

<style lang="scss" scoped>
.home-timeline {
  --home-timeline-axis: 50%;
  --home-timeline-dot-size: 12px;
  --home-timeline-axis-gap: 10px;
  --home-timeline-axis-inset: calc(var(--home-timeline-dot-size) / 2 + var(--home-timeline-axis-gap));
  width: 100%;
  position: relative;

  &__list {
    position: relative;
    list-style: none;
    margin: 0;
    padding: 8px 0 0;

    /* 中间竖轴 */
    &::before {
      content: '';
      position: absolute;
      left: var(--home-timeline-axis);
      top: 0;
      bottom: 0;
      width: 2px;
      transform: translateX(-50%);
      background: color-mix(in srgb, var(--sakura-timeline-color, var(--sakura-color-primary)) 40%, var(--sakura-color-divider));
      border-radius: 1px;
      z-index: 0;
      pointer-events: none;
    }
  }

  &__item {
    position: relative;
    margin-bottom: 28px;
    z-index: 1;

    &.is-pinned .home-timeline__inner {
      border-color: color-mix(in srgb, var(--sakura-color-primary) 40%, var(--sakura-color-divider));
    }
  }

  &__dot {
    position: absolute;
    left: var(--home-timeline-axis);
    top: 0.1rem;
    box-sizing: border-box;
    width: var(--home-timeline-dot-size);
    height: var(--home-timeline-dot-size);
    transform: translateX(-50%);
    border-radius: 50%;
    border: 2px solid var(--sakura-color-background);
    background: var(--sakura-timeline-color, var(--sakura-color-primary));
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--sakura-timeline-color, var(--sakura-color-primary)) 30%, transparent);
    z-index: 2;
    pointer-events: none;
  }

  &__inner {
    display: flex;
    align-items: flex-start;
    gap: var(--home-timeline-axis-gap);
    box-sizing: border-box;
  }

  &__item.is-left &__inner {
    width: calc(50% - var(--home-timeline-axis-inset));
    margin-right: calc(50% + var(--home-timeline-axis-inset));
    flex-direction: row;
    justify-content: flex-end;
  }

  &__item.is-right &__inner {
    width: calc(50% - var(--home-timeline-axis-inset));
    margin-left: calc(50% + var(--home-timeline-axis-inset));
    flex-direction: row-reverse;
    justify-content: flex-end;
  }

  &__content {
    flex: 0 1 auto;
    min-width: 0;
    max-width: 22rem;
  }

  &__item.is-left &__content {
    text-align: right;
  }

  &__item.is-right &__content {
    text-align: left;
  }

  &__item.is-left &__date {
    text-align: right;
  }

  &__item.is-right &__date {
    text-align: left;
  }

  &__item.is-left &__tags {
    justify-content: flex-end;
  }

  &__item.is-right &__tags {
    justify-content: flex-start;
  }

  &__link {
    display: block;
    color: inherit;
    text-decoration: none;

    &:hover .home-timeline__title {
      color: var(--sakura-color-action);
    }
  }

  &__date {
    flex: 0 0 auto;
    min-width: 2.75rem;
    color: var(--sakura-color-text-muted);
    font-variant-numeric: tabular-nums;
    line-height: 1.35;
    white-space: nowrap;
  }

  &__title {
    margin: 0 0 8px;
    font-size: 1.25rem;
    font-weight: 400;
    line-height: 1.35;
    color: var(--sakura-color-text-deep);
    transition: color 0.2s ease-out;
  }

  &__title-pin {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-right: 0.25em;
    color: color-mix(in srgb, var(--sakura-color-primary) 88%, #fff);
    vertical-align: middle;
    transform: rotate(-24deg);

    .i-mdi-pin {
      width: 1em;
      height: 1em;
      font-size: 1em;
    }
  }

  &__excerpt {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.65;
    color: var(--sakura-color-text-muted);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    margin-top: 6px;
    font-size: 0.75rem;
    line-height: 1.3;
    color: var(--sakura-color-text-muted);
  }

  &__tag {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__tag-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1em;
    height: 1em;
    font-size: 0.85em;
  }

  &__year {
    display: block;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--sakura-timeline-color, var(--sakura-color-primary));
  }

  &__md {
    display: block;
    margin-top: 2px;
    font-size: 0.75rem;
  }

  &__empty {
    margin: 2rem 0;
    text-align: center;
    color: var(--sakura-color-text-muted);
  }
}

@media (max-width: 767px) {
  .home-timeline {
    --home-timeline-axis: 14px;

    &__item {
      margin-bottom: 20px;
    }

    &__item.is-left &__inner,
    &__item.is-right &__inner {
      width: auto;
      max-width: none;
      margin-left: calc(var(--home-timeline-axis) + var(--home-timeline-axis-inset));
      margin-right: 0;
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
    }

    &__item.is-left &__content,
    &__item.is-right &__content {
      max-width: none;
      text-align: left;
    }

    &__date,
    &__item.is-left &__date,
    &__item.is-right &__date {
      display: flex;
      align-items: baseline;
      gap: 6px;
      order: -1;
      text-align: left;
      align-self: flex-start;
      line-height: 1.25;
    }

    &__year {
      display: inline;
      font-size: 0.75rem;
    }

    &__md {
      display: inline;
      margin-top: 1px;
      font-size: 0.6875rem;
    }

    &__title {
      margin-bottom: 4px;
      font-size: 1.0625rem;
      line-height: 1.3;
      text-align: left;
    }

    &__excerpt {
      font-size: 0.8125rem;
      line-height: 1.5;
      -webkit-line-clamp: 2;
      text-align: left;
    }

    &__item.is-left &__tags,
    &__item.is-right &__tags {
      justify-content: flex-start;
    }
  }
}
</style>
