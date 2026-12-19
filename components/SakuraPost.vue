<script lang="ts" setup>
import type { Article } from '@unhead/schema-org'
import { defineArticle, useSchemaOrg } from '@unhead/schema-org/vue'
import { formatDate, useFrontmatter, useFullUrl, useSiteConfig } from 'valaxy'
import { computed, onUnmounted } from 'vue'
import { useThemeConfig } from '../node_modules/valaxy-theme-sakura/composables'
import { resolveImage } from '../node_modules/valaxy-theme-sakura/utils'
import { useDynamicPostFrontmatter, setDynamicPostFrontmatter } from '../composables/useDynamicPostFrontmatter'

const siteConfig = useSiteConfig()
const themeConfig = useThemeConfig()
const staticFrontmatter = useFrontmatter()
const dynamicFrontmatter = useDynamicPostFrontmatter()
const frontmatter = computed(() => ({
  ...staticFrontmatter.value,
  ...(dynamicFrontmatter.value || {}),
}))
const displayFrontmatter = computed(() => {
  const fm = frontmatter.value
  const defaultCover = themeConfig.value.postList?.defaultImage
    ? resolveImage(themeConfig.value.postList.defaultImage)
    : undefined

  return {
    ...fm,
    cover: fm.cover || defaultCover,
  }
})
const url = useFullUrl()

onUnmounted(() => {
  setDynamicPostFrontmatter(null)
})

const showSponsor = computed(() => {
  if (typeof frontmatter.value.sponsor === 'boolean')
    return frontmatter.value.sponsor

  return siteConfig.value.sponsor.enable
})

const article = computed<Article>(() => ({
  '@type': 'BlogPosting',
  'headline': displayFrontmatter.value.title,
  'description': displayFrontmatter.value.description,
  'author': [
    {
      name: siteConfig.value.author.name,
      url: siteConfig.value.author.link,
    },
  ],
  'datePublished': formatDate(displayFrontmatter.value.date || 0),
  'dateModified': formatDate(displayFrontmatter.value.updated || 0),
  'image': displayFrontmatter.value.cover || displayFrontmatter.value.image,
}))

useSchemaOrg(
  defineArticle(article),
)
</script>

<template>
  <SakuraPage class="sakura-post">
    <template #header>
      <SakuraPostHeader
        :key="`${displayFrontmatter.cover || ''}-${displayFrontmatter.title || ''}`"
        :fm="displayFrontmatter"
      />
    </template>

    <template v-if="$slots.left" #left>
      <slot name="left" />
    </template>
    <template #content>
      <slot name="content">
        <RouterView v-slot="{ Component }">
          <component :is="Component">
            <template #main-content-after>
              <SakuraSponsor v-if="showSponsor" />
              <ValaxyCopyright v-if="displayFrontmatter.copyright || siteConfig.license.enabled" :url="url" />
            </template>

            <template #main-nav-after>
              <div class="sakura-post-nav-before-comment">
                <SakuraPostNav />
              </div>
            </template>

            <template #footer>
              <SakuraPostFooter />
            </template>
          </component>
        </RouterView>
      </slot>
    </template>
    <template #right>
      <slot name="right">
        <SakuraAside>
          <SakuraToc />
        </SakuraAside>
      </slot>
    </template>

    <!-- 窄屏目录抽屉：主题在窄屏隐藏右侧栏，这里补齐目录入口 -->
    <SakuraTocDrawer />
  </SakuraPage>
</template>

