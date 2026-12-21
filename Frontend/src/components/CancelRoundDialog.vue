<template>
  <q-dialog
    ref="dialogRef"
    persistent
    transition-show="fade"
    transition-hide="fade"
    @hide="onDialogHide"
  >
    <q-card flat class="cancel-round-dialog">
      <div class="cancel-round-dialog__header">
        <div class="row items-center no-wrap q-gutter-sm">
          <div class="cancel-round-dialog__icon">
            <q-icon name="event_busy" size="22px" />
          </div>
          <div>
            <div class="cancel-round-dialog__title">
              {{ t('adminJobs.cancelRound.dialogTitle', { number: roundNumber }) }}
            </div>
            <div class="cancel-round-dialog__subtitle">
              {{ t('adminJobs.cancelRound.dialogSubtitle') }}
            </div>
          </div>
        </div>
      </div>

      <div class="cancel-round-dialog__body q-gutter-y-md">
        <!-- Scheduled date pill -->
        <div v-if="scheduledDateText" class="cancel-round-dialog__date-box">
          <q-icon name="calendar_today" size="16px" color="grey-7" class="q-mr-xs" />
          <span>{{ t('adminJobs.cancelRound.scheduledDateNotice', { date: scheduledDateText }) }}</span>
        </div>

        <!-- Permanent cancel warning -->
        <q-banner dense rounded class="bg-red-1 text-red-10 cancel-round-dialog__banner">
          <template #avatar>
            <q-icon name="info" color="negative" size="20px" />
          </template>
          <div class="text-weight-bold" style="font-size: 13px;">
            {{ t('adminJobs.cancelRound.permanentWarningTitle') }}
          </div>
          <div style="font-size: 12px; line-height: 1.45; margin-top: 2px;">
            {{ t('adminJobs.cancelRound.permanentWarningBody') }}
          </div>
        </q-banner>

        <!-- Already submitted warning -->
        <q-banner
          v-if="isSubmitted"
          dense
          rounded
          class="bg-amber-1 text-amber-10 cancel-round-dialog__banner"
        >
          <template #avatar>
            <q-icon name="warning" color="amber-9" size="20px" />
          </template>
          <div style="font-size: 12px; line-height: 1.45;">
            {{ t('adminJobs.cancelRound.submittedWarning') }}
          </div>
        </q-banner>

        <!-- Existing inspection data / defects warning -->
        <q-banner
          v-if="hasInspectionData"
          dense
          rounded
          class="bg-orange-1 text-deep-orange-10 cancel-round-dialog__banner"
        >
          <template #avatar>
            <q-icon name="fact_check" color="deep-orange-8" size="20px" />
          </template>
          <div style="font-size: 12px; line-height: 1.45;">
            {{ t('adminJobs.cancelRound.inspectionDataWarning', { count: defectCount }) }}
          </div>
        </q-banner>

        <!-- Quick preset chips -->
        <div>
          <div class="text-caption text-grey-7 q-mb-xs">
            {{ t('adminJobs.cancelRound.quickPresetsLabel') }}
          </div>
          <div class="row q-gutter-xs">
            <q-chip
              v-for="preset in presets"
              :key="preset"
              clickable
              outline
              dense
              color="grey-8"
              size="sm"
              class="cancel-round-dialog__preset"
              @click="applyPreset(preset)"
            >
              {{ preset }}
            </q-chip>
          </div>
        </div>

        <!-- Mandatory reason input -->
        <div>
          <div class="text-weight-medium text-grey-9 q-mb-xs" style="font-size: 13px;">
            {{ t('adminJobs.cancelRound.reasonLabel') }} <span class="text-negative">*</span>
          </div>
          <q-input
            v-model="reason"
            type="textarea"
            outlined
            autogrow
            :rows="3"
            :maxlength="500"
            counter
            :placeholder="t('adminJobs.cancelRound.reasonPlaceholder')"
            :error="reasonTouched && !isReasonValid"
            :error-message="reasonErrorMessage"
            @blur="reasonTouched = true"
          />
        </div>
      </div>

      <div class="cancel-round-dialog__actions">
        <q-btn
          :label="t('adminJobs.cancelRound.cancelButton')"
          flat
          no-caps
          class="cancel-round-dialog__btn cancel-round-dialog__btn--cancel"
          @click="onDialogCancel"
        />
        <q-btn
          :label="t('adminJobs.cancelRound.confirmButton')"
          unelevated
          no-caps
          color="negative"
          text-color="white"
          :disable="!isReasonValid"
          class="cancel-round-dialog__btn cancel-round-dialog__btn--confirm"
          @click="submit"
        />
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';

