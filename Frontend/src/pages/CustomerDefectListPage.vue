<template>
  <q-page class="defect-page bg-grey-1">

    <!-- Header label -->

    <div class="q-px-md q-pt-md q-pb-xl">

      <!-- Title -->
      <!-- <div class="text-h5 text-weight-bold text-center q-py-md">รายการ Defect</div> -->

      <!-- ===== Summary Stats ===== -->

  <q-card flat bordered class="summary-card q-mb-md">
        <q-card-section class="q-pa-sm">
          <div class="row q-col-gutter-xs">
            <div class="col-4 text-center stat-box">
              <q-icon name="meeting_room" color="grey-6" size="18px" />
              <div class="stat-label">{{ t('customer.defectList.roomCount') }}</div>
              <div class="stat-num tabular-nums">{{ summary.rooms }}</div>
            </div>
            <div class="col-4 text-center stat-box border-lr">
              <q-icon name="build" color="grey-6" size="18px" />
              <div class="stat-label">{{ t('customer.defectList.jobType') }}</div>
              <div class="stat-num tabular-nums">{{ summary.jobTypes }}</div>
            </div>
            <div class="col-4 text-center stat-box">
              <q-icon name="list_alt" color="grey-6" size="18px" />
              <div class="stat-label">{{ t('customer.defectList.totalItems') }}</div>
              <div class="stat-num tabular-nums">{{ summary.total }}</div>
            </div>
          </div>

          <q-separator class="q-my-sm" />

          <div class="row q-col-gutter-xs">
            <div class="col-6 text-center">
              <div class="row items-center justify-center q-gutter-xs">
                <q-icon name="check_circle" color="green" size="20px" />
                <span class="text-caption text-grey-7">{{ t('customer.defectList.passed') }}</span>
              </div>
              <div class="text-h6 text-green text-weight-bold tabular-nums">{{ summary.passed }}</div>
            </div>
            <div class="col-6 text-center">
              <div class="row items-center justify-center q-gutter-xs">
                <q-icon name="cancel" color="red" size="20px" />
                <span class="text-caption text-grey-7">{{ t('customer.defectList.failed') }}</span>
              </div>
              <div class="text-h6 text-red text-weight-bold tabular-nums">{{ summary.failed }}</div>
            </div>
          </div>
        </q-card-section>
      </q-card>

      <!-- ===== Search + Filter Row ===== -->
      <div class="row q-gutter-x-sm no-wrap items-center q-mb-md">
        <q-input
          v-model="searchQuery"
          dense
          borderless
          rounded
          :placeholder="t('customer.defectList.searchPlaceholder')"
          class="search-input col"
          hide-bottom-space
        >
          <template v-slot:prepend>
            <q-icon name="search" color="grey-7" />
          </template>
          <template v-slot:append v-if="searchQuery">
            <q-icon name="close" @click="searchQuery = ''" class="cursor-pointer" />
          </template>
        </q-input>

        <q-btn
          round
          unelevated
          :color="activeFilterCount > 0 ? 'primary' : 'white'"
          :text-color="activeFilterCount > 0 ? 'white' : 'primary'"
          icon="tune"
          style="height: 48px; width: 48px; min-height: 48px"
          @click="showFilter = true"
        >
          <q-badge
            v-if="activeFilterCount > 0"
            color="red"
            floating
            rounded
            style="top: 2px; right: 2px"
            >{{ activeFilterCount }}</q-badge
          >
        </q-btn>
      </div>

      <!-- ===== Defect List ===== -->
      <div class="section-title q-mb-sm">{{ t('customer.defectList.inspectionList') }}</div>

      <q-card
        v-for="item in defectItems"
        :key="item.defectId"
        flat
        bordered
        tabindex="0"
        role="button"
        class="defect-card q-mb-sm defect-item-stagger"
        v-ripple
        @click="router.push(`/customer/defect-detail/${item.defectId}`)"
        @keyup.enter="router.push(`/customer/defect-detail/${item.defectId}`)"
      >
        <div class="row no-wrap">
          <div class="defect-card-img">
            <q-img :src="thumbUrl(item.image, 600) ?? ''" loading="lazy" fit="cover" style="height: 100%; width: 100%" />
            <div class="img-caption">{{ item.location }}</div>
          </div>
          <div class="col defect-card-body">
            <div class="row justify-end q-mb-xs">
              <q-badge
                :color="item.isPassed ? 'green-2' : 'red-2'"
                :text-color="item.isPassed ? 'green-8' : 'red-8'"
                class="status-badge"
              >{{ item.status }}</q-badge>
            </div>
            <div class="field-label">{{ t('customer.defectList.jobType') }}</div>
            <div class="field-value q-mb-xs">{{ item.jobType }}</div>
            <div class="field-label">{{ t('customer.defectList.itemsLabel') }}</div>
            <div class="row q-gutter-xs q-mt-xs">
              <q-chip v-for="tag in item.tags" :key="tag" dense color="blue-1" text-color="primary" class="text-weight-bold" size="sm">{{ tag }}</q-chip>
            </div>
            <template v-if="item.description">
              <div class="field-label q-mt-sm">{{ t('customer.defectList.noteLabel') }}</div>
              <div class="text-body2 text-grey-8">{{ item.description }}</div>
            </template>
            <!-- Plan Position Button -->
            <div v-if="item.planId" class="q-mt-sm">
              <q-btn
                unelevated
                dense
                no-caps
                size="sm"
                icon="place"
                :label="t('components.planPosition.viewButton')"
                class="plan-position-pill"
                @click.stop="openPlanPosition(item)"
              />
            </div>
          </div>
        </div>
      </q-card>

    </div>

    <!-- ===== Filter Dialog ===== -->
    <q-dialog
      v-model="showFilter"
      position="bottom"
      transition-show="sheet-in"
      transition-hide="sheet-out"
    >
      <q-card
        style="width: 100%; max-width: 600px; max-height: 85vh; border-radius: 28px 28px 0 0"
        class="q-pa-lg"
      >
        <div class="sheet-handle" />
        <div class="row items-center justify-between q-mb-lg">
          <div class="text-h6 text-weight-bold text-dark">{{ t('customer.defectList.filter') }}</div>
          <div class="row items-center">
            <q-btn
              v-if="activeFilterCount > 0"
              flat
              dense
              color="negative"
              :label="t('customer.defectList.clearAll')"
              class="q-mr-sm"
              @click="resetFilter"
            />
            <q-btn flat round dense icon="close" color="grey-6" v-close-popup />
          </div>
        </div>

        <div class="filter-scroll">
          <div class="text-weight-medium text-grey-8 q-mb-sm" style="font-size: 14px">{{ t('customer.defectList.sortLabel') }}</div>
          <div class="row q-gutter-sm q-mb-lg">
            <q-btn
              unelevated
              rounded
              no-caps
              :color="sortOrder === 'newest' ? 'primary' : 'grey-2'"
              :text-color="sortOrder === 'newest' ? 'white' : 'grey-8'"
              class="sort-toggle-btn"
              @click="sortOrder = sortOrder === 'newest' ? '' : 'newest'"
            >
              <span class="text-weight-medium q-px-sm">{{ t('customer.defectList.sortNewestFirst') }}</span>
            </q-btn>
            <q-btn
              unelevated
              rounded
              no-caps
              :color="sortOrder === 'oldest' ? 'primary' : 'grey-2'"
              :text-color="sortOrder === 'oldest' ? 'white' : 'grey-8'"
              class="sort-toggle-btn"
              @click="sortOrder = sortOrder === 'oldest' ? '' : 'oldest'"
            >
              <span class="text-weight-medium q-px-sm">{{ t('customer.defectList.sortOldestFirst') }}</span>
            </q-btn>
          </div>

          <div class="text-weight-medium text-grey-8 q-mb-sm" style="font-size: 14px">{{ t('customer.defectList.severityType') }}</div>
          <FilterChipGroup :options="filterSeverities" v-model="selectedSeverities" class="q-mb-lg" />

          <div class="text-weight-medium text-grey-8 q-mb-sm" style="font-size: 14px">{{ t('customer.defectList.status') }}</div>
          <FilterChipGroup :options="filterStatuses" v-model="selectedStatuses" class="q-mb-lg" />

          <div class="text-weight-medium text-grey-8 q-mb-sm" style="font-size: 14px">{{ t('customer.defectList.floorType') }}</div>
          <FilterChipGroup :options="filterFloors" v-model="selectedFloors" class="q-mb-xl" />

          <div class="text-weight-medium text-grey-8 q-mb-sm" style="font-size: 14px">{{ t('customer.defectList.planPositionLabel') }}</div>
          <FilterChipGroup :options="filterPlanPosition" v-model="selectedPlanPosition" class="q-mb-xl" />

          <div class="text-weight-medium text-grey-8 q-mb-sm" style="font-size: 14px">{{ t('customer.defectList.roomType') }}</div>
          <div class="row q-gutter-sm q-mb-lg">
            <q-btn
              unelevated
              rounded
              no-caps
              :color="selectedRooms.length === 0 ? 'primary' : 'grey-2'"
              :text-color="selectedRooms.length === 0 ? 'white' : 'grey-8'"
              class="filter-chip-btn"
              @click="selectedRooms = []"
            >
              <span class="text-weight-medium q-px-sm">{{ t('stores.defectList.all') }}</span>
            </q-btn>
            <q-btn
              v-for="opt in filterRoomOptions"
              :key="opt.value"
              unelevated
              rounded
              no-caps
              :color="selectedRooms.includes(opt.value) ? 'primary' : 'grey-2'"
              :text-color="selectedRooms.includes(opt.value) ? 'white' : 'grey-8'"
              class="filter-chip-btn"
              @click="toggleRoomFilter(opt.value)"
            >
              <span class="text-weight-medium q-px-sm">{{ opt.label }}</span>
            </q-btn>
          </div>

          <div class="text-weight-medium text-grey-8 q-mb-sm" style="font-size: 14px">{{ t('customer.defectList.jobType') }}</div>
          <FilterChipGroup :options="filterJobTypes" v-model="selectedJobTypes" class="q-mb-lg" />
        </div>

        <q-btn
          unelevated
          rounded
          color="primary"
          :label="t('customer.defectList.search')"
          class="full-width text-weight-bold"
          style="height: 48px; font-size: 16px"
          @click="applyFilter"
          v-close-popup
        />
      </q-card>
    </q-dialog>

    <!-- ===== Dialog ดูตำแหน่งในแปลน (Read-only) ===== -->
    <PlanPositionDialog
      v-model="showPlanDialog"
      :job-id="activeDefect?.jobId ?? getJobId()"
      :initial-plan-id="activeDefect?.planId ?? null"
      :initial-x="activeDefect?.planX ?? null"
      :initial-y="activeDefect?.planY ?? null"
      :initial-zone="activeDefect?.locationZone ?? null"
      readonly
    />

    <!-- ===== Bottom Tab Bar ===== -->
    <q-footer class="bg-white">
      <q-tabs :model-value="activeTab"
      @update:model-value="(tab) => router.push(`/app/${tab}`)">
        <q-tab name="overview"  icon="home"        :label="t('customer.defectList.tabOverview')" />
        <q-tab name="defect"    icon="list_alt"    :label="t('customer.defectList.tabDefectList')" />
        <q-tab name="report"    icon="description" :label="t('customer.defectList.tabReport')" />
      </q-tabs>
    </q-footer>

  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import FilterChipGroup from 'src/components/FilterChipGroup.vue'
