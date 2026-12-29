<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="(val) => emit('update:modelValue', val)"
    maximized
    transition-show="slide-up"
    transition-hide="slide-down"
  >
    <q-card flat class="column no-wrap bg-white" style="height: 100dvh">
      <!-- Top Header -->
      <q-toolbar class="bg-white text-dark col-auto q-px-md plan-toolbar">
        <q-btn
          flat
          round
          dense
          icon="close"
          color="grey-7"
          @click="closeDialog"
        />
        <q-toolbar-title class="text-subtitle1 text-weight-bold row items-center q-gutter-x-xs">
          <q-icon name="place" color="primary" size="22px" />
          <span>{{ readonly ? t('components.planPosition.viewTitle') : t('components.planPosition.editTitle') }}</span>
        </q-toolbar-title>
        <q-btn
          v-if="plans.length > 0 && !readonly"
          unelevated
          rounded
          dense
          no-caps
          color="blue-1"
          text-color="primary"
          icon="add_photo_alternate"
          :label="t('components.planPosition.addPlanButton')"
          class="q-px-md add-plan-btn"
          @click="showUploadSection = !showUploadSection"
        />
      </q-toolbar>

      <!-- Loading State -->
      <div v-if="isLoadingPlans" class="col flex flex-center bg-white plan-loading-state">
        <IconBounceSpinner icon="photo_size_select_actual" color="primary" size="56px" />
      </div>

      <!-- Main Content -->
      <div v-else class="col column no-wrap overflow-hidden">
        <!-- If plans exist -->
        <template v-if="plans.length > 0 && !showUploadSection">
          <!-- Interactive Plan Viewer Area -->
          <div ref="viewerAreaRef" class="col relative-position flex flex-center plan-viewer-bg overflow-hidden q-pa-sm">
            <div
              v-if="activePlan"
              class="relative-position plan-canvas-wrapper"
              :class="{ 'is-panning': isPanning, 'is-readonly': readonly }"
              :style="canvasTransformStyle"
              @pointerdown="onPointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="onPointerCancel"
              @wheel="onWheel"
            >
              <img
                ref="imageRef"
                :src="formatImageUrl(activePlan.imageUrl)"
                :alt="t('components.planPosition.planImageAlt')"
                class="plan-image rounded-borders"
                :style="planImageStyle"
                draggable="false"
                @load="onImageLoad"
                @dragstart.prevent
              />

              <!-- Pin Marker (only shown on the currently pinned plan) -->
              <div
                v-if="currentPlanId === activePlan.planId && currentPinX !== null && currentPinY !== null"
                class="pin-marker"
                :style="{ left: `${currentPinX}%`, top: `${currentPinY}%` }"
              >
                <div class="pin-pulse" />
                <div class="pin-core">
                  <q-icon name="place" size="28px" color="negative" class="pin-icon" />
                </div>
              </div>
            </div>

            <!-- Hint overlay -->
            <div class="absolute-top row justify-center q-mt-sm pointer-events-none plan-hint-row">
              <div class="plan-hint-chip row items-center no-wrap">
                <q-icon name="place" size="14px" class="q-mr-xs text-negative" />
                <span v-if="readonly">
                  {{ currentPinX !== null ? t('components.planPosition.pinPositionLabel', { x: currentPinX, y: currentPinY }) : t('components.planPosition.noPinYet') }}
                </span>
                <span v-else>
                  {{ currentPinX !== null ? t('components.planPosition.coordinatesMoveHint', { x: currentPinX, y: currentPinY }) : t('components.planPosition.tapToPinHint') }}
                </span>
              </div>
            </div>

            <!-- Reset Zoom Button -->
            <q-btn
              v-if="scale > 1.01"
              unelevated
              round
              dense
              color="dark"
              text-color="white"
              icon="zoom_out_map"
              class="zoom-reset-btn"
              @click="resetZoom"
            >
              <q-tooltip>{{ t('components.planPosition.resetZoomTooltip') }}</q-tooltip>
            </q-btn>
          </div>

          <!-- แปลนเก่าที่ไม่มีชั้น: บอกไว้ให้รู้ (แปลนใหม่ได้ชั้นตามลำดับอัตโนมัติ จึงไม่มี dropdown เปลี่ยนชั้น) -->
          <div v-if="activePlan && !readonly && !activePlan.floor" class="bg-white col-auto dialog-inset q-pt-sm">
            <div class="text-caption text-grey-7">
              {{ planDisplayName(activePlan) }} · {{ t('components.planPosition.noFloor') }}
            </div>
          </div>

          <!-- Plan Thumbnail Slider -->
          <div class="bg-white q-py-sm col-auto plan-slider-shell">
            <div class="dialog-inset">
              <div ref="sliderRef" class="plan-slider" role="tablist" :aria-label="t('components.planPosition.planSelectorLabel')">
                <button
                  v-for="plan in plans"
                  :key="plan.planId"
                  type="button"
                  role="tab"
                  class="plan-thumb-btn"
                  :class="{ 'is-active': activePlan?.planId === plan.planId }"
                  :aria-selected="activePlan?.planId === plan.planId"
                  @click="(e) => selectPlan(plan, e)"
                >
                  <span class="plan-thumb-frame">
                    <img
                      :src="thumbUrl(plan.imageUrl) ?? formatImageUrl(plan.imageUrl)"
                      :alt="planDisplayName(plan)"
                      loading="lazy"
                      class="plan-thumb-img"
                    />
                    <span
                      v-if="currentPlanId === plan.planId && currentPinX !== null"
                      class="plan-thumb-pin-dot"
                    />
                    <span class="plan-thumb-scrim" />
                    <span class="plan-thumb-label">
                      {{ planDisplayName(plan) }}
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </template>

        <!-- If NO plans exist OR user clicks "+ เพิ่มแปลน" -->
        <div v-else class="col column overflow-y-auto q-pa-md bg-white">
          <div class="dialog-inset-narrow">
            <div class="column items-center q-my-md">
              <div class="text-h6 text-weight-bold text-dark text-center">
                {{ t('components.planPosition.uploadPlanTitle') }}
              </div>
            </div>

            <!-- Choice 1: Upload Plan -->
            <q-card flat bordered class="q-pa-md q-my-sm upload-card">
              <!-- New Plan Form -->
              <div class="column q-gutter-y-sm">
                <!-- รูปที่เลือก/ถ่ายแล้วแต่ยังไม่บันทึก — ตั้งชื่อแต่ละรูปได้ก่อนกดบันทึก -->
                <div v-for="(item, idx) in pendingPlans" :key="item.id" class="row no-wrap items-start q-gutter-x-sm pending-plan-row">
                  <img :src="item.previewUrl" :alt="t('components.planPosition.planImageAlt')" class="pending-plan-thumb" />
                  <!-- ชั้นตายตัวตามลำดับ (รูปแรก = ชั้น 1, ถัดไป = ชั้น 2 ...) ไม่ต้องเลือกเอง -->
                  <div class="col column justify-center pending-plan-floor">
                    <div class="text-body2 text-weight-medium">{{ pendingPlanName(item) }}</div>
                    <div v-if="item.error" class="text-caption text-negative" role="alert">{{ item.error }}</div>
                  </div>
                  <q-btn
                    flat
                    round
                    dense
                    color="grey-7"
                    icon="close"
                    :disable="isUploadingPlan"
                    :aria-label="t('components.planPosition.removePendingPlan')"
                    @click="removePendingPlan(idx)"
                  />
                </div>

                <div class="text-caption text-center" :class="canAddPendingPlan ? 'text-primary' : 'text-grey-7'">
                  {{
                    nextPendingFloor
                      ? t('components.planPosition.nextPlanFloorHint', { floor: nextPendingFloor.label })
                      : t('components.planPosition.allFloorsHavePlans')
                  }}
                </div>

                <!-- Action buttons to capture / select photo -->
                <div class="row q-gutter-sm q-mt-xs photo-action-row">
                  <q-btn
                    unelevated
                    rounded
                    no-caps
                    color="primary"
                    icon="photo_camera"
                    :label="t('components.planPosition.takePhotoButton')"
                    class="col action-pill"
                    :disable="isUploadingPlan || !canAddPendingPlan"
                    @click="triggerCamera"
                  />
                  <q-btn
                    outline
                    rounded
                    no-caps
                    color="primary"
                    icon="photo_library"
                    :label="t('components.planPosition.chooseFromGalleryButton')"
                    class="col action-pill"
                    :disable="isUploadingPlan || !canAddPendingPlan"
                    @click="triggerGallery"
                  />
                </div>

                <q-btn
                  v-if="pendingPlans.length > 0"
                  unelevated
                  rounded
                  no-caps
                  color="primary"
                  icon="check"
                  :label="t('components.planPosition.savePlansButton', { count: pendingPlans.length })"
                  class="action-pill text-weight-bold"
                  :loading="isUploadingPlan"
                  :disable="pendingPlans.some((p) => p.floorId === null)"
                  @click="savePendingPlans"
                />
                <div v-else class="text-caption text-grey-6 text-center">
                  {{ t('components.planPosition.pendingPlansHint') }}
                </div>

                <!-- Hidden inputs -->
                <input
                  ref="cameraInput"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style="display: none"
                  @change="onPlanFileSelected"
                />
                <input
                  ref="galleryInput"
                  type="file"
                  accept="image/*"
                  multiple
                  style="display: none"
                  @change="onPlanFileSelected"
                />
              </div>
            </q-card>

            <div v-if="plans.length > 0" class="row justify-center q-mt-sm">
              <q-btn
                flat
                rounded
                no-caps
                color="grey-8"
                :label="t('components.planPosition.backToExistingPlansButton')"
                icon="arrow_back"
                @click="showUploadSection = false"
              />
            </div>
          </div>
        </div>

        <!-- Location Zone Section -->
        <div v-if="!readonly" class="bg-white q-py-sm col-auto border-top">
          <div class="dialog-inset q-px-md">
            <div class="row items-center justify-between q-mb-xs">
              <div class="text-caption text-weight-bold text-grey-8 row items-center q-gutter-x-xs">
                <q-icon name="label" size="16px" color="primary" />
                <span>{{ t('components.planPosition.zoneLabel') }}</span>
              </div>
              <q-btn
                v-if="locationZone"
                flat
                dense
                round
                size="xs"
                color="grey-6"
                icon="close"
                @click="locationZone = ''"
              />
            </div>

            <!-- Preset Zone Chips -->
            <div class="row no-wrap q-gutter-x-xs overflow-auto q-py-xs zone-chip-row">
              <q-chip
                v-for="zone in presetZones"
                :key="zone"
                clickable
                dense
                :color="locationZone === zone ? 'primary' : 'grey-2'"
                :text-color="locationZone === zone ? 'white' : 'dark'"
                class="zone-chip"
                @click="selectPresetZone(zone)"
              >
                {{ zone }}
              </q-chip>
            </div>

            <!-- Custom Zone Text Input -->
            <q-input
              outlined
              dense
              v-model="locationZone"
              class="custom-input q-mt-xs"
              :placeholder="t('components.planPosition.zonePlaceholder')"
            />
          </div>
        </div>
        <div v-else-if="locationZone" class="bg-white q-py-sm col-auto border-top">
          <div class="dialog-inset q-px-md row items-center q-gutter-x-sm">
            <q-icon name="label" size="18px" color="primary" />
            <span class="text-caption text-weight-bold text-grey-8">{{ t('components.planPosition.zoneReadonlyLabel') }}</span>
            <q-badge color="info" class="text-caption q-px-sm zone-readonly-badge">{{ locationZone }}</q-badge>
          </div>
        </div>

        <!-- Footer Actions -->
        <div v-if="!readonly" class="bg-white q-py-sm col-auto border-top">
          <div class="dialog-inset q-px-md row items-center justify-between wrap q-gutter-y-sm footer-actions-row">
            <q-btn
              flat
              rounded
              no-caps
              color="negative"
              icon="clear"
              :label="t('components.planPosition.clearPinButton')"
              :disable="currentPinX === null && currentPlanId === null"
              @click="handleClearPin"
            />

            <div class="row q-gutter-x-sm">
              <q-btn
                flat
                rounded
                no-caps
                color="grey-7"
                :label="t('components.planPosition.cancelButton')"
                @click="closeDialog"
              />
              <q-btn
                unelevated
                no-caps
                color="primary"
                icon="check"
                :label="t('components.planPosition.confirmPositionButton')"
                class="confirm-btn text-weight-bold"
                @click="handleConfirm"
              />
            </div>
          </div>
        </div>
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { api } from 'src/boot/axios';
import IconBounceSpinner from 'src/components/IconBounceSpinner.vue';
import { isFloorTakenError, isMainPlan, nextPlanFloor, planDisplayName } from 'src/composables/usePlanFloors';
import { useInspectionStore } from 'src/stores/useInspection';
import type { HousePlan } from 'src/models';
import { thumbUrl } from 'src/utils/thumb';
import { planNameFor, type PlanLayout } from 'src/utils/planNames';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    jobId?: number | null;
    selectedFloorId?: number | null;
    initialPlanId?: number | null;
    initialX?: number | null;
    initialY?: number | null;
    initialZone?: string | null;
    readonly?: boolean;
    // แบบแปลนของประเภทบ้าน (UNIT = ห้องชุด) ใช้ตั้งชื่อแปลนที่รออัปโหลด ผู้เรียกที่ไม่รู้ให้เป็น FLOORS
    layout?: PlanLayout;
  }>(),
  {
    readonly: false,
    layout: 'FLOORS',
  },
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (
    e: 'save',
    data: {
      planId: number | null;
      planX: number | null;
      planY: number | null;
      locationZone: string | null;
    },
  ): void;
}>();

