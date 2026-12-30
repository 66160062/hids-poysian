<template>
  <div class="icon-bounce-spinner" :style="{ width: sizeStyle, height: sizeStyle }">
    <div class="icon-bounce-spinner__glow" />
    <q-icon :name="icon" :color="color" :size="sizeStyle" class="icon-bounce-spinner__icon" />
    <div class="icon-bounce-spinner__shadow" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    icon?: string;
    color?: string;
    size?: string | number;
  }>(),
  {
    icon: 'home',
    color: 'primary',
    size: '2em',
  },
);

const sizeStyle = computed(() => (typeof props.size === 'number' ? `${props.size}px` : props.size));
</script>

<style scoped lang="scss" src="./IconBounceSpinner.scss" />
