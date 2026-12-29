<template>
  <nav class="step-nav" :aria-label="t('construction.report.stepsNav')">
    <div class="row items-center justify-between q-mb-xs">
      <h1 id="cr-step-title" tabindex="-1" class="text-subtitle1 text-weight-bold text-dark step-nav__title">{{ steps[current]?.label }}</h1>
      <div class="text-caption text-grey-8">{{ t('construction.report.stepOf', { current: current + 1, total: steps.length }) }}</div>
    </div>
    <q-linear-progress
      :value="(current + 1) / steps.length"
      color="primary"
      track-color="grey-3"
      rounded
      size="6px"
      class="q-mb-sm"
      aria-hidden="true"
    />
    <ol ref="listEl" class="step-nav__list">
      <li v-for="(s, i) in steps" :key="s.key">
        <button
          type="button"
          class="step-nav__chip"
          :class="{
            'step-nav__chip--active': i === current,
            'step-nav__chip--error': s.state === 'error',
            'step-nav__chip--done': s.state === 'done',
          }"
          :aria-current="i === current ? 'step' : undefined"
          @click="emit('go', i)"
        >
          <q-icon v-if="s.state === 'done'" name="check_circle" size="18px" />
          <q-icon v-else-if="s.state === 'error'" name="error" size="18px" />
          <span v-else class="step-nav__num" aria-hidden="true">{{ i + 1 }}</span>
          <span>{{ s.label }}</span>
          <span v-if="s.state !== 'todo'" class="sr-only">
            ({{ s.state === 'done' ? t('construction.report.stepDone') : t('construction.report.stepNeedsFix') }})
          </span>
        </button>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

export interface StepNavItem {
  key: string;
  label: string;
  state: 'done' | 'error' | 'todo';
}

const props = defineProps<{ steps: StepNavItem[]; current: number }>();
const emit = defineEmits<{ go: [index: number] }>();
const { t } = useI18n();

const listEl = ref<HTMLOListElement | null>(null);

// เลื่อนแถบขั้นตอนให้เห็นขั้นปัจจุบันเสมอ (จอ 375px แสดงได้ไม่ครบทุกขั้น)
watch(
  () => props.current,
  async (i) => {
    await nextTick();
    const list = listEl.value;
    const chip = list?.children[i] as HTMLElement | undefined;
    if (!list || !chip) return;
    // เลื่อนเฉพาะแถบ chip — scrollIntoView จะเลื่อนทั้งหน้าไปด้านข้างด้วย
    list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  },
);
</script>

<style scoped lang="scss" src="./ReportStepNav.scss" />