const $q = useQuasar();
const { t, locale } = useI18n();

// ── State ─────────────────────────────────────────────────────
const isLoadingPlans = ref(false);
const isUploadingPlan = ref(false);
const showUploadSection = ref(false);
const plans = ref<HousePlan[]>([]);
const activePlan = ref<HousePlan | null>(null);
const sliderRef = ref<HTMLElement | null>(null);

function scrollActiveThumbIntoView() {
  requestAnimationFrame(() => {
    const el = sliderRef.value?.querySelector<HTMLElement>('.plan-thumb-btn.is-active');
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  });
}

const currentPlanId = ref<number | null>(null);
const currentPinX = ref<number | null>(null);
const currentPinY = ref<number | null>(null);
const locationZone = ref<string>('');

interface PendingPlan {
  id: number;
  file: File;
  previewUrl: string;
  floorId: number | null;
  error?: string | null;
}
const pendingPlans = ref<PendingPlan[]>([]);
let nextPendingId = 0;

// ── Floors (แปลน 1 ใบต่อ 1 ชั้นต่องาน, เรียงชั้นตายตัว) ───────────────
const inspectionStore = useInspectionStore();

const asFloorUse = (floorId: number | null) => ({ floor: floorId === null ? null : { floorId } });
// ชั้นถัดไปที่รูปใหม่จะได้: ชั้นมาตรฐานที่ว่างต่ำสุด นับทั้งแปลนที่บันทึกแล้วและที่รอบันทึก
const nextPendingFloor = computed(() =>
  nextPlanFloor(inspectionStore.floorOptions, [
    ...plans.value,
    ...pendingPlans.value.map((p) => asFloorUse(p.floorId)),
  ]),
);
const canAddPendingPlan = computed(() => nextPendingFloor.value !== null);

