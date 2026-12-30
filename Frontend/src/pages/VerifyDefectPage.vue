<template>
  <q-page class="bg-white q-pa-md verify-defect-page">
    <div class="row items-center justify-between q-mb-md verify-header">
      <div class="row items-center no-wrap">
        <q-btn
          flat
          round
          icon="arrow_back_ios_new"
          color="primary"
          :aria-label="t('common.back')"
          class="back-btn"
          @click="handleBack"
        />
        <h1 class="text-h6 text-weight-bold text-primary q-ml-xs toolbar-heading">
          {{ t('inspection.verify.title') }}
        </h1>
      </div>
      <q-btn
        v-if="defect && !isLocked"
        flat
        no-caps
        color="primary"
        icon="edit"
        :label="t('inspection.verify.editDefect')"
        class="edit-btn"
        @click="handleEditDefect"
      />
    </div>

    <!-- Loading State: แสดงผ่าน $q.loading แบบเต็มจอ (ดู onMounted) เว้นพื้นที่ไว้กันเลย์เอาต์กระโดด -->
    <template v-if="!defect">
      <div style="min-height: 60vh"></div>
    </template>

    <template v-else>
      <div class="text-caption text-grey-5 q-mb-xs">#{{ defect.defectId }}</div>
      <q-card flat bordered class="q-mb-md">
        <q-card-section class="q-pa-sm">
          <div class="text-caption text-grey-6">{{ t('inspection.verify.status') }}</div>
          <div class="text-body2 text-weight-bold" :class="statusDisplay.colorClass">{{ statusDisplay.label }}</div>
          <div class="text-caption text-grey-6 q-mt-xs">{{ t('inspection.verify.location') }}</div>
          <div class="text-body2">{{ locationLabel }}</div>
        </q-card-section>
      </q-card>

      <!-- Before Image -->
      <div class="q-mb-sm">
        <div class="text-subtitle2 text-weight-bold text-primary">{{ t('inspection.verify.beforeImageLabel') }}</div>
      </div>
      <div class="q-mb-lg" style="position: relative;">
        <template v-if="defect.imageUrl">
          <img
            :src="getImageUrl(defect.imageUrl)"
            :alt="t('inspection.verify.beforeImageLabel')"
            loading="lazy"
            style="width:100%; border-radius:14px; border:2px solid #1976D2; display:block; aspect-ratio:16/9; object-fit:cover;"
          />
          <div style="position:absolute; top:8px; left:8px;">
            <q-badge color="red" :label="t('common.photo.before')" style="font-size:12px; font-weight:700;" />
          </div>
        </template>
        <div
          v-else
          class="column items-center justify-center bg-grey-2 text-grey-6"
          style="width:100%; border-radius:14px; border:2px dashed #bdbdbd; aspect-ratio:16/9;"
        >
          <q-icon name="image_not_supported" size="40px" color="grey-5" />
          <div class="text-caption q-mt-xs">{{ t('inspection.verify.noBeforeImage') }}</div>
        </div>
      </div>

      <!-- After Image -->
      <div class="q-mb-sm">
        <div class="text-subtitle2 text-weight-bold text-primary">{{ t('inspection.verify.afterImageLabel') }}</div>
      </div>
      <div class="q-mb-lg" style="position: relative;">
        <template v-if="defect.contractorImageUrl">
          <img
            :src="getImageUrl(defect.contractorImageUrl)"
            :alt="t('inspection.verify.afterImageLabel')"
            loading="lazy"
            style="width:100%; border-radius:14px; border:2px solid #4CAF50; display:block; aspect-ratio:16/9; object-fit:cover;"
          />
          <div style="position:absolute; top:8px; left:8px;">
            <q-badge color="green" :label="t('common.photo.after')" style="font-size:12px; font-weight:700;" />
          </div>
        </template>
        <div
          v-else
          class="column items-center justify-center bg-grey-2 text-grey-6"
          style="width:100%; border-radius:14px; border:2px dashed #bdbdbd; aspect-ratio:16/9;"
        >
          <q-icon name="image_not_supported" size="40px" color="grey-5" />
          <div class="text-caption q-mt-xs">{{ t('inspection.verify.noAfterImage') }}</div>
        </div>
      </div>

      <div class="text-subtitle2 text-weight-bold q-mb-sm">{{ t('inspection.verify.contractorNoteLabel') }}</div>
      <q-card flat bordered class="q-mb-xl">
        <q-card-section>
          <div class="text-body2" :class="hasContractorNote ? 'text-grey-8' : 'text-grey-5'">
            {{ contractorNoteDisplay }}
          </div>
        </q-card-section>
      </q-card>

      <!-- Bottom Actions -->
      <div v-if="!isLocked" class="fixed-bottom verify-bottom-bar bg-white shadow-up-2">
        <div class="verify-bottom-inner row q-gutter-x-sm">
          <q-btn
            unelevated
            outline
            color="negative"
            icon="close"
            :label="t('inspection.verify.fail')"
            class="col verify-action-btn"
            size="md"
            :loading="submittingAction === 'fail'"
            :disable="Boolean(submittingAction)"
            @click="handleFail"
          />
          <q-btn
            unelevated
            color="positive"
            icon="check"
            :label="t('inspection.verify.pass')"
            class="col verify-action-btn"
            size="md"
            :loading="submittingAction === 'pass'"
            :disable="Boolean(submittingAction)"
            @click="handlePass"
          />
        </div>
      </div>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useInspectionStore } from 'src/stores/useInspection';
