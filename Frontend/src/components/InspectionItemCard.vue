<template>
  <q-card
    flat
    bordered
    class="rounded-borders bg-white q-mb-sm cursor-pointer q-hoverable"
    :class="{ 'card--subroom': isSubRoomCard }"
    v-ripple
    @click="$emit('clickCard', groupedData)"
  >
    <q-card-section class="q-pb-none">
      <div class="row items-start justify-between no-wrap q-gutter-x-sm">
        <div class="col" style="min-width: 0">
          <div class="row items-center q-gutter-x-xs">
            <q-badge
              v-if="groupedData.orderIndex"
              color="primary"
              text-color="white"
              class="text-weight-bold"
              style="border-radius: 4px; font-size: 11px; padding: 2px 6px"
            >
              #{{ groupedData.orderIndex }}
            </q-badge>
            <div class="text-subtitle1 text-weight-bold text-primary">
              {{ primaryTitle }}
            </div>
            <div class="text-body2 text-primary">{{ t('components.inspectionItemCard.itemsCount', { n: groupedData.totalItems }) }}</div>
          </div>

          <div v-if="isSubRoomCard" class="q-mt-xs">
            <q-badge class="parent-room-badge">
              <q-icon name="meeting_room" size="13px" class="q-mr-xs" />
              <span>{{ groupedData.roomType }}</span>
            </q-badge>
          </div>
        </div>

        <q-badge
          v-if="groupedData.floorLabel"
          outline
          color="grey-5"
          class="text-grey-8 q-py-xs q-px-sm rounded-borders shrink-0"
        >
          {{ groupedData.floorLabel }}
        </q-badge>
      </div>
    </q-card-section>

    <q-card-section class="q-py-sm">
      <div class="row items-center justify-end text-caption">
        <div class="row items-center q-gutter-x-sm">
          <div class="row items-center text-green">
            <q-icon name="check_circle" size="14px" class="q-mr-xs" />
            <span>{{ t('components.inspectionItemCard.passed') }}</span>
          </div>
          <div class="row items-center text-red">
            <q-icon name="cancel" size="14px" class="q-mr-xs" />
            <span>{{ t('components.inspectionItemCard.failed') }}</span>
          </div>
        </div>
      </div>
    </q-card-section>

    <q-card-section class="q-pt-none">
      <div class="custom-progress-bar">
        <div
          v-if="groupedData.passCount > 0"
          class="bar-pass"
          :style="{ width: passPercentage + '%' }"
        >
          <span class="text-weight-bold">{{ groupedData.passCount }}</span>
        </div>

        <div
          v-if="groupedData.failCount > 0"
          class="bar-fail"
          :style="{ width: failPercentage + '%' }"
        >
          <span class="text-weight-bold">{{ groupedData.failCount }}</span>
        </div>
      </div>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useLocalizedField } from 'src/composables/useLocalizedField';

const { t } = useI18n();
const { pickLocalized } = useLocalizedField();

const props = defineProps({
  groupedData: {
    type: Object,
    required: true,
    default: () => ({
      roomName: 'ไม่ระบุ',
      totalItems: 0,
      floorLabel: '-',
      roomType: '-',
      passCount: 0,
      failCount: 0,
    }),
  },
});

defineEmits(['clickCard']);

const isSubRoomCard = computed(() =>
  Boolean(props.groupedData.subRoomId && props.groupedData.roomType),
);

const primaryTitle = computed(() => {
  if (isSubRoomCard.value) {
    return (
      pickLocalized(props.groupedData.subRoomName, props.groupedData.subRoomNameEn) ||
      props.groupedData.roomName
    );
  }
  return props.groupedData.roomName;
});

const passPercentage = computed(() => {
  const total = props.groupedData.passCount + props.groupedData.failCount;
  if (total === 0) return 0;
  return (props.groupedData.passCount / total) * 100;
});

const failPercentage = computed(() => {
  const total = props.groupedData.passCount + props.groupedData.failCount;
  if (total === 0) return 0;
  return (props.groupedData.failCount / total) * 100;
});
</script>

<style scoped>
.rounded-borders {
  border-radius: 8px;
}

.shrink-0 {
  flex-shrink: 0;
}

.card--subroom {
  border-left: 4px solid #1976d2;
}

.parent-room-badge {
  display: inline-flex;
  align-items: center;
  background-color: #e3f2fd;
  color: #1565c0;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 6px;
}

.custom-progress-bar {
  display: flex;
  justify-content: space-between;
  width: 100%;
  height: 32px;
  background-color: #f0f0f0;
  border-radius: 6px;
  overflow: hidden;
}

.bar-pass {
  background-color: #4caf50;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding-left: 12px;
  color: white;
  transition: width 0.3s ease;
}

.bar-fail {
  background-color: #f44336;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 12px;
  color: white;
  transition: width 0.3s ease;
}
</style>