import PlanPositionDialog from 'src/components/PlanPositionDialog.vue'
import { useDefectList, type DefectItem } from 'src/stores/useDefectlist'
import { useLinkAccess } from 'src/stores/useLinkAccess'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { createIconSpinner } from 'src/composables/useIconSpinner'
import { thumbUrl } from 'src/utils/thumb'

const $q = useQuasar()
const showPlanDialog = ref(false)
const activeDefect = ref<DefectItem | null>(null)

function openPlanPosition(defect: DefectItem) {
  activeDefect.value = defect
  showPlanDialog.value = true
}
const defectSpinner = createIconSpinner('assignment')

const { t } = useI18n()
const showFilter = ref(false)

const router    = useRouter()
const route     = useRoute()
const activeTab = computed(() => route.path.split('/').pop())
const { hasLinkAccess, projectId, linkToken } = useLinkAccess()

const {
  summary,
  defectItems,
  filterRoomOptions,
  filterFloors,
  filterPlanPosition,
  filterJobTypes,
  filterSeverities,
  filterStatuses,
  searchQuery,
  selectedRooms,
  selectedFloors,
  selectedPlanPosition,
  selectedJobTypes,
  selectedSeverities,
  selectedStatuses,
  sortOrder,
  resetFilter,
  applyFilter,
  fetchDefects,
} = useDefectList()