// กำหนดชั้นให้รูปที่รอบันทึกใหม่ทั้งหมดตามลำดับ (เรียกหลังเพิ่ม/ลบรูป) เติมชั้นที่ว่างต่ำสุดก่อน
const assignPendingFloors = () => {
  const assigned: { floor: { floorId: number } | null }[] = [];
  for (const item of pendingPlans.value) {
    const floor = nextPlanFloor(inspectionStore.floorOptions, [...plans.value, ...assigned]);
    item.floorId = floor?.value ?? null;
    assigned.push(asFloorUse(item.floorId));
  }
};

// ชื่อเดียวกับที่ backend จะตั้งให้ (แปลนหลักเท่านั้น, งานห้องชุดได้ "แปลนห้องชุด")
const pendingPlanName = (item: PendingPlan) => {
  const floor = inspectionStore.floorOptions.find((o) => o.value === item.floorId);
  return floor
    ? planNameFor({ label: floor.label }, { section: 'MAIN', layout: props.layout, locale: locale.value })
    : t('components.planPosition.allFloorsHavePlans');
};
const imageRef = ref<HTMLImageElement | null>(null);
const cameraInput = ref<HTMLInputElement | null>(null);
const galleryInput = ref<HTMLInputElement | null>(null);

// ── Viewer area sizing ────────────────────────────────────────
// วัดพื้นที่จริงที่เหลือให้รูปแปลนด้วย ResizeObserver แทนการพึ่ง CSS
// max-height:100% เพราะ .plan-canvas-wrapper เป็น inline-block ที่ห่อขนาดตามรูป
// (ไม่ใช่กล่องที่มี height แน่นอน) ทำให้ % ไม่ resolve ตาม spec แบบเชื่อถือได้ในทุกเบราว์เซอร์ —
// ผลคือบนจอคอมพิวเตอร์รูปขยายจนทับ label ของ thumbnail/โซนด้านล่าง ต้องวัดจริงด้วย JS แทน
const viewerAreaRef = ref<HTMLElement | null>(null);
const viewerAreaHeight = ref<number | null>(null);
let viewerResizeObserver: ResizeObserver | null = null;

