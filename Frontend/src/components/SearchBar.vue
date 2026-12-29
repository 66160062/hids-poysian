<template>
  <div class="row items-center q-gutter-x-sm">
    <q-input outlined dense class="col" bg-color="white" :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)" :placeholder="t('components.searchBar.placeholder')">
      <template v-slot:prepend>
        <q-icon name="search" color="grey-6" />
      </template>
    </q-input>

    <q-btn
      round
      outline
      color="grey-4"
      text-color="grey-7"
      icon="tune"
      class="bg-white"
      style="min-width: 44px; min-height: 44px"
      :aria-label="t('customer.defectList.filter')"
      @click="$emit('filter')"
    />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

defineProps({
  modelValue: {
    type: String,
    default: '',
  },
});
defineEmits(['update:modelValue', 'filter']);
</script>

<style scoped>
:deep(.q-field__control) {
  border-radius: 8px;
}
</style>
