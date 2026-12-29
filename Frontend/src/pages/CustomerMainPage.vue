<template>
  <q-page class="overview-page bg-grey-1">
    <!-- Header label -->

    <div class="q-px-md q-pb-xl">
      <!-- <q-banner
        v-if="hasLinkAccess && isCustomerViewOnly"
        dense
        rounded
        class="bg-blue-1 text-primary q-mb-md"
      >
        <template #avatar>
          <q-icon name="visibility" color="primary" />
        </template>
        โหมดดูอย่างเดียว · ลิงก์มีเวลาจำกัด ไม่ต้อง login
      </q-banner> -->

      <!-- div class="text-h5 text-weight-bold text-center q-py-md">ภาพรวม</div> -->

      <!-- ให้คะแนนได้เมื่อแอดมินปิดงานแล้วเท่านั้น (backend เช็คซ้ำใน RatingsService) -->
      <q-btn
        v-if="canReview"
        color="primary"
        icon="star"
        :label="t('customer.main.reviewAndRate')"
        class="full-width q-mb-md download-btn"
        unelevated
        size="md"
        @click="review"
      />

      <!-- แจ้งเตือนเมื่อรอบล่าสุดถูกยกเลิกอนุมัติและกำลังปรับปรุงรายงาน -->
      <q-banner
        v-if="isLatestRoundUnderRevision && latestRound"
        dense
        rounded
        class="bg-amber-1 text-amber-10 q-mb-md"
      >
        <template #avatar>
          <q-icon name="edit_note" color="amber-9" size="24px" />
        </template>
        <div class="text-weight-bold" style="font-size: 13px;">
          {{ t('customer.main.reportUnderRevisionTitle', { round: latestRound.roundNumber }) }}
        </div>
        <div style="font-size: 12px; line-height: 1.45;">
          {{ t('customer.main.reportUnderRevisionDesc') }}
        </div>
      </q-banner>

      <!-- Download Actions -->
      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-6">
          <q-btn
            no-caps
            unelevated
            class="download-action download-action--solid full-width"
            :disable="isLatestRoundUnderRevision"
            :loading="isLoadingExportAll"
            @click="handleExportAll"
          >
            <div class="column items-center">
              <q-icon name="description" size="24px" class="q-mb-xs" />
              <span class="download-action-label">{{ t('customer.main.downloadReport') }}</span>
            </div>
          </q-btn>
        </div>
        <div class="col-6">
          <q-btn
            no-caps
            unelevated
            class="download-action download-action--outline full-width"
            :disable="isLatestRoundUnderRevision"
            :loading="isLoadingByCategory"
            @click="openCategoryDialog"
          >
            <div class="column items-center">
              <q-icon name="filter_alt" size="24px" class="q-mb-xs" />
              <span class="download-action-label">{{ t('customer.main.downloadByCategory') }}</span>
            </div>
          </q-btn>
        </div>
      </div>

      <!-- Project Info & Customer Info: stacked on mobile, side-by-side from tablet up -->
      <div class="row q-col-gutter-md q-mb-md">
        <div class="col-12 col-md-6">
          <q-card flat bordered class="info-card card-stagger full-height">
            <q-card-section>
              <div class="section-title q-mb-md">{{ t('customer.main.projectInfo') }}</div>
              <div class="row q-col-gutter-md">
                <div
                  :class="field.full ? 'col-12' : 'col-6'"
                  v-for="field in projectFields"
                  :key="field.label"
                >
                  <div class="field-label">{{ field.label }}</div>
                  <div class="field-value">{{ field.value }}</div>
                </div>
              </div>
            </q-card-section>
          </q-card>
        </div>

        <div class="col-12 col-md-6">
          <q-card flat bordered class="info-card card-stagger card-stagger--d2 full-height">
            <q-card-section>
              <div class="section-title q-mb-md">{{ t('customer.main.customerInfo') }}</div>
              <div class="row q-col-gutter-md">
                <div
                  :class="field.full ? 'col-12' : 'col-6'"
                  v-for="field in customerFields"
                  :key="field.label"
                >
                  <div class="field-label">{{ field.label }}</div>
                  <div class="field-value" :class="field.empty ? 'text-grey-4' : ''">
                    {{ field.value }}
                  </div>
                </div>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>

      <div class="row q-col-gutter-sm q-mb-md">
        <div class="col-4 stat-card-stagger">
          <q-card flat bordered class="stat-card text-center">
            <q-card-section class="q-pa-sm">
              <div class="stat-label">{{ t('customer.main.totalDefects') }}</div>
              <div class="stat-number text-dark tabular-nums">{{ totalDefects }}</div>
            </q-card-section>
          </q-card>
        </div>
        <div class="col-4 stat-card-stagger">
          <q-card flat bordered class="stat-card text-center">
            <q-card-section class="q-pa-sm">
              <div class="stat-label">{{ t('customer.main.inProgress') }}</div>
              <div class="stat-number text-orange tabular-nums">{{ inProgress }}</div>
            </q-card-section>
          </q-card>
        </div>
        <div class="col-4 stat-card-stagger">
          <q-card flat bordered class="stat-card text-center">
            <q-card-section class="q-pa-sm">
              <div class="stat-label">{{ t('customer.main.passed') }}</div>
              <div class="stat-number text-primary tabular-nums">{{ passed }}</div>
            </q-card-section>
          </q-card>
        </div>
      </div>

      <!-- Progress Card -->
      <q-card flat bordered class="info-card q-mb-md card-stagger card-stagger--d4">
        <q-card-section>
          <div class="row items-center justify-between q-mb-sm">
            <div class="section-title">{{ t('customer.main.overallProgress') }}</div>
            <div class="text-primary text-h6 text-weight-bold tabular-nums">{{ progressPercent }}%</div>
          </div>
          <q-linear-progress
            :value="progressValue"
            color="primary"
            track-color="grey-3"
            rounded
            size="10px"
            class="q-mb-xs"
          />
          <div class="text-caption text-grey-6">
            {{ t('customer.main.itemsCount', { passed, total: totalDefects }) }}
          </div>
        </q-card-section>
      </q-card>

      <!-- Workflow Stepper -->
      <q-card flat bordered class="info-card q-mb-md card-stagger card-stagger--d5">
        <q-card-section>
          <div class="workflow-row">
            <template v-for="(step, i) in workflowSteps" :key="i">
              <div class="wf-step">
                <div class="wf-circle" :class="step.status">
                  <q-icon :name="step.icon" size="16px" />
                </div>
                <div class="wf-label">{{ step.label }}</div>
              </div>
              <div
                v-if="i < workflowSteps.length - 1"
                class="wf-line"
                :class="step.status === 'done' ? 'done' : 'grey'"
              />
            </template>
          </div>
        </q-card-section>
      </q-card>

      <!-- Defect by Type Card -->
      <q-card flat bordered class="info-card q-mb-md card-stagger card-stagger--d6">
        <q-card-section>
          <div class="section-title q-mb-md">{{ t('customer.main.defectByType') }}</div>
          <div class="row items-center">
            <!-- SVG Donut (reactive) -->
            <div class="col-auto">
              <svg viewBox="0 0 100 100" width="95" height="95">
                <circle cx="50" cy="50" r="36" fill="none" stroke="#f0f0f0" stroke-width="14" />
                <circle
                  cx="50"
                  cy="50"
                  r="36"
                  fill="none"
                  stroke="#4CAF50"
                  stroke-width="14"
                  :stroke-dasharray="`${passedDash} ${circumference}`"
                  stroke-dashoffset="0"
                  transform="rotate(-90 50 50)"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="36"
                  fill="none"
                  stroke="#FF9800"
                  stroke-width="14"
                  :stroke-dasharray="`${inProgressDash} ${circumference}`"
                  :stroke-dashoffset="`-${passedDash}`"
                  transform="rotate(-90 50 50)"
                />
                <text
                  x="50"
                  y="55"
                  text-anchor="middle"
                  font-size="20"
                  font-weight="bold"
                  fill="#333"
                >
                  {{ totalDefects }}
                </text>
              </svg>
            </div>
            <!-- Legend -->
            <div class="col q-pl-md">
              <div class="row items-center justify-between q-mb-xs">
                <span class="row items-center no-wrap">
                  <q-icon name="circle" color="green" size="12px" class="q-mr-xs" />
                  <span class="text-caption">{{ t('customer.main.legendPassed') }}</span>
                </span>
                <span class="text-caption text-green text-weight-bold">{{ passed }}</span>
              </div>
              <div class="row items-center justify-between q-mb-xs">
                <span class="row items-center no-wrap">
                  <q-icon name="circle" color="orange" size="12px" class="q-mr-xs" />
                  <span class="text-caption">{{ t('customer.main.legendInProgress') }}</span>
                </span>
                <span class="text-caption text-orange text-weight-bold">{{ inProgress }}</span>
              </div>
              <q-separator class="q-my-xs" />
              <div class="row items-center justify-between">
                <span class="text-caption">{{ t('customer.main.legendTotal') }}</span>
                <span class="text-caption text-weight-bold">{{ totalDefects }}</span>
              </div>
            </div>
          </div>
          <!-- Job Type Chips -->
          <div class="row q-gutter-xs q-mt-md">
            <q-chip
              v-for="tag in jobTypes"
              :key="tag.label"
              dense
              outline
              color="grey-7"
              text-color="grey-8"
              class="text-caption"
            >
              {{ tag.label }} {{ tag.count }}
            </q-chip>
          </div>
        </q-card-section>
      </q-card>

      <!-- Latest Updates Card -->
      <q-card flat bordered class="info-card q-mb-xl card-stagger card-stagger--d6">
        <q-card-section>
          <div class="section-title q-mb-md">{{ t('customer.main.latestUpdates') }}</div>
          <q-list v-if="updates.length" dense>
            <q-item v-for="(item, i) in updates" :key="i" class="q-px-none q-py-sm">
              <q-item-section>
                <q-item-label class="text-body2">{{ item.title }}</q-item-label>
                <q-item-label caption class="text-grey-6">{{ item.sub }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-item-label caption class="text-grey-5">{{ item.date }}</q-item-label>
              </q-item-section>
            </q-item>
          </q-list>
          <div v-else class="text-body2 text-grey-6">{{ t('customer.main.noUpdates') }}</div>
        </q-card-section>
      </q-card>
    </div>
    <ReviewDialog
      v-model="dialog"
      :job-id="currentJobId"
      :round-id="latestRound?.roundId ?? null"
    />

    <!-- Export by Category Dialog -->
    <q-dialog
      v-model="showCategoryDialog"
      position="bottom"
      transition-show="sheet-in"
      transition-hide="sheet-out"
    >
      <q-card style="width: 100%; border-radius: 24px 24px 0 0; max-height: 85vh;" class="filter-sheet">
        <q-card-section class="q-pb-none">
          <div class="sheet-handle" />
        </q-card-section>
        <q-card-section class="row items-center q-pt-none q-pb-none">
          <div class="section-title">{{ t('customer.main.selectCategoryToExport') }}</div>
          <q-space />
          <q-btn icon="close" flat round dense v-close-popup />
        </q-card-section>

        <q-scroll-area style="height: calc(85vh - 160px);">
          <q-card-section class="q-pt-sm">
            <q-checkbox
              v-for="cat in availableCategories"
              :key="cat.categoryId"
              v-model="selectedCategoryIds"
              :val="cat.categoryId"
              :label="cat.name"
              class="full-width q-mb-sm"
            />
            <div v-if="!availableCategories.length" class="text-grey-6 text-caption">
              {{ t('customer.main.noCategoriesFound') }}
            </div>
          </q-card-section>
        </q-scroll-area>

        <q-card-actions class="q-px-md q-pb-md q-pt-sm" style="border-top: 1px solid #ebebeb;">
          <q-btn flat :label="t('customer.main.cancel')" color="grey-7" v-close-popup />
          <q-space />
          <q-btn
            unelevated
            icon="download"
            :label="t('customer.main.export')"
            color="primary"
            rounded
            :disable="!selectedCategoryIds.length"
            @click="confirmCategoryExport"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- PDF Report Preview Dialog -->
    <q-dialog
      v-model="showReportDialog"
      maximized
      transition-show="slide-up"
      transition-hide="slide-down"
      @hide="initialReportStatus = null"
    >
      <q-card class="bg-grey-3 column">
        <q-toolbar class="bg-white text-dark shadow-2 z-top">
          <q-btn flat round dense icon="close" v-close-popup />
          <q-toolbar-title class="text-weight-bold" style="font-size: 16px;">
            {{
              activeCategoryFilter.length
                ? t('customer.main.previewReportFiltered')
                : t('customer.main.previewReport')
            }}
          </q-toolbar-title>
          <q-btn
            v-if="!activeCategoryFilter.length && pdfReportRef?.canPrintInstead"
            flat
            dense
            no-caps
            color="primary"
            icon="print"
            class="q-mr-sm"
            :label="t('reports.defect.printInstead')"
            @click="pdfReportRef?.exportPdf(true)"
          />
          <!-- โหมดกรองตามหมวด: PDF ที่ cache คือฉบับเต็ม ต้องสร้างฝั่ง client ผ่านหน้าต่างพิมพ์เสมอ -->
          <q-btn
            v-if="activeCategoryFilter.length"
            unelevated
            color="primary"
            icon="download"
            :label="t('customer.main.downloadPdf')"
            @click="pdfReportRef?.exportPdf(true)"
          />
          <q-btn
            v-else
            unelevated
            color="primary"
            icon="download"
            :label="t('customer.main.downloadPdf')"
            :type="pdfReportRef?.reportUrl ? 'a' : 'button'"
            :href="pdfReportRef?.reportUrl ?? undefined"
            target="_blank"
            rel="noopener"
            :disable="!pdfReportRef?.reportUrl && !pdfReportRef?.canClientExport"
            :loading="pdfReportRef?.isGenerating"
            @click="!pdfReportRef?.reportUrl && pdfReportRef?.exportPdf(true)"
          />
        </q-toolbar>

        <q-card-section class="col q-pa-none" style="overflow-y: auto; overflow-x: hidden;">
          <DefectReport
            v-if="pdfRound"
            ref="pdfReportRef"
            :round="pdfRound"
            :defects="filteredPdfDefects"
            :summaryItems="pdfSummaryItems"
            :check-freshness="true"
            :initial-report-status="activeCategoryFilter.length ? null : initialReportStatus"
            :link-token="linkToken"
          />
        </q-card-section>
      </q-card>
    </q-dialog>

    <q-footer class="bg-white">
      <q-tabs :model-value="activeTab" @update:model-value="(tab) => router.push(`/app/${tab}`)">
        <q-tab name="overview" icon="home" :label="t('customer.main.tabOverview')" />
        <q-tab name="defect" icon="list_alt" :label="t('customer.main.tabDefectList')" />
        <q-tab name="report" icon="description" :label="t('customer.main.tabReport')" />
      </q-tabs>
    </q-footer>
  </q-page>
</template>

<script setup lang="ts">
import { useDefectSummary } from 'src/stores/useDefectSummary';
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { formatThaiAddress } from 'src/utils/thaiAddress';
import ReviewDialog from 'src/components/ReviewDialog.vue';
import DefectReport from 'src/components/DefectReport.vue';
import { useLinkAccess } from 'src/stores/useLinkAccess';
import { api } from 'src/boot/axios';
import type { InspectionRound, Defect, InspectionSummaryItem } from 'src/models';
import { createIconSpinner } from 'src/composables/useIconSpinner';
import { localizedName, useLocalizedField } from 'src/composables/useLocalizedField';

const overviewSpinner = createIconSpinner('search');

const { isCustomerViewOnly, hasLinkAccess, projectId, linkToken } = useLinkAccess();
const linkParams = computed(() =>
  linkToken.value ? { token: linkToken.value } : {},
);
const $q = useQuasar();
const { t, locale } = useI18n();
const { pickLocalized } = useLocalizedField();

// ── Defect summary จาก stores ──────────────────────────────────────────
const {
  totalDefects,
  inProgress,
  passed,
  jobTypes,
  progressValue,
  progressPercent,
  passedDash,
  inProgressDash,
  circumference,
  fetchSummary,
} = useDefectSummary();

const router = useRouter();
const route = useRoute();
const activeTab = computed(() => route.path.split('/').pop());
const dialog = ref(false);
function review() {
  dialog.value = true;
}

interface AddressResponse {
  houseNumber?: string;
  floor?: string;
  soi?: string;
  subDistrict?: string;
  district?: string;
  province?: string;
  postalCode?: string;
}

interface CustomerResponse {
  fullName?: string;
  phoneNumber?: string;
  email?: string;
}

interface JobResponse {
  jobId: number;
  projectName: string;
  projectNameEn?: string | null;
  usableArea: number;
  status: string;
  customer?: CustomerResponse;
  address?: AddressResponse;
  houseType?: { name?: string; nameEn?: string | null };
}

interface RoundResponse {
  roundId: number;
  roundNumber: number;
  status: string;
  inspectedAt?: string | null;
  submittedAt?: string | null;
}

const jobData = ref<JobResponse | null>(null);
const rounds = ref<RoundResponse[]>([]);

const canReview = computed(
  () => hasLinkAccess.value && isCustomerViewOnly.value && jobData.value?.status === 'Completed',
);

interface FieldRow {
  label: string;
  value: string;
  empty?: boolean;
  full?: boolean;
}

function getJobId(): number | null {
  // ลิงก์ลูกค้าที่ verify แล้วต้องยึด jobId จาก token เสมอ ห้ามให้ query string ทับ
  // (ป้องกันแก้ ?jobId= ใน URL แล้วดูข้อมูลงานอื่น) — fallback ไปที่ query เฉพาะตอนที่ไม่มี
  // link token เลย (เช่น staff ที่ login ปกติแล้วเปิดหน้านี้เพื่อ preview)
  if (hasLinkAccess.value) return projectId.value;
  const queryJobId = route.query.jobId;
  if (typeof queryJobId === 'string' && queryJobId) return Number(queryJobId);
  return projectId.value;
}

const currentJobId = computed(() => getJobId());

const projectFields = computed<FieldRow[]>(() => {
  const job = jobData.value;
  const address = job?.address;
  const location = address
    ? formatThaiAddress(address, { locale: locale.value, includeHouse: true })
    : '';

  return [
    { label: t('customer.main.fieldProjectNameTh'), value: job?.projectName || '-' },
    {
      label: t('customer.main.fieldProjectNameEn'),
      value: job?.projectNameEn || '–',
      empty: !job?.projectNameEn,
    },
    { label: t('customer.main.fieldLocation'), value: location || '-', full: true },
    {
      label: t('customer.main.fieldTypeFloor'),
      value:
        [
          pickLocalized(job?.houseType?.name, job?.houseType?.nameEn),
          address?.floor ? t('customer.main.floorUnit', { n: address.floor }) : '',
        ]
          .filter(Boolean)
          .join(' ') || '-',
    },
    {
      label: t('customer.main.fieldArea'),
      value: job ? t('customer.main.areaUnit', { n: job.usableArea }) : '-',
    },
    {
      label: t('customer.main.fieldInspectionDate'),
      value: latestRound.value?.inspectedAt ? formatDate(latestRound.value.inspectedAt) : '-',
    },
  ];
});

const customerFields = computed<FieldRow[]>(() => {
  const customer = jobData.value?.customer;
  return [
    { label: t('customer.main.fieldCustomerName'), value: customer?.fullName || '-' },
    { label: t('customer.main.fieldCoordinatorName'), value: '–', empty: true },
    { label: t('customer.main.fieldCustomerPhone'), value: customer?.phoneNumber || '-' },
    { label: t('customer.main.fieldCoordinatorPhone'), value: '–', empty: true },
    { label: t('customer.main.fieldCustomerEmail'), value: customer?.email || '-' },
  ];
});

const activeRounds = computed(() => rounds.value.filter((r) => r.status !== 'CANCELLED'));
const latestRound = computed(() => activeRounds.value[activeRounds.value.length - 1]);

// ── PDF Export ───────────────────────────────────────────────────────────
const pdfRound = ref<InspectionRound | null>(null);
const pdfDefects = ref<Defect[]>([]);
const pdfSummaryItems = ref<InspectionSummaryItem[]>([]);
const isLoadingExportAll = ref(false);
const isLoadingByCategory = ref(false);

const showReportDialog = ref(false);
const pdfReportRef = ref<InstanceType<typeof DefectReport> | null>(null);
const initialReportStatus = ref<{
  url: string | null;
  generatedAt?: string | null;
  isStale: boolean;
} | null>(null);

// [] = export ทั้งหมด, non-empty = export เฉพาะ categoryId ที่เลือก
const activeCategoryFilter = ref<number[]>([]);

const showCategoryDialog = ref(false);
const selectedCategoryIds = ref<number[]>([]);

const availableCategories = computed(() => {
  const map = new Map<number, string>();
  pdfDefects.value.forEach((d) =>
    d.subCategories?.forEach((sc) => {
      if (sc.category) map.set(sc.category.categoryId, localizedName(sc.category));
    }),
  );
  return [...map.entries()].map(([categoryId, name]) => ({ categoryId, name }));
});

const filteredPdfDefects = computed(() => {
  if (!activeCategoryFilter.value.length) return pdfDefects.value;
  return pdfDefects.value.filter((d) =>
    d.subCategories?.some(
      (sc) => sc.category && activeCategoryFilter.value.includes(sc.category.categoryId),
    ),
  );
});

async function ensurePdfDataLoaded(
  loadingRef: typeof isLoadingExportAll,
  { prefetchReport = false } = {},
) {
  const roundId = latestRound.value?.roundId;
  if (!roundId) {
    $q.notify({ type: 'warning', message: t('customer.main.noRoundData') });
    return false;
  }
  loadingRef.value = true;
  initialReportStatus.value = null;
  try {
    const [roundRes, defectsRes, summaryRes, reportStatus] = await Promise.all([
      api.get(`/inspection-rounds/${roundId}`, { params: linkParams.value }),
      api.get(`/defects/round/${roundId}`, { params: linkParams.value }),
      api.get(`/inspection-summary-items/round/${roundId}`, { params: linkParams.value }),
      prefetchReport
        ? api
            .get<{ url: string | null; generatedAt?: string | null; isStale: boolean }>(
              `/inspection-rounds/${roundId}/report`,
              { params: { lang: locale.value, ...linkParams.value } },
            )
            .then((res) => res.data)
            .catch(() => null)
        : Promise.resolve(null),
    ]);
    pdfRound.value = roundRes.data;
    pdfDefects.value = defectsRes.data;
    pdfSummaryItems.value = summaryRes.data;
    initialReportStatus.value = reportStatus;
    return true;
  } catch (e) {
    console.error(e);
    $q.notify({ color: 'negative', message: t('customer.main.fetchReportError') });
    return false;
  } finally {
    loadingRef.value = false;
  }
}

async function handleExportAll() {
  activeCategoryFilter.value = [];
  if (!(await ensurePdfDataLoaded(isLoadingExportAll, { prefetchReport: true }))) return;
  showReportDialog.value = true;
}

async function openCategoryDialog() {
  if (!(await ensurePdfDataLoaded(isLoadingByCategory))) return;
  selectedCategoryIds.value = [];
  showCategoryDialog.value = true;
}

function confirmCategoryExport() {
  activeCategoryFilter.value = [...selectedCategoryIds.value];
  showCategoryDialog.value = false;
  showReportDialog.value = true;
}

function formatDate(dateStr: string) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString(locale.value, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const workflowSteps = computed(() => {
  const round = latestRound.value;
  const nextRound = rounds.value.find((r) => r.roundNumber === (round?.roundNumber ?? 0) + 1);
  const isInspected = !!round?.inspectedAt;
  const isSubmitted = !!round?.submittedAt;
  const isRepairDone = totalDefects.value > 0 && passed.value === totalDefects.value;
  const isCompleted = jobData.value?.status === 'Completed';

  const steps = [
    {
      icon: 'search',
      label: t('customer.main.stepInspectRound', { round: round?.roundNumber ?? 1 }),
      status: isInspected ? 'done' : 'active',
    },
    {
      icon: 'description',
      label: t('customer.main.stepSubmitReport'),
      status: isSubmitted ? 'done' : isInspected ? 'active' : 'pending',
    },
    {
      icon: 'build',
      label: t('customer.main.stepRepair'),
      status: !isSubmitted ? 'pending' : isRepairDone ? 'done' : 'active',
    },
  ];

  if (nextRound || !isCompleted) {
    steps.push({
      icon: 'search',
      label: t('customer.main.stepInspectRound', { round: (round?.roundNumber ?? 1) + 1 }),
      status: nextRound?.inspectedAt ? 'done' : nextRound ? 'active' : 'pending',
    });
  }

  steps.push({
    icon: 'check_circle',
    label: t('customer.main.stepCompleted'),
    status: isCompleted ? 'done' : 'pending',
  });

  return steps;
});

interface ActivityLogResponse {
  activityId: number;
  type?: string;
  color: 'green' | 'orange' | 'blue' | 'purple';
  title: string;
  sub?: string | null;
  titleEn?: string | null;
  subEn?: string | null;
  createdAt: string;
}

const activityLogs = ref<ActivityLogResponse[]>([]);

const isLatestRoundUnderRevision = computed(() => {
  const round = latestRound.value;
  if (!round || round.status === 'APPROVED') return false;
  return activityLogs.value.some((log) => log.type === 'round_unapproved');
});

function formatUpdateDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return t('customer.main.today');
  if (diffDays === 1) return t('customer.main.yesterday');
  return date.toLocaleDateString(locale.value, { day: 'numeric', month: 'short' });
}

const updates = computed(() =>
  activityLogs.value.map((log) => ({
    color: log.color,
    // แถวเก่าที่ยังไม่มีฉบับอังกฤษจะ fallback เป็นไทย (pickLocalized)
    title: pickLocalized(log.title, log.titleEn),
    sub: pickLocalized(log.sub ?? '', log.subEn),
    date: formatUpdateDate(log.createdAt),
  })),
);

onMounted(async () => {
  const jobId = getJobId();
  if (!jobId) return;

  $q.loading.show({
    spinner: overviewSpinner,
    spinnerColor: 'primary',
    spinnerSize: 70,
    backgroundColor: 'white',
  });
  try {
    await loadOverview(jobId);
  } finally {
    $q.loading.hide();
  }
});

async function loadOverview(jobId: number) {
  const [jobRes, roundsRes, activityLogsRes] = await Promise.all([
    api.get<JobResponse>(`/inspection-jobs/${jobId}`, { params: linkParams.value }),
    api.get<RoundResponse[]>(`/daily-reports/${jobId}/rounds`, { params: linkParams.value }),
    api.get<ActivityLogResponse[]>(`/activity-logs/${jobId}`, { params: linkParams.value }),
  ]);
  jobData.value = jobRes.data;
  rounds.value = roundsRes.data;
  activityLogs.value = activityLogsRes.data;

  await fetchSummary(rounds.value, linkToken.value);
}
</script>

<style scoped>
.overview-page {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  max-width: 480px;
  margin: 0 auto;
  width: 100%;
}
@media (min-width: 768px) {
  .overview-page {
    max-width: 720px;
  }
}
@media (min-width: 1024px) {
  .overview-page {
    max-width: 1100px;
  }
}
@media (min-width: 1440px) {
  .overview-page {
    max-width: 1280px;
  }
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.download-btn {
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  transition: box-shadow 150ms var(--ease-out);
}
.download-btn:hover {
  box-shadow: 0 4px 14px rgba(25, 118, 210, 0.25);
}

.download-action {
  border-radius: 14px;
  padding: 14px 6px;
  min-height: 76px;
  transition: transform 100ms var(--ease-out), background-color 150ms var(--ease-out);
}
.download-action:active {
  transform: scale(0.97);
}
.download-action-label {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.3;
  white-space: normal;
  text-align: center;
}
.download-action--solid {
  background: var(--q-primary) !important;
  color: #ffffff !important;
}
.download-action--solid:hover {
  background: #1565c0 !important;
}
.download-action--outline {
  background: #ffffff !important;
  color: var(--q-primary) !important;
  border: 1.5px solid #d6e4f5;
}
.download-action--outline:hover {
  background: #f5f9ff !important;
}

.info-card {
  border-radius: 14px !important;
  background: #ffffff !important;
  border-color: #ebebeb !important;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.05),
    0 4px 10px rgba(0, 0, 0, 0.04) !important;
}

.card-stagger {
  animation: card-in 320ms var(--ease-out) both;
}
.card-stagger--d2 { animation-delay: 40ms; }
.card-stagger--d4 { animation-delay: 120ms; }
.card-stagger--d5 { animation-delay: 150ms; }
.card-stagger--d6 { animation-delay: 180ms; }

.stat-card-stagger {
  animation: card-in 320ms var(--ease-out) both;
}
.stat-card-stagger:nth-child(1) { animation-delay: 80ms; }
.stat-card-stagger:nth-child(2) { animation-delay: 100ms; }
.stat-card-stagger:nth-child(3) { animation-delay: 120ms; }

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .card-stagger,
  .stat-card-stagger {
    animation-duration: 0.01ms !important;
  }
}

.filter-sheet {
  box-shadow: 0 -8px 30px rgba(0, 0, 0, 0.12);
}
.sheet-handle {
  width: 36px;
  height: 4px;
  border-radius: 999px;
  background: #e0e0e0;
  margin: 0 auto;
}

.section-title {
  font-size: 15px;
  font-weight: 700;
  color: #212121;
}

.field-label {
  font-size: 11px;
  color: #9e9e9e;
  margin-bottom: 2px;
}

.field-value {
  font-size: 14px;
  font-weight: 600;
  color: #212121;
}

.stat-card {
  border-radius: 12px !important;
  background: #ffffff !important;
  border-color: #ebebeb !important;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.05),
    0 4px 10px rgba(0, 0, 0, 0.04) !important;
}

.stat-label {
  font-size: 10px;
  color: #9e9e9e;
  line-height: 1.3;
  margin-bottom: 4px;
}

.stat-number {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.1;
}

.workflow-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.wf-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 0 0 auto;
  width: 56px;
  text-align: center;
}

