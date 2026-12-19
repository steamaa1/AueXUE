<script setup lang="ts">
import { useWindowScroll } from '@vueuse/core'
import { computed, ref, useAttrs } from 'vue'
import type { NavItem, NavbarOptions } from '../node_modules/valaxy-theme-sakura/types/index'
import { useLayout, useThemeConfig } from '../node_modules/valaxy-theme-sakura/composables'
import { useSakuraAppStore } from '../node_modules/valaxy-theme-sakura/stores'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  navbar?: NavItem[]
  options?: NavbarOptions
}>()

const attrs = useAttrs()
const sakuraAppStore = useSakuraAppStore()
const themeConfig = useThemeConfig()
const { isIncludes } = useLayout()
const { y } = useWindowScroll()

const noAnimation = ref(true)
const hoverNavbar = ref(false)

const navbar = computed(() => props.navbar || themeConfig.value.navbar)
const navbarOptions = computed(() => props.options || themeConfig.value.navbarOptions)

// 改为派生 computed：后台「站点设置」在运行时覆盖 themeConfig 后，
// 顶栏文字需要跟着更新。原先在 setup 顶层解构 navbarOptions.value，
// 等于把 title/subTitle 取成一次性快照，ref 变化后不再更新。
const autoHide = computed(() => navbarOptions.value.autoHide)
const favicon = computed(() => navbarOptions.value.favicon)
const animIn = computed(() => navbarOptions.value.animIn)
const animOut = computed(() => navbarOptions.value.animOut)
const showMarker = computed(() => navbarOptions.value.showMarker)
const title = computed(() => navbarOptions.value.title)
const subTitle = computed(() => navbarOptions.value.subTitle)
const enableHover = computed(() => navbarOptions.value.enableHover)
const offset = computed(() => navbarOptions.value.offset ?? 0)

const isScrolled = computed(() => y.value > offset.value)

const isHeaderHighlighted = computed(() => {
  const autoHide = isIncludes(navbarOptions.value.autoHide)
  if (!autoHide)
    return true

  const invert = isIncludes(navbarOptions.value.invert)

  if (enableHover.value)
    return hoverNavbar.value || (invert ? isScrolled.value : !isScrolled.value)
  return invert ? isScrolled.value : !isScrolled.value
})

const shouldAutoHideTools = computed(() => isIncludes(navbarOptions.value.autoHide))

const isSearchOpen = computed(() => sakuraAppStore.search.isOpen)

const toolsAnimClass = computed(() => {
  if (!shouldAutoHideTools.value)
    return null
  return isHeaderHighlighted.value ? animIn.value : animOut.value
})

const headerClass = computed(() => [
  'sakura-navbar',
  attrs.class,
].filter(Boolean))
</script>

<template>
  <header
    v-if="!isSearchOpen"
    flex="~"
    w="full"
    fixed
    top-0
    z-100
    :class="headerClass"
    @mouseover="hoverNavbar = true"
    @mouseleave="hoverNavbar = false"
  >
    <div
      class="sakura-safe-padding navbar-content"
      flex="~ items-center justify-between"
      w="full"
      :class="{ 'active-header': isHeaderHighlighted, 'has-scrolled': isScrolled, 'no-animation': noAnimation }"
    >
      <slot name="brand">
        <div flex="~ items-center">
          <template v-if="themeConfig.sidebarOptions?.position === 'left'">
            <div class="flex-center" :class="!themeConfig.sidebarOptions.enableOnDesktop && 'md:hidden'">
              <template v-if="themeConfig.navbarOptions.hamburgerStyle === 'old'">
                <SakuraHamburgerOld class="mr-4" :active="sakuraAppStore.sidebar.isOpen" @click="sakuraAppStore.sidebar.toggle" />
              </template>
              <template v-if="themeConfig.navbarOptions.hamburgerStyle === 'uneven'">
                <SakuraHamburgerUneven class="mr-4" :active="sakuraAppStore.sidebar.isOpen" @click="sakuraAppStore.sidebar.toggle" />
              </template>
            </div>
          </template>

          <SakuraNavbarBrand :favicon :title :sub-title />
        </div>
      </slot>

      <slot name="link">
        <SakuraNavbarLink :class="autoHide && (isHeaderHighlighted ? animIn : animOut)" :navbar :show-marker />
      </slot>

      <slot name="tool">
        <div
          h-full
          print:op0
          flex="~ center"
          class="sakura-navbar-tools"
          :class="[
            toolsAnimClass,
            shouldAutoHideTools && !isHeaderHighlighted && 'sakura-navbar-tools--hidden',
          ]"
        >
          <SakuraToggleDark />
          <SakuraSearchBtn
            :open="sakuraAppStore.search.isOpen"
            @open="sakuraAppStore.search.open"
            @close="sakuraAppStore.search.close"
          />
          <div v-if="themeConfig.sidebarOptions?.position === 'right'" i-ri-menu-4-fill @click="sakuraAppStore.sidebar.toggle" />
          <slot name="tool-ext" />
        </div>
      </slot>
    </div>
  </header>
