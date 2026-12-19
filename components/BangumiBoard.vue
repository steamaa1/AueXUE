<!--
  追番页：三个 tab（想看 / 在看 / 已看）+ 卡片网格。
  数据来自构建期生成的 /data/bangumi.json（见 scripts/fetch-bangumi.mjs）。
-->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

interface BangumiItem {
  title: string
  cover: string
  url: string
  seasonTypeName: string
  area: string
  score: number | null
  follow: string
  view: string
  summary: string
  totalCount: string
  newEp: string
  badge: string
  styles: string[]
  seasonId: number
}

interface BangumiData {
  updatedAt?: string
  vmid?: string
  enabled?: boolean
  quote?: string
  wantWatch: BangumiItem[]
  watching: BangumiItem[]
  watched: BangumiItem[]
}

const data = ref<BangumiData | null>(null)
const loading = ref(true)
const activeTab = ref<'wantWatch' | 'watching' | 'watched'>('watching')

const tabs = computed(() => [
  { key: 'wantWatch' as const, label: '想看', items: data.value?.wantWatch ?? [] },
  { key: 'watching' as const, label: '在看', items: data.value?.watching ?? [] },
  { key: 'watched' as const, label: '已看', items: data.value?.watched ?? [] },
])

const currentItems = computed(() => {
  const tab = tabs.value.find(item => item.key === activeTab.value)
  return tab?.items ?? []
})

const enabled = computed(() => data.value?.enabled === true)
const quote = computed(() => data.value?.quote || '生命不息，追番不止！')

/** 默认落在有内容最多的分类上，避免一进来就是空列表 */
function pickInitialTab(payload: BangumiData) {
  const order = [
    { key: 'watching' as const, count: payload.watching.length },
    { key: 'wantWatch' as const, count: payload.wantWatch.length },
    { key: 'watched' as const, count: payload.watched.length },
  ]
  const best = order.find(item => item.count > 0)
  if (best)
    activeTab.value = best.key
}