watch(viewerAreaRef, (el) => {
  viewerResizeObserver?.disconnect();
  if (!el) return;
  viewerResizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry) viewerAreaHeight.value = entry.contentRect.height;
  });
  viewerResizeObserver.observe(el);
});

onBeforeUnmount(() => {
  viewerResizeObserver?.disconnect();
  clearPendingPlans();
});

watch(
  () => props.modelValue,
  (open) => {
    if (!open) clearPendingPlans();
  },
);

const planImageStyle = computed(() =>
  viewerAreaHeight.value ? { maxHeight: `${viewerAreaHeight.value}px` } : {},
);

// ── Zoom & Pan (view-only gesture — never changes the saved image, only how it's displayed) ──
const MIN_SCALE = 1;
const MAX_SCALE = 4;
const scale = ref(1);
const offsetX = ref(0);
const offsetY = ref(0);
const isPanning = ref(false);

const canvasTransformStyle = computed(() => ({
  transform: `translate(${offsetX.value}px, ${offsetY.value}px) scale(${scale.value})`,
}));

// Pointer gesture bookkeeping — plain vars, not refs: only read/written inside handlers, never rendered
const activePointers = new Map<number, { x: number; y: number }>();
let dragStart: { x: number; y: number; offsetX: number; offsetY: number } | null = null;
let pinchStartDistance = 0;
let pinchStartScale = 1;
let pointerMoved = 0;
let hadMultiTouch = false;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function pointerDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clampOffset() {
  const img = imageRef.value;
  if (!img) return;
  const maxX = (img.offsetWidth * (scale.value - 1)) / 2;
  const maxY = (img.offsetHeight * (scale.value - 1)) / 2;
  offsetX.value = clamp(offsetX.value, -maxX, maxX);
  offsetY.value = clamp(offsetY.value, -maxY, maxY);
}