const activeFilterCount = computed(() => {
  let count = 0
  if (selectedRooms.value.length > 0) count++
  if (selectedFloors.value.length > 0) count++
  if (selectedPlanPosition.value.length > 0) count++
  if (selectedJobTypes.value.length > 0) count++
  if (selectedSeverities.value.length > 0) count++
  if (selectedStatuses.value.length > 0) count++
  if (sortOrder.value) count++
  return count
})

function toggleRoomFilter(spaceKey: string) {
  const idx = selectedRooms.value.indexOf(spaceKey)
  if (idx >= 0) {
    selectedRooms.value = selectedRooms.value.filter((k) => k !== spaceKey)
  } else {
    selectedRooms.value = [...selectedRooms.value, spaceKey]
  }
}

function getJobId(): number | null {
  if (hasLinkAccess.value) return projectId.value
  const queryJobId = route.query.jobId
  if (typeof queryJobId === 'string' && queryJobId) return Number(queryJobId)
  return projectId.value
}

onMounted(async () => {
  const jobId = getJobId()
  if (!jobId) return
  $q.loading.show({
    spinner: defectSpinner,
    spinnerColor: 'primary',
    spinnerSize: 70,
    backgroundColor: 'white',
  })
  try {
    await fetchDefects(jobId, linkToken.value)
  } finally {
    $q.loading.hide()
  }
})
</script>

<style scoped lang="scss" src="./CustomerDefectListPage.scss" />

<style>
/* Frosted-glass backdrop + spring-eased bottom sheet for the filter dialog */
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
