import { ref, computed, watch, onMounted, onUnmounted, type Ref } from 'vue';
import { api } from 'src/boot/axios';

export type ReportState = 'checking' | 'generating' | 'ready' | 'unavailable';

export interface InitialReportStatus {
  url: string | null;
  generatedAt?: string | null;
  isStale: boolean;
}

// จำเวลาที่เริ่มเห็นว่ากำลังสร้างไฟล์ต่อ (roundId:locale) ไว้ระดับโมดูล
// กันผู้ใช้ปิด-เปิด dialog ใหม่แล้ว timer 90 วินาทีถูกนับหนึ่งใหม่
const generatingSinceByKey = new Map<string, number>();

const GENERATING_TIMEOUT_MS = 90_000;
const PRINT_INSTEAD_AFTER_MS = 5_000;
const POLL_GENERATING_FAST_MS = 1_500;
const POLL_GENERATING_FAST_WINDOW_MS = 15_000;
const POLL_GENERATING_SLOW_MS = 3_000;
const POLL_IDLE_MS = 8_000;

export function useReportFreshness(options: {
  roundId: () => number;
  locale: Ref<string>;
  checkFreshness: () => boolean;
  initialReportStatus: () => InitialReportStatus | null | undefined;
  linkToken: () => string | null | undefined;
}) {
  const isReportStale = ref(false);
  const reportUrl = ref<string | null>(null);
  const reportState = ref<ReportState>('checking');
  const isGenerating = computed(
    () => reportState.value === 'checking' || reportState.value === 'generating',
  );
  const canClientExport = computed(() => reportState.value === 'unavailable');
  const canPrintInstead = ref(false);

  let freshnessTimer: ReturnType<typeof setTimeout> | null = null;
  let printInsteadTimer: ReturnType<typeof setTimeout> | null = null;
  let pollGeneration = 0;

  function reportStatusKey(): string {
    return `${options.roundId()}:${options.locale.value}`;
  }

  function clearPrintInsteadTimer() {
    if (printInsteadTimer) {
      clearTimeout(printInsteadTimer);
      printInsteadTimer = null;
    }
  }

  function syncPrintInsteadTimer(startedAt: number) {
    clearPrintInsteadTimer();
    const remaining = PRINT_INSTEAD_AFTER_MS - (Date.now() - startedAt);
    if (remaining <= 0) {
      canPrintInstead.value = true;
      return;
    }
    canPrintInstead.value = false;
    printInsteadTimer = setTimeout(() => {
      printInsteadTimer = null;
      if (reportState.value === 'generating') {
        canPrintInstead.value = true;
      }
    }, remaining);
  }

  function nextPollDelayMs(): number {
    if (reportState.value !== 'generating') return POLL_IDLE_MS;
    const startedAt = generatingSinceByKey.get(reportStatusKey());
    const waited = startedAt !== undefined ? Date.now() - startedAt : 0;
    return waited < POLL_GENERATING_FAST_WINDOW_MS
      ? POLL_GENERATING_FAST_MS
      : POLL_GENERATING_SLOW_MS;
  }

  function applyReportStatus(data: { url: string | null; isStale: boolean }): boolean {
    const key = reportStatusKey();
    reportUrl.value = data.url ?? null;
    if (reportUrl.value) {
      reportState.value = 'ready';
      generatingSinceByKey.delete(key);
      clearPrintInsteadTimer();
      canPrintInstead.value = false;
    } else if (data.isStale) {
      let startedAt = generatingSinceByKey.get(key);
      if (startedAt === undefined) {
        startedAt = Date.now();
        generatingSinceByKey.set(key, startedAt);
      }
      const waited = Date.now() - startedAt;
      if (waited >= GENERATING_TIMEOUT_MS) {
        reportState.value = 'unavailable';
        clearPrintInsteadTimer();
        canPrintInstead.value = false;
      } else {
        reportState.value = 'generating';
        syncPrintInsteadTimer(startedAt);
      }
    } else {
      reportState.value = 'unavailable';
      generatingSinceByKey.delete(key);
      clearPrintInsteadTimer();
      canPrintInstead.value = false;
    }
    isReportStale.value = data.isStale;
    return data.isStale && reportState.value !== 'unavailable';
  }

  const initialStatus = options.initialReportStatus();
  const initialNeedsPolling =
    options.checkFreshness() && initialStatus ? applyReportStatus(initialStatus) : null;

  async function checkReportFreshness(): Promise<boolean> {
    try {
      const token = options.linkToken();
      const { data } = await api.get<{ url: string | null; isStale: boolean }>(
        `/inspection-rounds/${options.roundId()}/report`,
        {
          params: {
            lang: options.locale.value,
            ...(token ? { token } : {}),
          },
        },
      );
      return applyReportStatus(data);
    } catch {
      if (!reportUrl.value) reportState.value = 'unavailable';
      clearPrintInsteadTimer();
      canPrintInstead.value = false;
      return false;
    }
  }

  function stopFreshnessPolling() {
    pollGeneration++;
    if (freshnessTimer) clearTimeout(freshnessTimer);
    freshnessTimer = null;
  }

  function runFreshnessPoll(generation: number) {
    void checkReportFreshness().then((keepPolling) => {
      if (generation !== pollGeneration) return;
      if (!keepPolling) {
        freshnessTimer = null;
        return;
      }
      scheduleFreshnessCheck(nextPollDelayMs());
    });
  }

  function scheduleFreshnessCheck(delayMs: number) {
    const generation = pollGeneration;
    if (delayMs <= 0) {
      runFreshnessPoll(generation);
      return;
    }
    freshnessTimer = setTimeout(() => {
      freshnessTimer = null;
      runFreshnessPoll(generation);
    }, delayMs);
  }

  function startFreshnessPolling(initialDelayMs = 0) {
    stopFreshnessPolling();
    scheduleFreshnessCheck(initialDelayMs);
  }

  watch(options.locale, () => {
    if (!options.checkFreshness()) return;
    isReportStale.value = false;
    reportUrl.value = null;
    reportState.value = 'checking';
    clearPrintInsteadTimer();
    canPrintInstead.value = false;
    startFreshnessPolling(0);
  });

  onMounted(() => {
    if (options.checkFreshness()) {
      if (initialNeedsPolling === null) {
        startFreshnessPolling(0);
      } else if (initialNeedsPolling) {
        startFreshnessPolling(nextPollDelayMs());
      }
    }
  });

  onUnmounted(() => {
    stopFreshnessPolling();
    clearPrintInsteadTimer();
  });

  return {
    isReportStale,
    reportUrl,
    reportState,
    isGenerating,
    canClientExport,
    canPrintInstead,
  };
}
