<template>
  <q-dialog
    ref="dialogRef"
    persistent
    transition-show="fade"
    transition-hide="fade"
    @hide="onDialogHide"
  >
    <q-card flat class="unapprove-dialog">
      <div class="unapprove-dialog__header">
        <div class="row items-center no-wrap q-gutter-sm">
          <div class="unapprove-dialog__icon">
            <q-icon name="undo" size="22px" />
          </div>
          <div>
            <div class="unapprove-dialog__title">
              {{ t('adminJobs.unapprove.dialogTitle', { number: roundNumber }) }}
            </div>
            <div class="unapprove-dialog__subtitle">
              {{ t('adminJobs.unapprove.dialogSubtitle') }}
            </div>
          </div>
        </div>
      </div>

      <div class="unapprove-dialog__body q-gutter-y-md">
        <!-- Email already sent warning -->
        <q-banner dense rounded class="bg-amber-1 text-amber-10 unapprove-dialog__banner">
          <template #avatar>
            <q-icon name="mark_email_read" color="amber-9" size="20px" />
          </template>
          <div class="text-weight-bold" style="font-size: 13px;">
            {{ t('adminJobs.unapprove.emailWarningTitle') }}
          </div>
          <div style="font-size: 12px; line-height: 1.45; margin-top: 2px;">
            {{ t('adminJobs.unapprove.emailWarningBody') }}
          </div>
        </q-banner>

        <!-- Job reopen notice -->
        <q-banner
          v-if="willReopenJob"
          dense
          rounded
          class="bg-blue-1 text-blue-10 unapprove-dialog__banner"
        >
          <template #avatar>
            <q-icon name="info" color="blue-8" size="20px" />
          </template>
          <div style="font-size: 12px; line-height: 1.45;">
            {{ t('adminJobs.unapprove.reopenJobNotice') }}
          </div>
        </q-banner>

        <!-- Contractor repairs after approval warning -->
        <q-banner
          v-if="contractorRepairedAfterApprovalCount > 0"
          dense
          rounded
          class="bg-orange-1 text-deep-orange-10 unapprove-dialog__banner"
        >
          <template #avatar>
            <q-icon name="warning" color="deep-orange-8" size="20px" />
          </template>
          <div style="font-size: 12px; line-height: 1.45;">
            {{
              t('adminJobs.unapprove.contractorRepairWarning', {
                count: contractorRepairedAfterApprovalCount,
              })
            }}
          </div>
        </q-banner>

        <!-- Quick preset chips -->
        <div>
          <div class="text-caption text-grey-7 q-mb-xs">
            {{ t('adminJobs.unapprove.quickPresetsLabel') }}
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
              class="unapprove-dialog__preset"
              @click="applyPreset(preset)"
            >
              {{ preset }}
            </q-chip>
          </div>
        </div>

        <!-- Mandatory reason input -->
        <div>
          <div class="text-weight-medium text-grey-9 q-mb-xs" style="font-size: 13px;">
            {{ t('adminJobs.unapprove.reasonLabel') }} <span class="text-negative">*</span>
          </div>
          <q-input
            v-model="reason"
            type="textarea"
            outlined
            autogrow
            :rows="3"
            :maxlength="500"
            counter
            :placeholder="t('adminJobs.unapprove.reasonPlaceholder')"
            :error="reasonTouched && !isReasonValid"
            :error-message="reasonErrorMessage"
            @blur="reasonTouched = true"
          />
        </div>

        <!-- Optional send back to inspector -->
        <div class="unapprove-dialog__option">
          <q-checkbox
            v-model="sendBackToInspector"
            dense
            color="warning"
            :label="t('adminJobs.unapprove.sendBackToInspectorLabel')"
          />
          <div class="text-caption text-grey-7 q-pl-lg q-mt-xs" style="line-height: 1.4;">
            {{ t('adminJobs.unapprove.sendBackToInspectorHint') }}
          </div>
        </div>
      </div>

      <div class="unapprove-dialog__actions">
        <q-btn
          :label="t('adminJobs.unapprove.cancelButton')"
          flat
          no-caps
          class="unapprove-dialog__btn unapprove-dialog__btn--cancel"
          @click="onDialogCancel"
        />
        <q-btn
          :label="t('adminJobs.unapprove.confirmButton')"
          unelevated
          no-caps
          color="warning"
          text-color="white"
          :disable="!isReasonValid"
          class="unapprove-dialog__btn unapprove-dialog__btn--confirm"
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

export interface UnapproveDialogResult {
  reason: string;
  sendBackToInspector: boolean;
}

const props = withDefaults(
  defineProps<{
    roundNumber: number;
    willReopenJob?: boolean;
    contractorRepairedAfterApprovalCount?: number;
  }>(),
  {
    willReopenJob: false,
    contractorRepairedAfterApprovalCount: 0,
  },
);

defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const reason = ref('');
const reasonTouched = ref(false);
const sendBackToInspector = ref(false);

const presets = computed(() => [
  t('adminJobs.unapprove.presetAccidental'),
  t('adminJobs.unapprove.presetMissingDefect'),
  t('adminJobs.unapprove.presetFixPhotoSummary'),
]);

const trimmedLength = computed(() => reason.value.trim().length);
const isReasonValid = computed(() => trimmedLength.value >= 10 && trimmedLength.value <= 500);

const reasonErrorMessage = computed(() => {
  if (trimmedLength.value < 10) return t('adminJobs.unapprove.reasonMinError');
  if (trimmedLength.value > 500) return t('adminJobs.unapprove.reasonMaxError');
  return '';
});

function applyPreset(preset: string) {
  reason.value = preset;
  reasonTouched.value = true;
}

function submit() {
  reasonTouched.value = true;
  if (!isReasonValid.value) return;
  const payload: UnapproveDialogResult = {
    reason: reason.value.trim(),
    sendBackToInspector: sendBackToInspector.value,
  };
  onDialogOK(payload);
}

// expose props for template clarity
const roundNumber = computed(() => props.roundNumber);
const willReopenJob = computed(() => props.willReopenJob);
const contractorRepairedAfterApprovalCount = computed(
  () => props.contractorRepairedAfterApprovalCount,
);
</script>

<style scoped lang="scss">
.unapprove-dialog {
  width: 100%;
  max-width: 480px;
  border-radius: 20px;
  border: 1px solid #e5e7eb;
  background: #ffffff;
  overflow: hidden;
}

.unapprove-dialog__header {
  padding: 20px 22px 12px;
  border-bottom: 1px solid #f3f4f6;
}

.unapprove-dialog__icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: #fef3c7;
  color: #d97706;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.unapprove-dialog__title {
  font-size: 16px;
  font-weight: 700;
  color: #111827;
}

.unapprove-dialog__subtitle {
  font-size: 12px;
  color: #6b7280;
  margin-top: 2px;
}

.unapprove-dialog__body {
  padding: 16px 22px 12px;
  max-height: 70vh;
  overflow-y: auto;
}

.unapprove-dialog__banner {
  border-radius: 10px;
}

.unapprove-dialog__preset {
  font-size: 11px;
}

.unapprove-dialog__option {
  padding: 10px 12px;
  border-radius: 10px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.unapprove-dialog__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding: 12px 22px 20px;
}

.unapprove-dialog__btn {
  height: 44px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
}

.unapprove-dialog__btn--cancel {
  color: #374151;
  background: #ffffff;
  border: 1px solid #e5e7eb;
}
</style>