export interface CancelRoundDialogResult {
  reason: string;
}

const props = withDefaults(
  defineProps<{
    roundNumber: number;
    scheduledDateText?: string;
    isSubmitted?: boolean;
    hasInspectionData?: boolean;
    defectCount?: number;
  }>(),
  {
    scheduledDateText: '',
    isSubmitted: false,
    hasInspectionData: false,
    defectCount: 0,
  },
);

defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const reason = ref('');
const reasonTouched = ref(false);

const presets = computed(() => [
  t('adminJobs.cancelRound.presetWrongDate'),
  t('adminJobs.cancelRound.presetCustomerReschedule'),
  t('adminJobs.cancelRound.presetDuplicateRound'),
]);

const trimmedLength = computed(() => reason.value.trim().length);
const isReasonValid = computed(() => trimmedLength.value >= 10 && trimmedLength.value <= 500);

const reasonErrorMessage = computed(() => {
  if (trimmedLength.value < 10) return t('adminJobs.cancelRound.reasonMinError');
  if (trimmedLength.value > 500) return t('adminJobs.cancelRound.reasonMaxError');
  return '';
});

function applyPreset(preset: string) {
  reason.value = preset;
  reasonTouched.value = true;
}

function submit() {
  reasonTouched.value = true;
  if (!isReasonValid.value) return;
  const payload: CancelRoundDialogResult = {
    reason: reason.value.trim(),
  };
  onDialogOK(payload);
}

const roundNumber = computed(() => props.roundNumber);
const scheduledDateText = computed(() => props.scheduledDateText);
const isSubmitted = computed(() => props.isSubmitted);
const hasInspectionData = computed(() => props.hasInspectionData);
const defectCount = computed(() => props.defectCount);
</script>

<style scoped lang="scss">
.cancel-round-dialog {
  width: 100%;
  max-width: 480px;
  border-radius: 20px;
  border: 1px solid #e5e7eb;
  background: #ffffff;
  overflow: hidden;
}

.cancel-round-dialog__header {
  padding: 20px 22px 12px;
  border-bottom: 1px solid #f3f4f6;
}

.cancel-round-dialog__icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: #fee2e2;
  color: #dc2626;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.cancel-round-dialog__title {
  font-size: 16px;
  font-weight: 700;
  color: #111827;
}

.cancel-round-dialog__subtitle {
  font-size: 12px;
  color: #6b7280;
  margin-top: 2px;
}

.cancel-round-dialog__body {
  padding: 16px 22px 12px;
  max-height: 70vh;
  overflow-y: auto;
}

.cancel-round-dialog__date-box {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  border-radius: 10px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  font-size: 12px;
  font-weight: 500;
  color: #374151;
}

.cancel-round-dialog__banner {
  border-radius: 10px;
}

.cancel-round-dialog__preset {
  font-size: 11px;
}

.cancel-round-dialog__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 12px 22px 20px;
}

.cancel-round-dialog__btn {
  height: 44px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
}

.cancel-round-dialog__btn--cancel {
  color: #374151;
  background: #ffffff;
  border: 1px solid #e5e7eb;
}
</style>