import { useRoundLock } from 'src/composables/useRoundLock';
import { useInspectionRoutes } from 'src/composables/useInspectionRoutes';
import { localizedText } from 'src/composables/useLocalizedField';
import { api } from 'src/boot/axios';
import { useQuasar } from 'quasar';
import type { Defect } from 'src/models';
import { thumbUrl } from 'src/utils/thumb';
import { formatLocation } from 'src/utils/location';
import { createIconSpinner } from 'src/composables/useIconSpinner';

const verifySpinner = createIconSpinner('verified');

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const inspectionStore = useInspectionStore();
const $q = useQuasar();

const roundId = route.params.roundId as string;
const defectId = Number(route.query.defectId);
const { isLocked, fetchLockState } = useRoundLock(roundId);
const { addDefectRoute } = useInspectionRoutes();
void fetchLockState();

const defect = ref<Defect | null>(null);
const submittingAction = ref<'pass' | 'fail' | null>(null);

// รูปก่อน/หลังซ่อมกว้างเท่าจอมือถือ รูปย่อ 600px พอสำหรับเทียบ ไม่ต้องโหลดต้นฉบับ 1920px
const getImageUrl = (path: string | null | undefined): string => thumbUrl(path, 600) ?? '';

const rawContractorNote = computed(() => {
  const d = defect.value;
  const note = locale.value === 'en-US' && d?.contractorNoteEn ? d.contractorNoteEn : d?.contractorNote;
  return note?.trim() || '';
});

const hasContractorNote = computed(() => Boolean(rawContractorNote.value));

const contractorNoteDisplay = computed(() =>
  rawContractorNote.value || t('inspection.verify.noContractorNote'),
);

const statusDisplay = computed(() => {
  const status = defect.value?.status;
  if (status === 'verified') {
    return { label: t('inspection.verify.pass'), colorClass: 'text-positive' };
  }
  if (status === 'repaired') {
    return { label: t('inspection.verify.statusRepairedPendingReview'), colorClass: 'text-orange' };
  }
  return { label: t('inspection.verify.fail'), colorClass: 'text-negative' };
});

const locationLabel = computed(() => {
  if (!defect.value) return '-';
  const d = defect.value;
  const room = d.room ? localizedText(d.room.roomName, d.room.roomNameEn) : '-';
  const subRoom = d.subRoom ? localizedText(d.subRoom.roomName, d.subRoom.roomNameEn) : '';
  const floor = d.floor ? localizedText(d.floor.label, d.floor.labelEn) : '-';
  return formatLocation([room, subRoom, floor]);
});

const loadDefect = async () => {
  let found = inspectionStore.defects.find((d) => d.defectId === defectId);
  if (!found) {
    try {
      const { data } = await api.get(`/defects/${defectId}`);
      found = data;
    } catch (err) {
      console.error(err);
      $q.notify({ message: t('inspection.verify.defectNotFound'), color: 'negative' });
      router.back();
      return;
    }
  }
  defect.value = found as Defect;
};

const handleBack = () => {
  router.back();
};

const handleEditDefect = () => {
  void router.push({
    name: addDefectRoute,
    params: { roundId },
    query: {
      defectId,
    },
  });
};

const handleFail = async () => {
  submittingAction.value = 'fail';
  try {
    const formData = new FormData();
    formData.append('status', 'pending_repair');

    await inspectionStore.updateDefect(defectId, formData);
    const updated = inspectionStore.defects.find((d) => d.defectId === defectId);
    if (updated) updated.status = 'pending_repair';

    $q.notify({
      message: t('inspection.verify.failSuccess'),
      color: 'warning',
      icon: 'cancel',
    });
    router.back();
  } catch {
    $q.notify({
      message: t('inspection.verify.saveError'),
      color: 'negative',
      icon: 'error',
    });
  } finally {
    submittingAction.value = null;
  }
};

const handlePass = async () => {
  submittingAction.value = 'pass';
  try {
    const formData = new FormData();
    formData.append('status', 'verified');

    await inspectionStore.updateDefect(defectId, formData);
    // อัปเดตสถานะใน store ตรงๆ ไม่ต้องดึงทั้งรอบใหม่ก่อนย้อนกลับ
    const verified = inspectionStore.defects.find((d) => d.defectId === defectId);
    if (verified) verified.status = 'verified';

    $q.notify({
      message: t('inspection.verify.verifySuccess'),
      color: 'positive',
      icon: 'check_circle',
    });
    router.back();
  } catch {
    $q.notify({
      message: t('inspection.verify.saveError'),
      color: 'negative',
      icon: 'error',
    });
  } finally {
    submittingAction.value = null;
  }
};

onMounted(async () => {
  $q.loading.show({
    spinner: verifySpinner,
    spinnerColor: 'primary',
    spinnerSize: 70,
    backgroundColor: 'white',
  });
  try {
    await loadDefect();
  } finally {
    $q.loading.hide();
  }
});
</script>

<style scoped>
.verify-defect-page {
  max-width: 480px;
  margin: 0 auto;
  padding-top: calc(16px + var(--safe-top, 0px));
  padding-bottom: calc(112px + var(--safe-bottom, 0px));
}

.back-btn {
  min-width: 44px;
  min-height: 44px;
}

.edit-btn {
  min-height: 40px;
}

.verify-bottom-bar {
  z-index: 10;
  padding: 12px 16px calc(12px + var(--safe-bottom, 0px));
  border-top: 1px solid #f0f0f0;
}

.verify-bottom-inner {
  max-width: 480px;
  margin: 0 auto;
}

.verify-action-btn {
  min-height: 44px;
  border-radius: 10px;
}
</style>