</template>

<style lang="scss">
.sakura-navbar {
  --navbar-collapse-duration-show: 0.34s;
  --navbar-collapse-duration-hide: 0.26s;
  --navbar-collapse-ease-show: cubic-bezier(0.16, 1, 0.3, 1);
  --navbar-collapse-ease-hide: cubic-bezier(0.55, 0, 1, 0.45);

  position: fixed;
  inset: 0 0 auto;
  z-index: 100;
  width: 100%;
  pointer-events: none;

  .navbar-content {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    height: var(--sakura-navbar-height);
    min-height: var(--sakura-navbar-height);
    overflow: visible;
    position: relative;
    z-index: 1;
    pointer-events: auto;
    transition: background 0.22s ease-in, box-shadow 0.22s ease-in, backdrop-filter 0.22s ease-in;

    &.active-header {
      background: var(--sakura-navbar-bg);
      backdrop-filter: blur(12px);

      &.has-scrolled {
        box-shadow: 0 1px 40px -8px oklch(0% 0 0 / 50%);
      }
    }
  }

  &-tools {
    gap: 8px;
    justify-self: end;
    transform: none;

    & > *:not(:last-child) {
      margin-right: 0;
    }
  }

  .sakura-nav-link-icon {
    width: 1em;
    height: 1em;
    margin-right: 0.2rem;
  }

  .sakura-navbar-tools {
    color: var(--sakura-navbar-item-color);

    .sakura-icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: 2rem;
      height: 2rem;
      color: inherit;
      border-radius: 999px;
      transition: color 0.2s ease, background-color 0.2s ease;

      &:hover {
        color: var(--sakura-color-primary);
        background: color-mix(in srgb, var(--sakura-color-primary) 12%, transparent);
      }
    }

    &--hidden {
      pointer-events: none;
    }
  }

  .sakura-navbar-brand {
    display: flex;
    align-items: center;
    color: var(--sakura-navbar-title-color);
    white-space: nowrap;
  }

  .sakura-navbar-brand .navbar-title {
    font-size: clamp(1.125rem, 2vw, 1.5rem);
    font-weight: 700;
    line-height: 1.2;
  }

  .sakura-navbar-brand .logo-link {
    color: inherit;
    text-decoration: none;
    transition: color 0.2s ease;
  }

  .sakura-navbar-brand .logo-link:hover {
    color: var(--sakura-color-primary);
  }

  .sakura-navbar-link {
    min-width: 0;
  }

  .sakura-navbar-link-item {
    position: relative;
    margin-inline: 0.6rem;
    font-size: 0.9375rem;
  }

  .sakura-navbar-link-item > .sakura-nav-link {
    position: relative;
    color: var(--sakura-navbar-item-color);
  }

  .sakura-navbar-link-item > .sakura-nav-link::after {
    position: absolute;
    right: 0;
    bottom: -0.35rem;
    left: 0;
    width: 0;
    height: 2px;
    background: var(--sakura-color-primary);
    content: '';
    transition: width 0.3s ease;
  }

  .sakura-navbar-link-item > .sakura-nav-link:hover::after,
  .sakura-navbar-link-item > .sakura-nav-link.router-link-active::after {
    width: 100%;
  }
}

.has-home-layout .sakura-navbar .navbar-content.active-header {
  box-shadow: 0 1px 40px -8px oklch(0% 0 0 / 50%);
}

@media (max-width: 767px) {
  .sakura-navbar .navbar-content {
    padding-inline: max(12px, env(safe-area-inset-left, 0px)) max(12px, env(safe-area-inset-right, 0px));
  }

  .sakura-navbar .sakura-navbar-link-item {
    margin-inline: 0.35rem;
  }
}
</style>
