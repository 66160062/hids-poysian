<template>
  <q-page class="update-repair-page bg-white" :class="{ 'update-repair-page--editable': !isReadOnly }">
    <div class="q-px-md q-pt-md q-pb-xl">

      <div class="row items-center justify-between q-mb-xs">
        <div class="text-caption text-grey-6 text-weight-medium">#{{ defect.code }}</div>
        <q-badge
          :color="statusColor(defect.status)"
          text-color="white"
          class="q-px-sm text-weight-bold"
          style="font-size: 12px; padding: 4px 10px"
        >
          {{ defectStatusLabel(defect.status) }}
        </q-badge>
      </div>
      <q-card flat bordered class="info-card q-mb-md">
        <q-card-section class="q-pa-md">
          <div class="detail-row">
            <div class="col">
              <div class="detail-label">{{ t('contractor.updateRepair.location') }}</div>
              <div class="detail-value">{{ defect.location }}</div>
            </div>
          </div>

          <div class="detail-row q-mt-sm">
            <div class="col">
              <div class="detail-label">{{ t('contractor.updateRepair.jobType') }}</div>
              <div class="detail-value">{{ defect.jobType }}</div>
            </div>
          </div>

          <div v-if="defect.severity" class="detail-row q-mt-sm">
            <div class="col">
              <div class="detail-label">{{ t('contractor.updateRepair.severity') }}</div>
              <div class="detail-value">{{ formatSeverity(defect.severity) }}</div>
            </div>
          </div>

          <template v-if="defect.tags?.length">
            <div class="detail-label q-mt-sm q-mb-md">{{ t('contractor.updateRepair.items') }}</div>
            <div class="row q-gutter-xs">
              <q-chip
                v-for="tag in defect.tags"
                :key="tag"
                dense
                color="blue-1"
                text-color="primary"
                class="text-weight-bold q-ma-none"
                size="sm"
              >
                {{ tag }}
              </q-chip>
            </div>
          </template>

          <template v-if="defect.description">
            <div class="detail-label q-mt-sm q-mb-xs">{{ t('contractor.updateRepair.inspectorNote') }}</div>
            <div class="text-body2 text-grey-8">{{ defect.description }}</div>
          </template>

          <!-- Plan Position Button -->
          <div v-if="defect.planId" class="q-mt-sm">
            <q-btn
              flat
              no-caps
              color="primary"
              icon="place"
              :label="t('components.planPosition.viewButton')"
              class="bg-blue-1 text-primary q-px-md"
              style="border-radius: 8px; font-weight: 500; min-height: 40px;"
              @click="showPlanDialog = true"
            />
          </div>
        </q-card-section>
      </q-card>

      <!-- โหมด ผ่าน — แสดง before และ after -->
      <template v-if="isPassed || isReadOnly">
        <div class="step-header row items-center justify-between q-mb-sm">
          <div class="text-subtitle2 text-weight-bold text-primary">{{ t('contractor.updateRepair.step1Title') }}</div>
          <div class="text-caption text-grey-5">{{ defect.reportedAt }}</div>
        </div>
        <div class="q-mb-lg" style="position: relative;">
          <img
            :src="defect.beforeImage"
            :alt="t('contractor.updateRepair.step1Title')"
            loading="lazy"
            class="repair-photo cursor-pointer"
            style="border:2px solid #1976D2;"
            @click="openImageViewer(defect.beforeImage)"
          />
          <div style="position:absolute; top:8px; left:8px;">
            <q-badge color="red" :label="t('common.photo.before')" style="font-size:12px; font-weight:700;" />
          </div>
        </div>

        <div class="step-header q-mb-sm">
          <div class="text-subtitle2 text-weight-bold text-primary">{{ t('contractor.updateRepair.step2TitleReadonly') }}</div>
        </div>
        <div class="q-mb-lg" style="position: relative;">
          <img
            :src="savedAfterImage || defect.beforeImage"
            :alt="t('contractor.updateRepair.step2TitleReadonly')"
            loading="lazy"
            class="repair-photo cursor-pointer"
            style="border:2px solid #4CAF50;"
            @click="openImageViewer(savedAfterImage || defect.beforeImage)"
          />
          <div style="position:absolute; top:8px; left:8px;">
            <q-badge color="green" :label="t('common.photo.after')" style="font-size:12px; font-weight:700;" />
          </div>
        </div>

        <div class="text-subtitle2 text-weight-bold q-mb-sm">{{ t('contractor.updateRepair.notesTitle') }}</div>
        <q-card flat bordered class="info-card">
          <q-card-section>
            <div class="text-body2 text-grey-8">{{ savedNote || '-' }}</div>
          </q-card-section>
        </q-card>
      </template>
      <!-- โหมด edit (ยังไม่ได้ส่ง) -->
      <template v-else>
        <div class="step-header row items-center justify-between q-mb-sm">
          <div class="text-subtitle2 text-weight-bold text-primary">{{ t('contractor.updateRepair.step1Title') }}</div>
          <div class="text-caption text-grey-5">{{ defect.reportedAt }}</div>
        </div>
        <!-- Before Image โหมด edit -->
        <div class="q-mb-lg" style="position: relative;">
          <img
            :src="defect.beforeImage"
            :alt="t('contractor.updateRepair.step1Title')"
            loading="lazy"
            class="repair-photo cursor-pointer"
            style="border:2px solid #1976D2;"
            @click="openImageViewer(defect.beforeImage)"
          />
          <div style="position:absolute; top:8px; left:8px;">
            <q-badge color="red" :label="t('common.photo.before')" style="font-size:12px; font-weight:700;" />
          </div>
        </div>

        <div class="step-header q-mb-xs">
          <div class="text-subtitle2 text-weight-bold text-primary">{{ t('contractor.updateRepair.step2TitleEdit') }}</div>
          <div class="text-caption text-grey-6 q-mt-xs">{{ t('contractor.updateRepair.step2Hint') }}</div>
        </div>

        <div class="column items-center q-mb-md">
          <q-btn round color="primary" size="xl" style="width:80px; height:80px;" :aria-label="t('contractor.updateRepair.tapToCapture')" @click="triggerCamera">
            <q-icon name="photo_camera" size="36px" />
          </q-btn>
          <div class="camera-label q-mt-xs">{{ t('contractor.updateRepair.tapToCapture') }}</div>
        </div>

        <input ref="fileInput" type="file" accept="image/*" style="display:none" @change="onFileChange" />

        <div class="q-mb-lg" style="position: relative;">
          <template v-if="afterImageUrl">
            <img
              :src="afterImageUrl"
              :alt="t('contractor.updateRepair.step2TitleEdit')"
              loading="lazy"
              class="repair-photo cursor-pointer"
              style="border:2px solid #4CAF50;"
              @click="openImageViewer(afterImageUrl)"
            />
            <div style="position:absolute; top:8px; left:8px;">
              <q-badge color="green" :label="t('common.photo.after')" style="font-size:12px; font-weight:700;" />
            </div>
            <div style="position:absolute; top:4px; right:4px;">
              <q-btn round flat icon="close" color="white" class="bg-dark" style="min-width: 40px; min-height: 40px; opacity: 0.85;" :aria-label="t('common.dialog.cancel')" @click.stop="clearAfterImage" />
            </div>
          </template>
          <div
            v-else
            class="after-placeholder column items-center justify-center"
            tabindex="0"
            role="button"
            @click="triggerCamera"
            @keyup.enter="triggerCamera"
          >
            <q-icon name="image" size="36px" color="grey-4" />
            <div class="text-caption text-grey-5 q-mt-xs">{{ t('contractor.updateRepair.noImagePlaceholder') }}</div>
          </div>
        </div>

        <div class="text-subtitle2 text-weight-bold q-mb-sm">{{ t('contractor.updateRepair.notesTitle') }}</div>
        <q-input v-model="note" type="textarea" outlined rows="4" :placeholder="t('contractor.updateRepair.notePlaceholder')" bg-color="grey-1" style="border-radius:12px;" />

      </template>

    </div>

    <!-- Submit Button (แสดงเฉพาะโหมด edit) -->
    <div v-if="!isReadOnly" class="fixed-bottom q-pa-md">
      <div v-if="submitError" class="text-negative text-caption q-mb-xs text-center">{{ submitError }}</div>
      <q-btn
        unelevated color="primary" icon="assignment_turned_in"
        :label="t('contractor.updateRepair.submit')" class="full-width submit-btn"
        size="md" :loading="isSubmitting" :disable="!afterImageUrl || isSubmitting" @click="submitRepair"
      />
    </div>

    <!-- Success Dialog -->
    <q-dialog v-model="showSuccess" persistent>
      <q-card style="min-width:280px; border-radius:16px;">
        <q-card-section class="column items-center q-pa-lg">
          <q-icon name="check_circle" color="green" size="56px" class="q-mb-sm" />
          <div class="text-h6 text-weight-bold q-mb-xs">{{ t('contractor.updateRepair.successTitle') }}</div>
          <div class="text-body2 text-grey-6">{{ t('contractor.updateRepair.successSubtitle') }}</div>
        </q-card-section>
        <q-card-actions align="center" class="q-pb-md">
          <q-btn unelevated color="primary" :label="t('contractor.updateRepair.ok')" style="min-width:120px; border-radius:10px;" @click="confirmSuccess" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Image Viewer Dialog (กดรูปเพื่อดูเต็มจอ) -->
    <q-dialog v-model="showImageViewer" maximized transition-show="fade" transition-hide="fade">
      <q-card class="bg-black text-white column">
        <q-toolbar class="bg-transparent absolute-top z-top">
          <q-space />
          <q-btn dense flat round icon="close" v-close-popup size="lg" color="white" />
        </q-toolbar>
        <q-card-section class="col flex flex-center q-pa-none">
          <q-img
            loading="eager"
            :src="viewerImageUrl"
            fit="contain"
            class="full-height full-width"
          />
        </q-card-section>
      </q-card>
    </q-dialog>

    <!-- Dialog ดูตำแหน่งในแปลน (Read-only) -->
    <PlanPositionDialog
      v-model="showPlanDialog"
      :job-id="defect.jobId ?? projectId"
      :initial-plan-id="defect.planId ?? null"
      :initial-x="defect.planX ?? null"
      :initial-y="defect.planY ?? null"
      :initial-zone="defect.locationZone ?? null"
      readonly
    />

  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import PlanPositionDialog from 'src/components/PlanPositionDialog.vue'
