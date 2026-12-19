<script lang="ts" setup>
import { useI18n } from 'vue-i18n'

const props = withDefaults(defineProps<{
  open?: boolean
}>(), {
  open: false,
})

const emit = defineEmits(['close', 'open'])

const { t } = useI18n()

function onClick() {
  if (props.open)
    emit('close')
  else
    emit('open')
}
</script>

<template>
  <button class="sakura-icon-btn sakura-search-btn" type="button" :title="t('menu.search')" @click="onClick">
    <div v-if="!open" class="i-mdi-search" />
    <div v-else class="i-mdi-close sakura-search-btn__close" />
  </button>
</template>

<style lang="scss" scoped>
.sakura-search-btn {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: color 0.2s ease, background-color 0.2s ease, transform 0.2s ease;

  &:hover {
    color: var(--sakura-color-primary);
    background: color-mix(in srgb, var(--sakura-color-primary) 12%, transparent);
  }

  &:active {
    transform: scale(0.94);
  }

  > div {
    width: 1.35em;
    height: 1.35em;
  }

  &__close {
    width: 1.4em;
    height: 1.4em;
  }
}
</style>
