<template>
  <q-card flat bordered class="rounded-borders bg-white q-pa-sm cursor-pointer" @click="$emit('click')">
    <div class="row no-wrap q-gutter-x-md">
      <div class="image-wrapper">
        <q-img
          v-if="displayImageUrl"
          loading="lazy"
          :src="displayImageUrl"
          class="defect-img rounded-borders"
          @error="onImageError"
        >
          <template #error>
            <div class="defect-img-placeholder row items-center justify-center bg-grey-2 rounded-borders defect-img">
              <q-icon name="image_not_supported" size="48px" color="grey-5" />
            </div>
          </template>
        </q-img>
        <div v-else class="defect-img-placeholder row items-center justify-center bg-grey-2 rounded-borders defect-img">
          <q-icon name="image_not_supported" size="48px" color="grey-5" />
        </div>
        <div class="location-badge">{{ defect.locationLabel }}</div>

        <!-- Optimistic sync status: spinner while saving, ⚠️ badge on failure -->
        <q-spinner
          v-if="syncStatus === 'pending'"
          color="white"
          size="20px"
          class="sync-badge"
        />
        <q-badge
          v-else-if="syncStatus === 'error'"
          color="orange"
          text-color="white"
          class="sync-badge"
        >
          ⚠️
        </q-badge>
      </div>

      <div class="col column q-gutter-y-xs">
        <div>
          <div class="row justify-between items-start no-wrap">
            <div>
              <div class="text-caption text-grey-7" style="font-size: 10px">{{ t('components.defectDetailCard.jobType') }}</div>
              <div class="text-subtitle2 text-weight-bold text-black">{{ defect.category }}</div>
            </div>

            <q-badge
              :color="statusInfo(defect.status).color"
              :text-color="statusInfo(defect.status).textColor"
              class="q-px-sm text-weight-bold"
              style="font-size: 10px; padding: 4px 8px"
            >
              {{ statusInfo(defect.status).label }}
            </q-badge>
          </div>
        </div>

        <div>
          <div class="text-caption text-grey-7 q-mb-xs" style="font-size: 10px">{{ t('components.defectDetailCard.items') }}</div>
          <div class="row q-gutter-xs wrap">
            <q-chip
              v-for="(tag, index) in defect.tags"
              :key="index"
              outline
              color="primary"
              class="bg-blue-1 text-weight-medium q-ma-none"
              size="sm"
            >
              {{ tag }}
            </q-chip>
          </div>
        </div>

        <div class="text-caption text-grey-7 q-mb-xs" style="font-size: 10px">{{ t('components.defectDetailCard.note') }}</div>
        <div class="text-caption text-grey-8 line-clamp-2">{{ defect.description }}</div>

        <div class="row items-center q-gutter-x-sm">
          <div class="text-caption text-grey-7" style="font-size: 10px">{{ t('components.defectDetailCard.severity') }}</div>
          <q-badge
            :color="severityColor(defect.severity)"
            rounded
            style="width: 8px; height: 8px; min-height: unset; padding: 0"
          />
          <div class="text-caption text-weight-medium">{{ defect.severity }}</div>
        </div>

        <!-- Badge สถานะตำแหน่ง (Anti-forget) -->
        <div class="row items-center q-mt-xs">
          <div v-if="defect.planId || defect.plan" class="status-pill status-pill--pinned">
            <q-icon name="place" size="12px" />
            <span>{{ t('components.defectDetailCard.planPinned') }}</span>
          </div>
          <div v-else-if="defect.locationZone" class="status-pill status-pill--zone">
            <q-icon name="label" size="12px" />
            <span>{{ defect.locationZone }}</span>
          </div>
          <div v-else class="status-pill status-pill--missing">
            <q-icon name="location_off" size="12px" />
            <span>{{ t('components.defectDetailCard.planMissing') }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Inline 1-tap Fail / Pass actions -->
    <div v-if="canQuickVerify" class="quick-status-row row no-wrap q-gutter-x-sm q-mt-sm q-pt-sm" @click.stop>
      <q-btn
        dense
        no-caps
        :unelevated="defect.status !== 'verified'"
        :outline="defect.status === 'verified'"
        color="negative"
        :text-color="defect.status !== 'verified' ? 'white' : 'negative'"
        :icon="defect.status !== 'verified' ? 'cancel' : 'close'"
        :label="t('components.defectDetailCard.markFail')"
        class="col quick-status-btn"
        size="sm"
        :loading="statusUpdating === 'pending_repair'"
        :disable="Boolean(statusUpdating)"
        @click.stop="onSelectStatus('pending_repair')"
      />
      <q-btn
        dense
        no-caps
        :unelevated="defect.status === 'verified'"
        :outline="defect.status !== 'verified'"
        color="positive"
        :text-color="defect.status === 'verified' ? 'white' : 'positive'"
        :icon="defect.status === 'verified' ? 'check_circle' : 'check'"
        :label="t('components.defectDetailCard.markPass')"
        class="col quick-status-btn"
        size="sm"
        :loading="statusUpdating === 'verified'"
        :disable="Boolean(statusUpdating)"
        @click.stop="onSelectStatus('verified')"
      />
    </div>

    <!-- Inline retry row: always visible on sync error so user immediately sees why & can retry -->
    <div v-if="syncStatus === 'error'" class="sync-error-row q-mt-sm q-pa-sm" @click.stop>
      <div class="text-caption text-negative q-mb-xs">{{ syncError || t('components.defectDetailCard.syncError') }}</div>
      <q-btn
        dense
        no-caps
        outline
        color="negative"
        :label="t('components.defectDetailCard.retry')"
        size="sm"
        @click.stop="$emit('retry')"
      />
    </div>
  </q-card>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { resolveImageUrl, thumbUrl } from 'src/utils/thumb';

const { t } = useI18n();
const useOriginalFallback = ref(false);

const LEGACY_UNKNOWN_IMAGE = '/defect-images/unknown.jpg';

const displayImageUrl = computed<string | null>(() => {
  const raw = props.defect.imageUrl as string | null | undefined;
  if (!raw || raw === LEGACY_UNKNOWN_IMAGE) return null;
  return useOriginalFallback.value ? resolveImageUrl(raw) : thumbUrl(raw);
});

watch(
  () => props.defect.imageUrl,
  () => {
    useOriginalFallback.value = false;
  },
);

function onImageError() {
  if (!useOriginalFallback.value) {
    const raw = props.defect.imageUrl as string | null | undefined;
    const direct = resolveImageUrl(raw);
    const thumb = thumbUrl(raw);
    if (direct && direct !== thumb) {
      useOriginalFallback.value = true;
    }
  }
}
// เพิ่มฟังก์ชันสำหรับจัดการข้อมูลสถานะ
function statusInfo(status: string) {
  if (status === 'verified') {
    return { label: t('components.defectDetailCard.passed'), color: 'green-1', textColor: 'green-9' };
  }
  return { label: t('components.defectDetailCard.failed'), color: 'red-1', textColor: 'red-9' };
}

// severityColor (เหมือนเดิม)
function severityColor(severity: string): string {
  const map: Record<string, string> = {
    Critical: 'red',
    Major: 'deep-orange',
    Minor: 'amber-8',
  };
  return map[severity] ?? 'grey';
}

const props = defineProps({
  defect: {
    type: Object,
    required: true,
  },
  syncStatus: {
    type: String as () => 'pending' | 'error' | undefined,
    default: undefined,
  },
  syncError: {
    type: String,
    default: '',
  },
  canQuickVerify: {
    type: Boolean,
    default: false,
  },
  statusUpdating: {
    type: String as () => 'verified' | 'pending_repair' | null,
    default: null,
  },
});

const emit = defineEmits<{
  (e: 'click'): void;
  (e: 'retry'): void;
  (e: 'update-status', status: 'verified' | 'pending_repair'): void;
}>();

function onSelectStatus(targetStatus: 'verified' | 'pending_repair') {
  if (props.statusUpdating) return;
  if (props.defect.status === targetStatus) return;
  emit('update-status', targetStatus);
}
</script>

<style scoped>
.rounded-borders {
  border-radius: 8px;
}

.image-wrapper {
  position: relative;
  width: 130px;
  height: 130px;
  flex-shrink: 0;
}

.defect-img {
  width: 100%;
  height: 100%;
  min-height: 130px;
  object-fit: cover;
}

.location-badge {
  position: absolute;
  bottom: 0;
  left: 0; /* ← เปลี่ยนจาก right เป็น left+right เพื่อให้เต็มความกว้าง */
  right: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.55), transparent); /* ← gradient แทนสีทึบ */
  color: #fff; /* ← เปลี่ยนสีตัวอักษรเป็นขาว */
  font-size: 10px;
  padding: 16px 6px 4px; /* ← padding บนเพื่อให้ gradient สวย */
  border-radius: 0 0 8px 8px;
}

.sync-badge {
  position: absolute;
  top: 6px;
  right: 6px;
}

.sync-error-row {
  background: #fff4f4;
  border: 1px solid #ffcdd2;
  border-radius: 8px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.4;
}

.status-pill--pinned {
  background: #e3f6ea;
  color: #1b7a43;
}

.status-pill--zone {
  background: #e8f1fd;
  color: #1257a8;
}

.status-pill--missing {
  background: #fdeee8;
  color: #b9490a;
}

.quick-status-row {
  border-top: 1px solid #f0f0f0;
}

.quick-status-btn {
  border-radius: 6px;
  font-weight: 600;
  min-height: 32px;
}
</style>