import { useRepairDetail } from 'src/stores/useContractorRepairDetail'
import { useLinkAccess } from 'src/stores/useLinkAccess'
import { defectStatusLabel } from 'src/stores/useContractormain'
import { createIconSpinner } from 'src/composables/useIconSpinner'

const $q = useQuasar()
const repairDetailSpinner = createIconSpinner('construction')

const route     = useRoute()
const { t } = useI18n()
const { isContractorEditable, projectId } = useLinkAccess()
const showPlanDialog = ref(false)
const defectId  = Number(route.params.id)
const fileInput = ref<HTMLInputElement>()
const showImageViewer = ref(false)
const viewerImageUrl = ref('')

//  destructure ก่อน
const {
  defect,
  afterImageUrl,
  afterImageFile,
  setAfterImage,
  note,
  submitRepair,
  isSubmitting,
  submitError,
  showSuccess,
  confirmSuccess,
  savedAfterImage,
  savedNote,
  isLoading,
} = useRepairDetail(defectId)

// isLoading เริ่มเป็น true เฉพาะตอนเข้าหน้านี้ตรง ๆ โดย store ยังไม่มีข้อมูล (ต้องยิง API เอง)
// ใช้ watch แทน await เพราะการดึงข้อมูลเริ่มขึ้นเองภายใน useRepairDetail ตั้งแต่ก่อน onMounted แล้ว
onMounted(() => {
  if (!isLoading.value) return
  $q.loading.show({
    spinner: repairDetailSpinner,
    spinnerColor: 'primary',
    spinnerSize: 70,
    backgroundColor: 'white',
  })
  const stopWatch = watch(isLoading, (loading) => {
    if (loading) return
    $q.loading.hide()
    stopWatch()
  })
})