function applyZoom(nextScale: number) {
  scale.value = clamp(nextScale, MIN_SCALE, MAX_SCALE);
  if (scale.value === MIN_SCALE) {
    offsetX.value = 0;
    offsetY.value = 0;
  } else {
    clampOffset();
  }
}

function resetZoom() {
  scale.value = 1;
  offsetX.value = 0;
  offsetY.value = 0;
}

function onWheel(e: WheelEvent) {
  if (!activePlan.value) return;
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
  applyZoom(scale.value * factor);
}

function onPointerDown(e: PointerEvent) {
  (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 1) {
    pointerMoved = 0;
    hadMultiTouch = false;
    dragStart = { x: e.clientX, y: e.clientY, offsetX: offsetX.value, offsetY: offsetY.value };
  } else if (activePointers.size === 2) {
    hadMultiTouch = true;
    const [a, b] = Array.from(activePointers.values());
    pinchStartDistance = a && b ? pointerDistance(a, b) : 0;
    pinchStartScale = scale.value;
    dragStart = null;
  }
}

function onPointerMove(e: PointerEvent) {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 2) {
    const [a, b] = Array.from(activePointers.values());
    if (a && b && pinchStartDistance > 0) {
      const ratio = pointerDistance(a, b) / pinchStartDistance;
      applyZoom(pinchStartScale * ratio);
    }
    return;
  }

  if (dragStart) {
    isPanning.value = true;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    pointerMoved = Math.max(pointerMoved, Math.hypot(dx, dy));
    offsetX.value = dragStart.offsetX + dx;
    offsetY.value = dragStart.offsetY + dy;
    clampOffset();
  }
}

function endPointer(e: PointerEvent, allowTap: boolean) {
  activePointers.delete(e.pointerId);
  pinchStartDistance = 0;

  if (activePointers.size === 1) {
    // dropped from pinch (2 fingers) back to a single finger — restart the pan baseline from here
    const [remaining] = Array.from(activePointers.values());
    if (remaining) {
      dragStart = { x: remaining.x, y: remaining.y, offsetX: offsetX.value, offsetY: offsetY.value };
    }
    return;
  }

  if (activePointers.size === 0) {
    isPanning.value = false;
    dragStart = null;
    if (allowTap && !hadMultiTouch && pointerMoved < 8) {
      placePinAt(e.clientX, e.clientY);
    }
  }
}