<style lang="scss">
.sakura-post {
  .sakura-page-content {
    box-sizing: border-box;
    width: 100%;
    max-width: 800px;
    margin-inline: auto;
    padding-block: 24px;
  }

  /* 流体布局：以正文为基准居中，TOC 置于右侧 */
  .sakura-triple-columns {
    --post-content-max: 800px;
    --post-toc-width: clamp(140px, 16vw, 220px);
    --post-toc-gap: clamp(20px, 2.8vw, 44px);
    --post-toc-edge: clamp(12px, 2vw, 32px);

    box-sizing: border-box;
    width: fit-content;
    max-width: calc(100% - 32px);
    margin-inline-start: max(16px, calc(50% - var(--post-content-max) / 2));
    margin-inline-end: auto;
    grid-template-columns:
      minmax(0, min(var(--post-content-max), calc(100vw - var(--post-toc-width) - var(--post-toc-gap) - var(--post-toc-edge) - 80px)))
      minmax(0, var(--post-toc-width)) !important;
    gap: 0 var(--post-toc-gap);

    > aside:first-child {
      display: none;
    }

    > div {
      grid-column: 1;
      min-width: 0;
    }

    > aside:last-child {
      grid-column: 2;
      min-width: 0;
      margin-inline-end: var(--post-toc-edge);
    }

    @media (max-width: 767px) {
      --post-toc-width: 0px;
      --post-toc-gap: 0px;
      --post-toc-edge: 0px;

      width: 100%;
      max-width: none;
      margin-inline: auto;
      grid-template-columns: minmax(0, 1fr) !important;
      gap: 0;

      > aside:last-child {
        display: none;
        margin-inline-end: 0;
      }
    }
  }

  @media (max-width: 767px) {
    overflow-x: clip;
  }

  .sakura-post-nav-before-comment {
    width: 100%;
    margin-bottom: 24px;
  }

  .sakura-post-nav-before-comment .sakura-post-nav .card-prev {
    margin-top: 0;
  }

  .sakura-post .sakura-comment {
    margin-top: 0 !important;
  }

  /* ===== 文章头图：映射上游 post-header：320px 封面、底部居中标题与元信息、深色渐层 ===== */
  .sakura-post-header.sakura-page-header.has-cover {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: hidden;
    padding: 0 16px 24px;
    text-align: center;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: linear-gradient(
        180deg,
        rgb(0 0 0 / 25%) 0%,
        rgb(0 0 0 / 12%) 38%,
        rgb(0 0 0 / 50%) 72%,
        rgb(0 0 0 / 80%) 100%
      );
    }

    .sakura-header-container {
      position: relative;
      z-index: 2;
      width: 100%;
      padding-bottom: 24px;
    }

    .sakura-header-title,
    .sakura-page-header__title {
      color: #fff;
    }

    .sakura-header-title {
      text-shadow: 2px 2px 10px #000;
    }

    .sakura-title {
      font-size: 1.8rem;
      color: #fff;
      text-shadow: 2px 2px 10px #000;
    }
  }

  /* 日期/浏览等元信息：纵向居中、12px；有封面时白色系 + 阴影 */
  .sakura-post-header {
    .sakura-title {
      font-size: 1.8rem;
    }

    .sakura-post-header-meta {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex-wrap: nowrap;
      gap: 0.15em;
      margin-top: 0.5rem;
      padding: 0.25rem 0 0;
      font-size: 12px;
      line-height: 1.4;
      color: var(--sakura-color-text);
      text-align: center;

      > * {
        margin-block: 0;
      }

      * {
        font-size: inherit;
        line-height: inherit;
      }

      .sakura-post-date {
        display: inline-flex;
        align-items: center;
        padding-bottom: 0;
        color: inherit;
      }

      .sakura-post-date__inner {
        display: inline-flex;
        align-items: center;
        gap: 0.25em;
        line-height: 1.4;
        white-space: nowrap;
      }

      .sakura-post-date__icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 1em;
        height: 1em;
        margin: 0;
        font-size: 1em;
        line-height: 1;
        color: inherit;
        flex-shrink: 0;
      }

      time {
        color: inherit;
      }

      a {
        display: inline-flex;
        align-items: center;
        color: inherit;
        text-decoration: none;
        transition: color 0.2s ease-out;

        &:hover {
          color: var(--sakura-color-primary);
        }
      }
    }

    .sakura-post-header-meta__sep,
    .sakura-post-header-meta__item {
      display: inline-flex;
      align-items: center;
      line-height: 1.4;
    }

    &.sakura-page-header.has-cover .sakura-post-header-meta {
      color: rgba(255, 255, 255, 0.92);
      text-shadow: 0 1px 8px rgba(0, 0, 0, 0.75);

      a:hover {
        color: #fff;
      }
    }
  }

  /* 文章版权：上游 .post-copyright-wrap 外边距（其余样式沿用 ValaxyCopyright 内置分支） */
  .post-copyright {
    margin: 16px 0;
  }

  /* ===== 文章 Markdown 排版：映射上游 assets/css/markdown.scss（保留现有代码块/复制按钮增强） ===== */
  .markdown-body {
    max-width: none;

    /* 动态正文位于 .prose 的首个 div（v-html 容器）内；只作用于正文，避免污染版权/打赏块 */
    .prose > div:first-child {
      max-width: none;
      font-family: var(--va-font-serif);

      p,
      li {
        text-align: justify;
        text-justify: inter-ideograph;
        text-align-last: left;
      }

      @supports (text-justify: inter-character) {
        p,
        li {
          text-justify: inter-character;
        }
      }

      blockquote p,
      td p,
      th p {
        text-align: left;
        text-align-last: left;
      }

      h1,
      h2,
      h3,
      h4,
      h5,
      h6 {
        position: relative;
        display: block;
        padding-left: 0.85em;
        color: var(--sakura-color-text-deep);
        font-weight: 700;
        line-height: 1.45;
        scroll-margin-top: calc(var(--sakura-navbar-layout-offset, 65px) + 16px);

        &::before {
          content: '';
          position: absolute;
          left: 0.2em;
          top: 0.5lh;
          width: 0.4em;
          height: 0.4em;
          background: var(--sakura-color-primary);
          transform: translateY(-50%) rotate(45deg);
        }

        &::after {
          content: none;
        }
      }

      h1 {
        margin: 1.6em 0 0.85em;
        padding-bottom: 0.55em;
        font-size: 2em;
        border-bottom: 2px solid color-mix(in srgb, var(--sakura-color-primary) 38%, transparent);
      }

      h2 {
        margin: 2.4em 0 1em;
        padding-bottom: 0.7em;
        font-size: 1.65em;
        border-bottom: 2px dashed color-mix(in srgb, var(--sakura-color-primary) 42%, var(--sakura-color-divider));
      }

      h3 {
        margin: 1.85em 0 0.8em;
        padding-right: 0.8em;
        padding-bottom: 0.5em;
        font-size: 1.35em;
        border-bottom: 1px dashed var(--sakura-color-divider);
        opacity: 1;
      }

      h4 {
        margin: 1.55em 0 0.65em;
        padding-bottom: 0.2em;
        font-size: 1.15em;
        font-weight: 600;
      }

      h5 {
        margin: 1.35em 0 0.55em;
        padding-bottom: 0.15em;
        font-size: 1.05em;
        font-weight: 600;
        color: var(--sakura-color-text);
      }

      h6 {
        margin: 1.2em 0 0.45em;
        padding-bottom: 0.1em;
        font-size: 0.95em;
        font-weight: 600;
        color: var(--sakura-color-text);
        text-transform: none;
        letter-spacing: 0.02em;
        opacity: 1;
      }

      p {
        color: var(--sakura-color-text);
        line-height: 1.875;
      }

      strong,
      b {
        color: var(--sakura-color-action);
        font-weight: 700;
      }

      em,
      i {
        color: var(--sakura-color-primary);
        font-style: italic;
      }

      strong em,
      em strong,
      strong i,
      i strong {
        color: var(--va-c-primary-dark);
      }

      del,
      s {
        color: color-mix(in srgb, var(--sakura-color-primary) 50%, var(--sakura-color-text));
        text-decoration-color: color-mix(in srgb, var(--sakura-color-primary) 65%, transparent);
      }

      mark {
        padding: 0 0.2em;
        color: var(--sakura-color-text-deep);
        background: color-mix(in srgb, var(--sakura-color-primary) 26%, transparent);
        border-radius: 3px;
      }

      u {
        text-decoration-color: var(--sakura-color-primary);
        text-underline-offset: 3px;
      }

      kbd {
        padding: 0.12em 0.45em;
        color: var(--sakura-color-action);
        background: color-mix(in srgb, var(--sakura-color-primary) 10%, #fff);
        border: 1px solid color-mix(in srgb, var(--sakura-color-primary) 32%, transparent);
        border-radius: 4px;
        box-shadow: 0 1px 0 color-mix(in srgb, var(--sakura-color-primary) 22%, transparent);
        font-family: var(--va-font-mono);
        font-size: 0.88em;
      }

      sub,
      sup {
        color: color-mix(in srgb, var(--sakura-color-primary) 72%, var(--sakura-color-text));
      }

      a {
        position: relative;
        color: var(--sakura-color-action);
        text-decoration: none;
        transition: color 0.2s ease-out, border 0.2s ease-out, opacity 0.2s ease-out;

        &:hover {
          color: var(--sakura-color-primary);
        }

        &::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 0;
          width: 100%;
          height: 2px;
          background-color: var(--sakura-color-primary);
          transform: scaleX(0);
          transform-origin: 100% 100%;
          transition: transform 0.25s ease-out;
        }

        &:hover::after {
          transform: scaleX(1);
          transform-origin: 0 100%;
        }
      }

      ul,
      ol {
        margin: 0.75em 0;
        margin-left: 0;
        padding: 8px 10px 8px 44px;
        color: var(--sakura-color-text);
        border: 1px dashed var(--sakura-color-divider);
        border-radius: 10px;
      }

      ul {
        list-style: disc outside;
      }

      ul li > p {
        margin-top: 0.35em;
        margin-bottom: 0;
      }

      ol {
        list-style: decimal;
      }

      ol > li::before {
        display: none;
      }

      ol li,
      ul li {
        margin-top: 0;
        margin-bottom: 0;
        padding: 3px 0;
      }

      ul ul,
      ul ol,
      ol ul,
      ol ol {
        margin-top: 0.35em;
        margin-bottom: 0.35em;
      }

      > ul > li > :first-child,
      > ol > li > :first-child {
        margin-top: 0;
      }

      > ul > li > :last-child,
      > ol > li > :last-child {
        margin-bottom: 0;
      }

      li > ul,
      li > ol {
        margin-top: 0.35em;
        margin-bottom: 0.15em;
      }

      hr {
        display: block;
        height: auto;
        margin: 40px 0;
        padding: 0;
        overflow: visible;
        text-align: center;
        background: none;
        border: none;

        &::before {
          content: '........................';
          display: inline-block;
          max-width: 100%;
          overflow: hidden;
          color: var(--sakura-color-primary);
          font-size: 28px;
          line-height: 1;
          letter-spacing: 0.45em;
          white-space: nowrap;
          vertical-align: middle;
        }
      }

      :not(pre) > code {
        padding: 0;
        color: var(--sakura-color-action);
        background: none;
        border: none;
        border-radius: 0;
        word-break: break-word;
        text-shadow: none;
        font-family: var(--va-font-mono);
        font-weight: 500;

        &::before,
        &::after {
          content: none;
        }
      }

      a > code {
        color: inherit;
        background: none;
        border: none;
      }

      img,
      video {
        box-sizing: border-box;
        cursor: zoom-in;
        background: var(--sakura-color-background);
        border: 1px solid #dcdcdc;
        border-radius: 8px;
      }

      video {
        display: block;
        width: 100%;
        max-width: 100%;
        height: auto;
        cursor: default;
        background: #000;
      }

      > pre {
        margin: 16px 0;
        padding: 20px 24px;
        overflow-x: auto;
        color: var(--va-code-block-color);
        background-color: var(--va-code-block-bg);
        border-radius: 6px;
        font-size: var(--va-code-font-size);
        line-height: var(--va-code-line-height);

        code {
          padding: 0;
          color: inherit;
          background: transparent;
          font-family: var(--va-font-mono);
          font-size: inherit;
          font-weight: 400;
          line-height: inherit;

          &::before,
          &::after {
            content: none;
          }
        }
      }

      blockquote {
        margin: 1em 0;
        padding: 0.5em 1em;
        background: color-mix(in srgb, var(--va-c-primary) 6%, var(--sakura-color-background));
        border-left: 4px solid var(--sakura-color-primary);
        font-style: normal;
        quotes: none;

        p:first-of-type::before,
        p:last-of-type::after {
          content: none;
        }
      }

      table {
        width: max-content;
        min-width: 100%;
        max-width: none;
        margin: 1.1em 0;
        overflow: visible;
        background: #fff;
        border: 1px solid var(--sakura-color-divider);
        border-collapse: collapse;
        border-spacing: 0;
        border-radius: 8px;
        table-layout: auto;
        font-size: 0.92em;
        line-height: 1.55;
      }

      .table-container {
        display: block;
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        margin: 1.1em 0;
        overflow-x: auto;
        background: #fff;
        border: 1px solid var(--sakura-color-divider);
        border-radius: 8px;
        scrollbar-width: thin;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-x: contain;

        table {
          margin: 0;
          background: transparent;
          border: none;
          border-radius: 0;
        }
      }

      thead {
        background: #f6f8fa;
      }

      th {
        padding: 0.65em 0.9em;
        color: var(--sakura-color-text-deep);
        font-weight: 600;
        vertical-align: top;
        white-space: normal;
        word-break: break-word;
        overflow-wrap: anywhere;
        border-bottom: 2px solid var(--sakura-color-divider);
      }

      td {
        padding: 0.55em 0.9em;
        vertical-align: top;
        white-space: normal;
        word-break: break-word;
        overflow-wrap: anywhere;
        border-bottom: 1px solid color-mix(in srgb, var(--sakura-color-divider) 85%, transparent);
      }

      tbody tr:last-child td {
        border-bottom: none;
      }

      tbody tr:nth-child(even) {
        background: rgba(0, 0, 0, 0.02);
      }

      tbody tr:hover {
        background: rgba(0, 0, 0, 0.04);
      }

      th[align='left'],
      td[align='left'] {
        text-align: left;
      }

      th[align='center'],
      td[align='center'] {
        text-align: center;
      }

      th[align='right'],
      td[align='right'] {
        text-align: right;
      }

      thead th:first-child,
      tbody td:first-child {
        padding-left: 0.9em;
      }

      thead th:last-child,
      tbody td:last-child {
        padding-right: 0.9em;
      }

      th :not(pre) > code,
      td :not(pre) > code {
        display: inline;
        padding: 0;
        color: var(--sakura-color-text-deep);
        white-space: normal;
        word-break: break-all;
        overflow-wrap: anywhere;
        background: none;
        border: none;
        border-radius: 0;
        font-family: var(--va-font-mono);
        font-size: 0.92em;
        font-weight: 500;
      }

      table code {
        font-size: 0.92em;
        white-space: normal;
        word-break: break-all;
        overflow-wrap: anywhere;
      }
    }
  }
}

