<template>
  <q-expansion-item
    v-model="expanded"
    dense
    icon="history"
    :label="t('adminJobs.unapprove.historyTitle')"
    header-class="text-grey-8 text-caption text-weight-medium q-px-xs"
    class="approval-history q-mt-sm"
    @show="loadLogs"
  >
    <div class="q-px-xs q-pb-xs q-pt-xs">
      <div v-if="loading" class="text-caption text-grey-6 q-py-xs">
        {{ t('adminJobs.unapprove.historyLoading') }}
      </div>
      <div v-else-if="logs.length === 0" class="text-caption text-grey-6 q-py-xs">
        {{ t('adminJobs.unapprove.historyEmpty') }}
      </div>
      <div v-else class="q-gutter-y-xs">
        <div v-for="log in logs" :key="log.logId" class="approval-history__item">
          <div class="row items-center justify-between no-wrap q-gutter-x-xs">
            <q-badge
              :color="actionBadgeColor(log.action)"
              :label="actionBadgeLabel(log.action)"
              class="text-weight-bold"
            />
            <span class="text-caption text-grey-6">{{ formatDateTime(log.createdAt) }}</span>
          </div>
          <div class="text-caption text-grey-8 q-mt-xs">
            {{ t('adminJobs.unapprove.historyBy') }}
            <span class="text-weight-medium">
              {{ log.actorName || t('adminJobs.unapprove.historyUnknownActor') }}
            </span>
            <span v-if="log.actorRole" class="text-grey-6"> ({{ log.actorRole }})</span>
            <span class="text-grey-6">
              · {{ log.previousRoundStatus }} → {{ log.newRoundStatus }}
            </span>
          </div>
          <div v-if="log.reason" class="approval-history__reason q-mt-xs">
            <span class="text-weight-medium">{{ t('adminJobs.unapprove.historyReasonLabel') }}</span>
            {{ log.reason }}
          </div>
        </div>
      </div>
    </div>
  </q-expansion-item>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from 'src/boot/axios';

interface ApprovalLogItem {
  logId: number;
  action: 'APPROVED' | 'UNAPPROVED' | 'CANCELLED';
  actorName: string | null;
  actorRole: string | null;
  reason: string | null;
  previousRoundStatus: string;
  newRoundStatus: string;
  createdAt: string;
}

function actionBadgeColor(action: ApprovalLogItem['action']): string {
  if (action === 'CANCELLED') return 'negative';
  if (action === 'UNAPPROVED') return 'orange-8';
  return 'positive';
}

function actionBadgeLabel(action: ApprovalLogItem['action']): string {
  if (action === 'CANCELLED') return t('adminJobs.unapprove.historyActionCancelled');
  if (action === 'UNAPPROVED') return t('adminJobs.unapprove.historyActionUnapproved');
  return t('adminJobs.unapprove.historyActionApproved');
}

const props = defineProps<{
  roundId: number;
  refreshKey?: number;
}>();

const { t, locale } = useI18n();
const expanded = ref(false);
const loading = ref(false);
const logs = ref<ApprovalLogItem[]>([]);

async function loadLogs() {
  loading.value = true;
  try {
    const res = await api.get<ApprovalLogItem[]>(`/inspection-rounds/${props.roundId}/approval-logs`);
    logs.value = Array.isArray(res.data) ? res.data : [];
  } catch (error) {
    console.error('Failed to load approval logs:', error);
    logs.value = [];
  } finally {
    loading.value = false;
  }
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(locale.value === 'en-US' ? 'en-US' : 'th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

watch(
  () => props.refreshKey,
  () => {
    if (expanded.value) {
      void loadLogs();
    }
  },
);
</script>

<style scoped lang="scss">
.approval-history {
  border-top: 1px dashed #e5e7eb;
}

.approval-history__item {
  padding: 8px 10px;
  border-radius: 8px;
  background: #f9fafb;
  border: 1px solid #eef0f2;
}

.approval-history__reason {
  font-size: 12px;
  color: #374151;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