function onPointerUp(e: PointerEvent) {
  endPointer(e, true);
}

function onPointerCancel(e: PointerEvent) {
  endPointer(e, false);
}

const presetZones = computed(() => [
  t('components.planPosition.zoneDoorWall'),
  t('components.planPosition.zoneWindowWall'),
  t('components.planPosition.zoneCeiling'),
  t('components.planPosition.zoneFloor'),
  t('components.planPosition.zoneBalconyWall'),
  t('components.planPosition.zoneBehindDoor'),
  t('components.planPosition.zoneUnderSink'),
  t('components.planPosition.zoneStructuralColumn'),
]);

// ── Helpers ───────────────────────────────────────────────────
const formatImageUrl = (url: string) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
  return `${baseUrl}${url}`;
};

// ── Plan Loading ──────────────────────────────────────────────
const fetchPlans = async () => {
  if (!props.jobId) return;
  isLoadingPlans.value = true;
  try {
    const { data } = await api.get<HousePlan[]>(`/jobs/${props.jobId}/house-plans`);
    plans.value = data;

    // Auto-select initial plan or matching floor plan
    if (plans.value.length > 0) {
      const firstPlan = plans.value[0] ?? null;
      // ใช้แปลนเดิมเฉพาะเมื่อมีหมุดอยู่แล้ว ไม่งั้นให้แปลนของชั้นที่เลือกมาก่อน (ย้ายชั้นแล้วไม่ควรเปิดแปลนชั้นเก่า)
      if (props.initialPlanId && props.initialX != null) {
        const found = plans.value.find((p) => p.planId === props.initialPlanId);
        activePlan.value = found ?? firstPlan;
      } else if (props.selectedFloorId) {
        // แปลนหลักของชั้นนั้นก่อน (ส่วนต่อเติมของชั้นเดียวกันสลับเลือกเองจากภาพย่อ)
        const onFloor = plans.value.filter((p) => p.floor?.floorId === props.selectedFloorId);
        const matchingFloorPlan = onFloor.find((p) => isMainPlan(p)) ?? onFloor[0];
        activePlan.value = matchingFloorPlan ?? firstPlan;
      } else {
        activePlan.value = firstPlan;
      }
      showUploadSection.value = false;
      scrollActiveThumbIntoView();
    } else {
      activePlan.value = null;
      showUploadSection.value = true;
    }
  } catch (error) {
    console.error('Failed to fetch job plans', error);
    // Try alias endpoint if first failed
    try {
      const { data } = await api.get<HousePlan[]>(`/inspection-jobs/${props.jobId}/house-plans`);
      plans.value = data;
      if (plans.value.length > 0) {
        activePlan.value = plans.value[0] ?? null;
        scrollActiveThumbIntoView();
      }
    } catch {
      $q.notify({
        message: t('components.planPosition.loadPlansFailed'),
        color: 'warning',
        icon: 'warning',
      });
    }
  } finally {
    isLoadingPlans.value = false;
  }
};

const selectPlan = (plan: HousePlan, event?: MouseEvent) => {
  activePlan.value = plan;
  resetZoom();
  const btn = event?.currentTarget as HTMLElement | undefined;
  if (btn) {
    btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
};

// ── Pinning Logic ─────────────────────────────────────────────
// getBoundingClientRect() reflects the image's on-screen box AFTER the zoom/pan
// transform is applied, so this percentage math stays correct at any zoom level.
const placePinAt = (clientX: number, clientY: number) => {
  const img = imageRef.value;
  if (props.readonly || !img || !activePlan.value) return;

  const rect = img.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * 100;
  const y = ((clientY - rect.top) / rect.height) * 100;

  const clampedX = Math.max(0, Math.min(100, x));
  const clampedY = Math.max(0, Math.min(100, y));

  currentPinX.value = Number(clampedX.toFixed(2));
  currentPinY.value = Number(clampedY.toFixed(2));
  currentPlanId.value = activePlan.value.planId;
};

const onImageLoad = () => {
  // Can trigger layout calculations if needed
};

const handleClearPin = () => {
  currentPinX.value = null;
  currentPinY.value = null;
  currentPlanId.value = null;
};

const selectPresetZone = (zone: string) => {
  if (locationZone.value === zone) {
    locationZone.value = '';
  } else {
    locationZone.value = zone;
  }
};

// ── Uploading Plan ────────────────────────────────────────────
const triggerCamera = () => {
  cameraInput.value?.click();
};

const triggerGallery = () => {
  galleryInput.value?.click();
};

// เลือก/ถ่ายรูปแล้วแค่พักไว้ในรายการรอบันทึก ยังไม่อัปโหลด — ตั้งชื่อแต่ละรูปแล้วเลือกเพิ่มได้อีก
// กดบันทึกทีเดียวค่อยอัปโหลดทั้งหมด
const onPlanFileSelected = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const files = target.files ? Array.from(target.files) : [];
  target.value = '';

  // รับเท่าที่ยังมีชั้นว่าง (เกินกว่านั้นไม่มีชั้นให้ผูก)
  for (const file of files) {
    if (!nextPendingFloor.value) break;
    pendingPlans.value.push({
      id: nextPendingId++,
      file,
      previewUrl: URL.createObjectURL(file),
      floorId: null,
    });
    assignPendingFloors();
  }
};

