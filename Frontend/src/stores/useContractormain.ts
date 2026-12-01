import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { useRouter } from 'vue-router';
import { api } from 'src/boot/axios';
import { t, i18n } from 'src/boot/i18n';
import { formatFloorLabel } from 'src/utils/floorLabel';
import { localizedName } from 'src/composables/useLocalizedField';
import { formatLocation } from 'src/utils/location';

const API_BASE_URL = import.meta.env.VITE_API_URL as string;

export interface RepairRoom {
  id: number;
  name: string;
  tags: string[];
  floor: string;
  count: number;
  passed: number;
  failed: number;
}

export interface DefectItem {
  id: number;
  roomId: number;
  image: string;
  location: string;
  jobType: string;
  categoryNames: string[];
  status: string;
  tags: string[];
  createdAt: string;
  description?: string;
  severity?: string;
  afterImage?: string;
  repairNote?: string;
  planId?: number | null;
  planX?: number | null;
  planY?: number | null;
  locationZone?: string | null;
}

export interface RepairStats {
  totalRoomTypes: number;
  totalJobTypes: number;
  totalItems: number;
  passed: number;
  failed: number;
}

export interface UpdateRepairPayload {
  status: string;
  afterImage: string;
  note: string;
}

interface DefectSubCategoryResponse {
  subCategoryId: number;
  name: string;
  nameEn?: string | null;
  category?: { categoryId: number; name: string; nameEn?: string | null };
}

interface DefectResponse {
  defectId: number;
  imageUrl?: string;
  status: string;
  createdAt: string;
  description?: string;
  severity?: string;
  room?: { roomId: number; roomName: string };
  subRoom?: { subRoomId: number; roomName: string } | null;
  floor?: { floorId: number; label: string; labelEn?: string | null };
  subCategories?: DefectSubCategoryResponse[];
  plan?: { planId: number; name: string; imageUrl: string } | null;
  planId?: number | null;
  planX?: number | null;
  planY?: number | null;
  locationZone?: string | null;
}

interface RoundResponse {
  roundId: number;
}

interface JobResponse {
  contractor?: { contractorId: number };
}

// สถานะดิบจาก backend (DefectStatus): pending_repair, repaired, rejected, verified
export function defectStatusLabel(status: string): string {
  switch (status) {
    case 'verified':
      return t('stores.contractorMain.statusVerified');
    case 'repaired':
      return t('stores.contractorMain.statusRepaired');
    case 'rejected':
      return t('stores.contractorMain.statusRejected');
    case 'pending_repair':
    default:
      return t('stores.contractorMain.statusPending');
  }
}

