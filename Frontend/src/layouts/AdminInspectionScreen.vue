<template>
  <q-layout view="lHh Lpr lFf">
    <q-header v-if="!hideHeader" class="bg-white text-dark">
      <q-toolbar class="relative-position">
        <q-btn
          flat
          round
          icon="arrow_back_ios_new"
          color="primary"
          :aria-label="t('common.back')"
          class="job-back-icon"
          @click="goBack"
        />
        <q-toolbar-title class="text-weight-bold job-detail-title">
          <h1 class="toolbar-heading ellipsis">{{ headerTitle }}</h1>
        </q-toolbar-title>
      </q-toolbar>
    </q-header>

    <q-page-container class="bg-white">
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useInspectionStore } from 'src/stores/useInspection';
import { localizedText } from 'src/composables/useLocalizedField';
import {
  formatSpaceTitle,
  getFloorGroupKey,
  getRoomGroupKey,
  getSeverityGroupKey,
} from 'src/utils/defectGrouping';

// แอดมินใช้หน้าตรวจชุดเดียวกับ inspector แต่ไม่ได้อยู่ใน InspectorScreen จึงไม่มี top bar ให้กดย้อนกลับ
// layout นี้ให้เฉพาะ header + ปุ่มย้อนกลับ ไม่มี bottom nav ของ inspector ติดมาด้วย
const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const inspectionStore = useInspectionStore();

const goBack = () => {
  router.back();
};

// สองหน้านี้มีปุ่มย้อนกลับของตัวเองอยู่แล้ว ถ้าใส่ header ซ้อนจะมีปุ่มย้อนกลับสองอัน
const hideHeader = computed(
  () => route.path.includes('/add-defect') || route.path.includes('/verify-defect'),
);

const roomDefectHeaderTitle = computed(() => {
  const groupKey = typeof route.query.groupKey === 'string' ? route.query.groupKey : '';
  if (groupKey) {
    const activeGroup = inspectionStore.groupedDefects.find((g) => g.groupKey === groupKey);
    if (activeGroup?.roomName) return activeGroup.roomName;

    if (groupKey.startsWith('room__')) {
      const defect = inspectionStore.defects.find((d) => getRoomGroupKey(d) === groupKey);
      if (defect) return formatSpaceTitle(defect, locale.value, t('common.unspecified.room'));
    } else if (groupKey.startsWith('floor__')) {
      const defect = inspectionStore.defects.find((d) => getFloorGroupKey(d) === groupKey);
      if (defect) {
        return defect.floor
          ? localizedText(defect.floor.label, defect.floor.labelEn)
          : t('common.unspecified.floor');
      }
    } else if (groupKey.startsWith('severity__')) {
      const defect = inspectionStore.defects.find(
        (d) => getSeverityGroupKey(d.severity) === groupKey,
      );
      if (defect) return defect.severity;
    }
  }
  return (route.query.roomName as string) || t('nav.inspector.roomDefectFallback');
});

const headerTitle = computed(() => {
  if (route.path.includes('/room-defect')) {
    return roomDefectHeaderTitle.value;
  }
  if (route.path.includes('/admin/report/')) {
    return t('nav.inspector.headerReport');
  }
  return t('nav.inspector.headerInspection');
});
</script>

<style scoped>
.job-back-icon {
  position: relative;
  z-index: 2;
}

.job-detail-title {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
  pointer-events: none;
}
</style>