//  computed หลัง destructure
// FIXED = ซ่อมแล้ว (รอวิศวกรตรวจ), PASS = ผ่านการตรวจซ้ำแล้ว — ทั้งสองกรณีแก้ไขซ้ำไม่ได้แล้ว
// ปิดกั้นเป็นค่าเริ่มต้น (deny-by-default): แก้ไขได้เฉพาะผู้ที่เข้าผ่านลิงก์ผู้รับเหมาเท่านั้น
// ป้องกันไม่ให้ customer ที่ล็อกอินตรง (ไม่ผ่านลิงก์) หรือผู้ใช้ role อื่นเข้ามาถ่ายรูปอัพเดตงานได้
const isReadOnly = computed(
  () => !isContractorEditable.value || defect.value.status === 'repaired' || defect.value.status === 'verified',
)
const isPassed   = computed(() => defect.value.status === 'verified')

const onFileChange = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  setAfterImage(file)
  const reader = new FileReader()
  reader.onload = () => { afterImageUrl.value = reader.result as string }
  reader.readAsDataURL(file)
}

const triggerCamera   = () => fileInput.value?.click()
const clearAfterImage = () => { afterImageUrl.value = ''; afterImageFile.value = null }
const openImageViewer = (url: string) => { viewerImageUrl.value = url; showImageViewer.value = true }

const statusColor = (status: string): string => {
  const map: Record<string, string> = {
    verified: 'green',
    repaired: 'blue',
    pending_repair: 'orange',
    rejected: 'red',
  }
  return map[status] ?? 'grey'
}

const SEVERITY_KEYS = new Set(['HIGH', 'MEDIUM', 'LOW', 'CRITICAL', 'MAJOR', 'MINOR'])
const formatSeverity = (severity: string): string => {
  const upper = severity.trim().toUpperCase()
  return SEVERITY_KEYS.has(upper) ? t(`common.severity.${upper}`) : severity
}
</script>

<style scoped lang="scss" src="./ContractorUpdateRepairPage.scss" />

<style>
/* Frosted-glass backdrop for this page's dialogs */
.q-dialog__backdrop {
  backdrop-filter: blur(6px) saturate(180%);
  -webkit-backdrop-filter: blur(6px) saturate(180%);
}
</style>
