import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from 'src/boot/axios';
import { t } from 'src/boot/i18n';

// ── Types ─────────────────────────────────────────────────────

export interface WorkItemPayload {
  description: string;
  location?: string;
  unit?: string;
  actualPercent?: number;
  plannedPercent?: number;
  remainingPercent?: number;
  note?: string;
  sequence?: number;
}

export interface PersonnelPayload {
  name: string;
  type: 'PERSONNEL' | 'WORKER';
  count: number;
  hours?: number;
}

export interface IssuePayload {
  description: string;
  note?: string;
}

export interface AccidentPayload {
  accidentCount?: number;
  description: string;
}

export interface MachinePayload {
  machineName: string;
  machineSize?: string;
  quantity?: number;
  workingHours?: number;
}

export interface ConstructionDailyReportPayload {
  roundId: number;
  reportDate: string;
  weather?: string;
  workingPeriod?: string;
  contractorName?: string;
  reporterName?: string;
  position?: string;
  workItems?: WorkItemPayload[];
  personnels?: PersonnelPayload[];
  issues?: IssuePayload[];
  accidents?: AccidentPayload[];
  machines?: MachinePayload[];
}

export interface ConstructionDailyReportResponse {
  dailyReportId: number;
  reportDate: string;
  weather: string;
  workingPeriod: string;
  workItems: WorkItemPayload[];
  personnels: PersonnelPayload[];
  issues: IssuePayload[];
  accidents: AccidentPayload[];
  machines: MachinePayload[];
  images?: { imageUrl: string; caption?: string; imageType?: string }[];
}

/** ข้อมูลจากรายงานรอบก่อน สำหรับปุ่ม "ใช้ข้อมูลจากรอบก่อน" */
export interface PreviousRoundCrew {
  workingPeriod: string | null;
  weather: string | null;
  personnels: PersonnelPayload[];
  machines: MachinePayload[];
}

export interface ExtendedConstructionReport extends ConstructionDailyReportResponse {
  round?: {
    roundNumber: number;
    job?: { projectName: string; projectNameEn?: string | null; [key: string]: unknown } | null;
  };
  contractorName?: string;
  reporterName?: string;
  position?: string;
  images?: { imageUrl: string; caption?: string; placeholder?: boolean }[];
}

// ── Store ─────────────────────────────────────────────────────

export const useConstructionDailyReportStore = defineStore('constructionDailyReport', () => {
  const isSubmitting = ref(false);
  const submitError = ref<string | null>(null);
  async function submitReport(formData: FormData): Promise<ConstructionDailyReportResponse> {
    isSubmitting.value = true;
    submitError.value = null;
    try {
      const { data } = await api.post<ConstructionDailyReportResponse>(
        '/construction-daily-reports',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        },
      );
      return data;
    } catch (err) {
      const error = err as { response?: { data?: { message?: string } } };
      submitError.value = error.response?.data?.message ?? t('stores.constructionDailyReport.submitError');
      throw err;
    } finally {
      isSubmitting.value = false;
    }
  }

  async function fetchReportByRound(
    roundId: number,
  ): Promise<ConstructionDailyReportResponse | null> {
    try {
      const { data } = await api.get<ConstructionDailyReportResponse>(
        `/construction-daily-reports/round/${roundId}`,
      );
      return data ?? null;
    } catch (err) {
      // backend ตอบ null เมื่อรอบนี้ยังไม่มีรายงาน — error จริง (เน็ตหลุด/500) ต้องไม่ถูกตีความว่า "ยังไม่มีรายงาน"
      // ไม่งั้นหน้าจะเปิดฟอร์มเปล่าในโหมดสร้างใหม่ แล้วกดส่งกลายเป็นรายงานซ้ำ
      if ((err as { response?: { status?: number } }).response?.status === 404) return null;
      throw err;
    }
  }

  /**
   * ดึง workItems จากรอบก่อนหน้าที่ยังไม่ถึง 100%
   * สำหรับ carry forward ไปยังรอบปัจจุบัน
   */
  async function fetchPreviousWorkItems(
    roundId: number,
  ): Promise<WorkItemPayload[]> {
    try {
      const { data } = await api.get<WorkItemPayload[]>(
        `/construction-daily-reports/round/${roundId}/previous-work-items`,
      );
      return data;
    } catch {
      return [];
    }
  }

  /** null = ไม่มีรายงานรอบก่อน หรือโหลดไม่ได้ (เช่น ออฟไลน์) */
  async function fetchPreviousCrew(roundId: number): Promise<PreviousRoundCrew | null> {
    try {
      const { data } = await api.get<PreviousRoundCrew | null>(
        `/construction-daily-reports/round/${roundId}/previous-crew`,
      );
      return data || null;
    } catch {
      return null;
    }
  }

  return {
    isSubmitting,
    submitError,
    submitReport,
    fetchReportByRound,
    fetchPreviousWorkItems,
    fetchPreviousCrew,
  };
});