.wf-circle {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}

.wf-circle.done {
  background: #1976d2;
  color: #fff;
}
.wf-circle.active {
  background: #1976d2;
  color: #fff;
  opacity: 0.75;
}
.wf-circle.pending {
  background: #e0e0e0;
  color: #bdbdbd;
}

.wf-label {
  font-size: 9.5px;
  color: #555;
  line-height: 1.2;
  word-break: keep-all;
}

.wf-line {
  flex: 1;
  height: 2px;
  margin-top: 17px;
  min-width: 6px;
}

.wf-line.done {
  background: #1976d2;
}
.wf-line.grey {
  background: #e0e0e0;
}
</style>

<style>
/* Frosted-glass backdrop + spring-eased bottom sheet for the export dialog */
.q-dialog__backdrop {
  backdrop-filter: blur(6px) saturate(180%);
  -webkit-backdrop-filter: blur(6px) saturate(180%);
}

.q-transition--sheet-in-enter-active {
  transition: all 320ms cubic-bezier(0.32, 0.72, 0, 1);
}
.q-transition--sheet-in-enter-from {
  transform: translateY(100%);
  opacity: 0.6;
}
.q-transition--sheet-out-leave-active {
  transition: all 200ms cubic-bezier(0.32, 0.72, 0, 1);
}
.q-transition--sheet-out-leave-to {
  transform: translateY(100%);
  opacity: 0.6;
}

@media (prefers-reduced-motion: reduce) {
  .q-transition--sheet-in-enter-active,
  .q-transition--sheet-out-leave-active {
    transition-duration: 0.01ms !important;
  }
}
</style>
