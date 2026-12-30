<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    @update:model-value="emit('update:modelValue', $event)"
  >
    <q-card class="dialog-card">
      <q-card-section class="dialog-header row items-center no-wrap">
        <div class="dialog-header-icon">
          <q-icon :name="isEditing ? 'edit' : icon" size="24px" />
        </div>
        <div class="col q-ml-md">
          <div class="dialog-title text-weight-bold text-dark">{{ title }}</div>
        </div>
        <q-btn icon="close" flat round dense class="dialog-close-btn" v-close-popup />
      </q-card-section>
      <q-separator />

      <q-card-section class="dialog-body">
        <q-form :id="formId" class="q-gutter-md" @submit="emit('submit')">
          <slot />
        </q-form>
      </q-card-section>

      <q-separator />
      <q-card-actions class="dialog-footer q-gutter-sm">
        <q-btn
          :label="t('adminManage.masterData.cancel')"
          color="grey-8"
          flat
          no-caps
          v-close-popup
          class="col dialog-btn dialog-btn--cancel"
        />
        <q-btn
          :label="t('adminManage.masterData.save')"
          type="submit"
          :form="formId"
          color="primary"
          unelevated
          no-caps
          :loading="saving"
          class="col dialog-btn"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

withDefaults(
  defineProps<{
    modelValue: boolean;
    title: string;
    icon: string;
    isEditing?: boolean;
    saving?: boolean;
    formId: string;
  }>(),
  {
    isEditing: false,
    saving: false,
  },
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'submit'): void;
}>();
</script>

<style scoped lang="scss" src="./AdminMasterDataFormDialog.scss" />
