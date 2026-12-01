<template>
  <!-- ช่อง "+ เพิ่มส่วนต่อเติม" ถัดจากช่องเพิ่มแปลนหลัก: แตะแล้วเปิด HousePlanExtensionDialog -->
  <div class="col-6 col-sm-4">
    <q-card
      flat
      bordered
      class="add-extension-tile flex flex-center cursor-pointer"
      role="button"
      tabindex="0"
      :aria-label="t('components.planPosition.addExtension')"
      @click="emit('add')"
      @keydown.enter.prevent="emit('add')"
      @keydown.space.prevent="emit('add')"
    >
      <div class="column items-center text-center q-px-sm">
        <q-icon name="add" size="36px" color="primary" />
        <div class="text-caption text-weight-medium q-mt-xs text-primary">
          {{ t('components.planPosition.addExtension') }}
        </div>
      </div>
    </q-card>
    <div v-if="error" class="text-caption text-negative q-mt-xs" role="alert">{{ error }}</div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

defineProps<{ error?: string | null }>();
const emit = defineEmits<{ (e: 'add'): void }>();
const { t } = useI18n();
</script>

<style scoped>
/* หน้าตาเดียวกับ HousePlanAddTile */
.add-extension-tile {
  background-color: #fcfdfe;
  border: 2px dashed #cbd5e1;
  border-radius: 16px;
  width: 100%;
  min-height: 160px;
  transition: all 0.2s ease;
}
.add-extension-tile:hover,
.add-extension-tile:focus-visible {
  border-color: var(--q-primary);
  background-color: #f0f7ff;
}
</style>