/* Markdown 深色模式：上游 html.dark 分支（仅覆盖文章排版与表格/图片） */
html.dark .sakura-post .markdown-body .prose > div:first-child {
  img,
  video {
    border-color: rgba(255, 255, 255, 0.22);
  }

  .table-container {
    background: #1a1a1a;
    border-color: rgba(255, 255, 255, 0.12);

    table {
      background: transparent;
      border: none;
    }
  }

  table {
    background: #1a1a1a;
    border-color: rgba(255, 255, 255, 0.12);
  }

  thead {
    background: rgba(255, 255, 255, 0.06);
  }

  th {
    border-bottom-color: rgba(255, 255, 255, 0.14);
  }

  tbody tr:nth-child(even) {
    background: rgba(255, 255, 255, 0.04);
  }

  tbody tr:hover {
    background: rgba(255, 255, 255, 0.08);
  }

  kbd {
    background: color-mix(in srgb, var(--sakura-color-primary) 14%, #2a2a2a);
    border-color: color-mix(in srgb, var(--sakura-color-primary) 38%, transparent);
  }

  :not(pre) > code {
    background: none;
    border: none;
  }
}

@media screen and (max-width: 640px) {
  .sakura-post .markdown-body .prose > div:first-child {
    h1 { font-size: 1.75em; }
    h2 { font-size: 1.45em; }
    h3 { font-size: 1.2em; }
    h4 { font-size: 1.08em; }
    h5 { font-size: 1em; }
    h6 { font-size: 0.9em; }

    hr {
      margin: 32px 0;

      &::before {
        font-size: 22px;
        letter-spacing: 0.32em;
      }
    }

    > pre {
      margin-inline: var(--va-code-mobile-margin-x, -1rem);
      border-radius: 6px;
    }

    .table-container {
      font-size: 0.86em;

      th,
      td {
        padding: 0.45em 0.65em;
      }
    }

    table {
      font-size: 0.86em;

      th,
      td {
        padding: 0.45em 0.65em;
      }
    }
  }
}
</style>