export const useContractorRepair = defineStore('contractorRepair', () => {
  const router = useRouter();
  const search = ref('');
  const loading = ref(false);
  const error = ref<string | null>(null);
  const contractorId = ref<number | null>(null);
  const currentJobId = ref<number | null>(null);

  const baseRooms = ref<RepairRoom[]>([]);
  const allDefectItems = ref<DefectItem[]>([]);

  const stats = computed<RepairStats>(() => {
    const passed = allDefectItems.value.filter(d => d.status === 'verified' || d.status === 'repaired').length;
    const roomTypeNames = new Set(baseRooms.value.flatMap(r => r.tags));
    const jobTypeNames = new Set(allDefectItems.value.map(d => d.jobType));
    return {
      totalRoomTypes: roomTypeNames.size,
      totalJobTypes: jobTypeNames.size,
      totalItems: allDefectItems.value.length,
      passed,
      failed: allDefectItems.value.length - passed,
    };
  });

  const rooms = computed<RepairRoom[]>(() => {
    return baseRooms.value.map(room => {
      const roomDefects = allDefectItems.value.filter(d => d.roomId === room.id);
      const passed = roomDefects.filter(d => d.status === 'verified' || d.status === 'repaired').length;
      return {
        ...room,
        passed,
        failed: room.count - passed,
      };
    });
  });

  // ── API INTEGRATION ──────────────────────────────────────────────────────
  const fetchRepairData = async (jobId: number, linkToken?: string | null) => {
    loading.value = true;
    error.value = null;
    currentJobId.value = jobId;
    const params = linkToken ? { token: linkToken } : {};
    try {
      const [{ data: job }, { data: roundsData }] = await Promise.all([
        api.get<JobResponse>(`/inspection-jobs/${jobId}`, { params }),
        api.get<RoundResponse[]>(`/daily-reports/${jobId}/rounds`, { params }),
      ]);
      contractorId.value = job.contractor?.contractorId ?? null;
      // roundsData มาเรียงตาม roundNumber ASC — เอาเฉพาะรอบล่าสุด ไม่รวมรอบก่อนหน้า
      const latestRound = roundsData[roundsData.length - 1];
      const { data: defects } = latestRound
        ? await api.get<DefectResponse[]>(`/defects/round/${latestRound.roundId}`, { params })
        : { data: [] as DefectResponse[] };

      const roomMap = new Map<string, RepairRoom>();
      const items: DefectItem[] = [];
      const roomTypeNames = new Set<string>();
      const jobTypeNames = new Set<string>();
      let nextRoomId = 1;

      for (const defect of defects) {
        const roomName = defect.room?.roomName || '-';
        const subRoomName = defect.subRoom?.roomName || '';
        const floorLabel = defect.floor?.label
          ? formatFloorLabel(defect.floor.label, defect.floor.labelEn, i18n.global.locale)
          : '-';
        const key = `${defect.room?.roomId ?? 0}-${defect.subRoom?.subRoomId ?? 0}-${defect.floor?.floorId ?? 0}`;

        let room = roomMap.get(key);
        if (!room) {
          room = {
            id: nextRoomId++,
            name: formatLocation([roomName, subRoomName, floorLabel]),
            tags: [roomName],
            floor: floorLabel,
            count: 0,
            passed: 0,
            failed: 0,
          };
          roomMap.set(key, room);
        }

        room.count++;

        roomTypeNames.add(roomName);

        const categoryNames = Array.from(
          new Set(
            (defect.subCategories ?? [])
              .map((sub) => localizedName(sub.category))
              .filter((name): name is string => !!name),
          ),
        );
        categoryNames.forEach((name) => jobTypeNames.add(name));

        items.push({
          id: defect.defectId,
          roomId: room.id,
          image: defect.imageUrl
            ? defect.imageUrl.startsWith('http')
              ? defect.imageUrl
              : `${API_BASE_URL}${defect.imageUrl}`
            : '',
          location: room.name,
          jobType: categoryNames.join(', ') || '-',
          categoryNames,
          status: defect.status,
          tags: (defect.subCategories ?? []).map((sub) => localizedName(sub)),
          createdAt: defect.createdAt,
          description: defect.description ?? '',
          severity: defect.severity ?? '',
          planId: defect.plan?.planId ?? defect.planId ?? null,
          planX: defect.planX != null ? Number(defect.planX) : null,
          planY: defect.planY != null ? Number(defect.planY) : null,
          locationZone: defect.locationZone ?? null,
        });
      }

      baseRooms.value = Array.from(roomMap.values());
      allDefectItems.value = items;
    } catch (e) {
      error.value = t('stores.contractorMain.loadFailed');
      console.error(e);
    } finally {
      loading.value = false;
    }
  };

  // ── Update status (local state เท่านั้น — ไม่ได้อยู่ในสโคปนี้) ───────────
  const updateDefectStatus = (defectId: number, payload: UpdateRepairPayload) => {
    const item = allDefectItems.value.find((d) => d.id === defectId);
    if (item) {
      item.status = payload.status;
      item.afterImage = payload.afterImage;
      item.repairNote = payload.note;
    }
  };

  // ── Computed & Helpers ────────────────────────────────
  const getDefectsByRoom = (roomId: number) =>
    allDefectItems.value.filter((d) => d.roomId === roomId);

  const filteredRooms = computed(() =>
    rooms.value.filter((r) => r.name.toLowerCase().includes(search.value.toLowerCase())),
  );

  const tagColor = (tag: string): string => {
    const map: Record<string, string> = {
      ห้องนอน: 'blue',
      ห้องน้ำ: 'teal',
      ห้องครัว: 'orange',
      ห้องนั่งเล่น: 'purple',
      ห้องเก็บของ: 'brown',
      ระเบียง: 'cyan',
      ห้องพระ: 'deep-orange',
    };
    return map[tag] ?? 'grey';
  };

  const goToDefectList = (room: RepairRoom) => {
    void router.push({
      path: `/contractor/defect-list/${room.id}`,
      query: currentJobId.value ? { jobId: String(currentJobId.value) } : {},
    });
  };

  const goToAllDefects = () => {
    void router.push({
      path: '/contractor/defect-list',
      query: currentJobId.value ? { jobId: String(currentJobId.value) } : {},
    });
  };

  return {
    search,
    loading,
    error,
    contractorId,
    currentJobId,
    stats,
    rooms,
    filteredRooms,
    tagColor,
    allDefectItems,
    fetchRepairData,
    getDefectsByRoom,
    updateDefectStatus,
    goToDefectList,
    goToAllDefects,
  };
});