onMounted(async () => {
  try {
    const res = await fetch('/data/bangumi.json', { cache: 'no-cache' })
    if (!res.ok)
      throw new Error(String(res.status))
    const payload = await res.json() as BangumiData
    data.value = {
      ...payload,
      wantWatch: payload.wantWatch ?? [],
      watching: payload.watching ?? [],
      watched: payload.watched ?? [],
    }
    if (enabled.value)
      pickInitialTab(data.value)
  }
  catch {
    // 静默：未生成数据时页面显示空态，不影响其它内容
    data.value = { wantWatch: [], watching: [], watched: [], enabled: false }
  }
  finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="bangumi-board">
    <p v-if="quote" class="bangumi-board__quote">
      {{ quote }}
    </p>

    <p v-if="loading" class="bangumi-board__empty">
      加载中…
    </p>

    <p v-else-if="!enabled" class="bangumi-board__empty">
      追番页未启用，可在后台「站点设置 → 追番页」开启。
    </p>

    <template v-else>
      <div class="bangumi-tabs" role="tablist" aria-label="追番分类">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          class="bangumi-tabs__btn"
          :class="{ 'is-active': activeTab === tab.key }"
          :aria-selected="activeTab === tab.key"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
          <span class="bangumi-tabs__count">{{ tab.items.length }}</span>
        </button>
      </div>

      <ul v-if="currentItems.length" class="bangumi-grid">
        <li v-for="item in currentItems" :key="item.seasonId || item.url" class="bangumi-card">
          <a class="bangumi-card__cover" :href="item.url" target="_blank" rel="noopener">
            <img
              v-if="item.cover"
              :src="item.cover"
              :alt="item.title"
              loading="lazy"
              decoding="async"
              referrerpolicy="no-referrer"
              width="96"
              height="128"
            >
          </a>
          <div class="bangumi-card__body">
            <h3 class="bangumi-card__title">
              <a :href="item.url" target="_blank" rel="noopener">{{ item.title }}</a>
            </h3>
            <div class="bangumi-card__stats">
              <span class="bangumi-card__stat">
                <span class="bangumi-card__label">评分</span>
                <span class="bangumi-card__value">{{ item.score ? item.score.toFixed(1) : '-' }}</span>
              </span>
              <span class="bangumi-card__stat">
                <span class="bangumi-card__label">播放量</span>
                <span class="bangumi-card__value">{{ item.view || '-' }}</span>
              </span>
              <span class="bangumi-card__stat">
                <span class="bangumi-card__label">追番数</span>
                <span class="bangumi-card__value">{{ item.follow || '-' }}</span>
              </span>
            </div>
            <p v-if="item.totalCount || item.newEp" class="bangumi-card__episodes">
              {{ item.totalCount || item.newEp }}
            </p>
            <p v-if="item.summary" class="bangumi-card__summary">
              {{ item.summary }}
            </p>
          </div>
        </li>
      </ul>

      <p v-else class="bangumi-board__empty">
        这个分类下还没有番剧
      </p>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.bangumi-board {
  --bangumi-stat-color: #f0a020;

  display: flex;
  flex-direction: column;
  align-items: stretch;
  width: 100%;
  max-width: 760px;
  margin-inline: auto;
  text-align: center;

  &__quote {
    margin: 0 0 1.25rem;
    text-align: center;
    font-size: 0.95rem;
    color: var(--sakura-color-text-muted, #888);
  }

  &__empty {
    margin: 0;
    padding: 48px 16px;
    text-align: center;
    color: var(--sakura-color-text-muted, #888);
    font-size: 0.92rem;
    background: var(--sakura-post-card-bg, var(--sakura-color-background));
    border: 1px dashed var(--sakura-color-border, var(--sakura-color-divider));
    border-radius: var(--sakura-radius, 12px);
  }
}

.bangumi-tabs {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-bottom: 24px;

  &__btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 16px;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--sakura-color-text);
    font-size: 0.9rem;
    cursor: pointer;
    user-select: none;
    transition: background 0.2s ease, color 0.2s ease;

    &:hover {
      background: color-mix(in srgb, var(--sakura-color-primary) 10%, transparent);
    }

    &.is-active {
      background: var(--sakura-color-primary);
      color: #fff;

      &:hover {
        background: var(--sakura-color-action, color-mix(in srgb, var(--sakura-color-primary) 88%, #000));
      }

      .bangumi-tabs__count {
        background: color-mix(in srgb, #fff 22%, transparent);
        color: #fff;
      }
    }
  }

  &__count {
    min-width: 1.4em;
    padding: 0 6px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--sakura-color-text-muted, #888) 14%, transparent);
    color: var(--sakura-color-text-muted, #888);
    font-size: 0.78rem;
    line-height: 1.6;
    text-align: center;
  }
}

.bangumi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 18px;
  margin: 0;
  padding: 0;
  list-style: none;
  width: 100%;
  box-sizing: border-box;
}

.bangumi-card {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  width: 100%;
  height: 100%;
  padding: 14px;
  box-sizing: border-box;
  border: 1px solid var(--sakura-color-divider, rgb(0 0 0 / 12%));
  border-radius: var(--sakura-radius, 12px);
  background: var(--sakura-color-background);
  text-align: left;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    border-color: color-mix(in srgb, var(--bangumi-stat-color) 40%, var(--sakura-color-divider));
    box-shadow: 0 4px 16px color-mix(in srgb, var(--bangumi-stat-color) 8%, transparent);
  }

  &:only-child {
    grid-column: 1 / -1;
    width: calc((100% - 18px) / 2);
    max-width: 100%;
    justify-self: center;
  }

  &__cover {
    display: block;
    flex-shrink: 0;
    width: 96px;
    height: 128px;
    overflow: hidden;
    border-radius: 6px;
    background: color-mix(in srgb, var(--sakura-color-primary) 8%, var(--sakura-post-card-bg, var(--sakura-color-background)));
    color: inherit;
    text-decoration: none;

    img {
      width: 96px;
      height: 128px;
      max-width: none;
      object-fit: cover;
      object-position: center;
      display: block;
    }
  }

  &__body {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    padding-top: 0;
  }

  &__title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.35;

    a {
      display: -webkit-box;
      overflow: hidden;
      color: var(--sakura-color-text-deep);
      text-decoration: none;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 1;

      &:hover {
        color: var(--bangumi-stat-color);
      }
    }
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 10px;
  }

  &__stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    min-width: 52px;

    & + & {
      padding-left: 10px;
      border-left: 1px solid color-mix(in srgb, var(--bangumi-stat-color) 55%, transparent);
    }
  }

  &__label {
    font-size: 0.7rem;
    line-height: 1.2;
    color: var(--bangumi-stat-color);
    opacity: 1;
  }

  &__value {
    font-size: 0.78rem;
    font-weight: 600;
    line-height: 1.2;
    color: var(--bangumi-stat-color);
    white-space: nowrap;
  }

  &__episodes {
    margin: 0;
    flex-shrink: 0;
    font-size: 0.78rem;
    font-weight: 500;
    line-height: 1.4;
    color: var(--bangumi-stat-color);
    white-space: nowrap;
  }

  &__summary {
    display: -webkit-box;
    margin: 0;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    font-size: 0.78rem;
    line-height: 1.55;
    color: var(--sakura-color-text-muted, #888);
  }
}

@media (max-width: 768px) {
  .bangumi-board {
    max-width: none;
  }

  .bangumi-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .bangumi-card {
    gap: 10px;
    padding: 12px;
  }

  .bangumi-card:only-child {
    width: 100%;
  }

  .bangumi-card__cover,
  .bangumi-card__cover img {
    width: 84px;
    height: 112px;
  }

  .bangumi-card__title {
    font-size: 0.94rem;
  }

  .bangumi-card__stats {
    gap: 0 8px;
  }

  .bangumi-card__stat {
    min-width: 46px;
  }

  .bangumi-card__stat + .bangumi-card__stat {
    padding-left: 8px;
  }

  .bangumi-card__label {
    font-size: 0.66rem;
  }

  .bangumi-card__value {
    font-size: 0.74rem;
  }

  .bangumi-card__summary {
    font-size: 0.74rem;
  }
}

html.dark .bangumi-card {
  border-color: color-mix(in srgb, var(--sakura-color-divider) 88%, rgb(255 255 255 / 10%));
  background: color-mix(in srgb, var(--sakura-color-background) 96%, #fff);
}
</style>
