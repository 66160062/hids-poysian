<template>
  <q-dialog ref="dialogRef" persistent transition-show="fade" transition-hide="fade" @hide="onDialogHide">
    <q-card flat class="confirm-dialog" :class="`confirm-dialog--${color}`">
      <div class="confirm-dialog__body">
        <!-- ส่ง icon เป็น '' เพื่อซ่อนไอคอน -->
        <div v-if="icon" class="confirm-dialog__icon">
          <q-icon :name="icon" size="40px" />
        </div>
        <div class="confirm-dialog__text" :class="{ 'confirm-dialog__text--no-icon': !icon }">
          <div class="confirm-dialog__title">{{ title }}</div>
          <div class="confirm-dialog__message">{{ message }}</div>
        </div>
      </div>

      <div class="confirm-dialog__actions">
        <q-btn
          :label="resolvedCancelLabel"
          flat
          no-caps
          :ripple="false"
          class="confirm-dialog__btn confirm-dialog__btn--cancel"
          @click="onDialogCancel"
        />
        <q-btn
          :label="resolvedConfirmLabel"
          unelevated
          no-caps
          :ripple="false"
          class="confirm-dialog__btn confirm-dialog__btn--confirm"
          @click="onDialogOK"
        />
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';

const props = withDefaults(
  defineProps<{
    title: string;
    message: string;
    icon?: string;
    color?: 'negative' | 'primary' | 'warning' | 'positive';
    confirmLabel?: string;
    cancelLabel?: string;
  }>(),
  {
    icon: 'warning',
    color: 'negative',
    confirmLabel: '',
    cancelLabel: '',
  },
);

defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const resolvedConfirmLabel = computed(() => props.confirmLabel || t('common.dialog.confirm'));
const resolvedCancelLabel = computed(() => props.cancelLabel || t('common.dialog.cancel'));
</script>

<style scoped lang="scss" src="./ConfirmActionDialog.scss" />
