<template>
  <!-- เพิ่มแปลนส่วนต่อเติม: เลือกชั้น + ชื่อ (preset หรือพิมพ์เอง) แล้ว parent เปิดเลือกไฟล์ต่อทันที -->
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)" @before-show="reset">
    <q-card class="extension-dialog q-pa-md">
      <div class="text-subtitle1 text-weight-bold q-mb-md">{{ t('components.planPosition.extensionDialogTitle') }}</div>

      <q-select
        v-model="floorId"
        :options="floors"
        :label="t('components.planPosition.extensionFloorLabel')"
        emit-value
        map-options
        dense
        filled
        dropdown-icon="expand_more"
        class="q-mb-md"
      />

      <div class="text-caption text-grey-8 q-mb-xs">{{ t('components.planPosition.extensionNameLabel') }}</div>
      <div class="row q-gutter-xs q-mb-sm">
        <q-chip
          v-for="preset in presets"
          :key="preset"
          clickable
          :selected="isPresetActive(preset)"
          :color="isPresetActive(preset) ? 'primary' : undefined"
          :text-color="isPresetActive(preset) ? 'white' : undefined"
          @click="pickPreset(preset)"
        >
          {{ preset }}
        </q-chip>
      </div>

      <q-input
        v-model="customName"
        :label="t('components.planPosition.extensionCustomNameLabel')"
        :placeholder="t('components.planPosition.extensionCustomNamePlaceholder')"
        maxlength="100"
        dense
        filled
        clearable
        hide-bottom-space
        @update:model-value="onCustomInput"
      />
      <div v-if="isTaken" class="text-caption text-negative q-mt-xs" role="alert">
        {{ t('components.planPosition.extensionNameTaken') }}
      </div>

      <div class="row justify-end q-gutter-sm q-mt-md">
        <q-btn flat no-caps :label="t('components.planPosition.extensionCancel')" @click="emit('update:modelValue', false)" />
        <q-btn
          unelevated
          no-caps
          color="primary"
          icon="upload_file"
          :label="t('components.planPosition.extensionPickFile')"
          :disable="!canConfirm"
          @click="onConfirm"
        />
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SelectOption } from 'src/stores/useInspection';
import {
  EXTENSION_PRESETS_FLOORS,
  EXTENSION_PRESETS_UNIT,
  isExtensionLabelTaken,
  type PlanLayout,
} from 'src/utils/planNames';

const props = defineProps<{
  modelValue: boolean;
  floors: SelectOption[];
  layout: PlanLayout;
  // ส่วนต่อเติมที่มีอยู่แล้ว (รวมที่รอในคิว) ใช้กันชื่อซ้ำในชั้นเดียวกันก่อนส่งไป backend
  taken: Array<{ floorId: number; sectionLabel: string }>;
  // ชั้นเริ่มต้น (ชั้นล่างสุดที่มีแปลนหลัก) ถ้าไม่ส่งมาใช้ชั้นแรกในรายการ
  defaultFloorId?: number | null;
}>();

// parent ต้องเปิด input file ต่อทันทีใน handler ของ confirm (ยังอยู่ใน user gesture เดียวกัน)
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'confirm', value: { floorId: number; sectionLabel: string }): void;
}>();

const { t } = useI18n();

const presets = computed(() => (props.layout === 'UNIT' ? EXTENSION_PRESETS_UNIT : EXTENSION_PRESETS_FLOORS));

const floorId = ref<number | null>(null);
const selectedPreset = ref<string | null>(null);
// clearable ทำให้ค่าเป็น null ได้
const customName = ref<string | null>('');
const customTrimmed = computed(() => (customName.value ?? '').trim());
const isPresetActive = (preset: string) => selectedPreset.value === preset && !customTrimmed.value;

const reset = () => {
  const preferred = props.floors.find((f) => f.value === props.defaultFloorId);
  floorId.value = preferred?.value ?? props.floors[0]?.value ?? null;
  selectedPreset.value = null;
  customName.value = '';
};

const pickPreset = (preset: string) => {
  selectedPreset.value = preset;
  customName.value = '';
};

// พิมพ์ชื่อเองแล้ว chip ที่เลือกไว้ไม่มีผล
const onCustomInput = (value: string | number | null) => {
  if (String(value ?? '').trim()) selectedPreset.value = null;
};

const sectionLabel = computed(() => customTrimmed.value || selectedPreset.value || '');
const isTaken = computed(() => isExtensionLabelTaken(props.taken, floorId.value, sectionLabel.value));
const canConfirm = computed(() => floorId.value != null && !!sectionLabel.value && !isTaken.value);

const onConfirm = () => {
  if (!canConfirm.value || floorId.value == null) return;
  emit('confirm', { floorId: floorId.value, sectionLabel: sectionLabel.value });
  emit('update:modelValue', false);
};
</script>

<style scoped>
.extension-dialog {
  width: 420px;
  max-width: 92vw;
  border-radius: 16px;
}
</style>