const removePendingPlan = (index: number) => {
  const [removed] = pendingPlans.value.splice(index, 1);
  if (removed) URL.revokeObjectURL(removed.previewUrl);
  assignPendingFloors();
};

const clearPendingPlans = () => {
  pendingPlans.value.forEach((item) => URL.revokeObjectURL(item.previewUrl));
  pendingPlans.value = [];
};

const savePendingPlans = async () => {
  if (!pendingPlans.value.length || !props.jobId) return;

  isUploadingPlan.value = true;
  const total = pendingPlans.value.length;
  let successCount = 0;
  let lastCreatedPlan: HousePlan | null = null;

  // อัปโหลดทีละรูปตามลำดับ รูปที่สำเร็จเอาออกจากรายการรอ รูปที่พังค้างไว้ให้กดบันทึกซ้ำได้
  for (const item of [...pendingPlans.value]) {
    if (item.floorId === null) continue;

    const formData = new FormData();
    formData.append('file', item.file);
    formData.append('floorId', String(item.floorId));
    formData.append('orderIndex', String(plans.value.length));

    try {
      const { data: createdPlan } = await api.post<HousePlan>(
        `/jobs/${props.jobId}/house-plans`,
        formData,
      );
      plans.value.push(createdPlan);
      lastCreatedPlan = createdPlan;
      successCount += 1;
      URL.revokeObjectURL(item.previewUrl);
      pendingPlans.value = pendingPlans.value.filter((p) => p.id !== item.id);
    } catch (err) {
      console.error('Upload plan error', err);
      item.error = isFloorTakenError(err)
        ? t('components.planPosition.floorTaken')
        : t('components.planPosition.uploadPlanFailed');
    }
  }

  isUploadingPlan.value = false;

  if (successCount > 0) {
    $q.notify({
      message:
        successCount === total
          ? t('components.planPosition.uploadPlanSuccess')
          : t('components.planPosition.uploadPlanPartialSuccess', {
              success: successCount,
              total,
            }),
      color: 'positive',
      icon: 'check_circle',
    });

    activePlan.value = lastCreatedPlan;
    if (pendingPlans.value.length === 0) showUploadSection.value = false;
    scrollActiveThumbIntoView();
  }

  if (successCount < total) {
    $q.notify({
      message: t('components.planPosition.uploadPlanFailed'),
      color: 'negative',
      icon: 'error',
    });
  }
};


// ── Dialog Controls & Confirm ─────────────────────────────────
const closeDialog = () => {
  emit('update:modelValue', false);
};

const handleConfirm = () => {
  emit('save', {
    planId: currentPlanId.value,
    planX: currentPinX.value,
    planY: currentPinY.value,
    locationZone: locationZone.value.trim() || null,
  });
  closeDialog();
};

// ── Watch Dialog Open ─────────────────────────────────────────
watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      currentPlanId.value = props.initialPlanId ?? null;
      currentPinX.value = props.initialX ?? null;
      currentPinY.value = props.initialY ?? null;
      locationZone.value = props.initialZone ?? '';
      resetZoom();
      void inspectionStore.ensureMasterData();
      void fetchPlans();
    }
  },
  { immediate: true },
);
</script>

<style scoped lang="scss" src="./PlanPositionDialog.scss" />
