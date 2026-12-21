import { ref, computed } from 'vue';
import { defineStore } from 'pinia';
import { useRouter } from 'vue-router';
import { api } from 'src/boot/axios';
import { t } from 'src/boot/i18n';
import { formatFloorLabel } from 'src/utils/floorLabel';
import { localizedName, localizedText, currentLocale } from 'src/composables/useLocalizedField';
import { formatLocation } from 'src/utils/location';
import { countUniqueSpaces, formatSpaceTitle, getSpaceKey } from 'src/utils/defectGrouping';

const API_BASE_URL = import.meta.env.VITE_API_URL as string;

export interface RepairRoom {
  id: number;
  spaceKey: string;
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
  spaceKey: string;
  masterRoomId: number | null;
  subRoomId: number | null;
  floorId: number | null;
  displayRoomName: string;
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
  room?: { roomId: number; roomName: string; roomNameEn?: string | null };
  subRoom?: { subRoomId: number; roomName: string; roomNameEn?: string | null } | null;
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
  status?: string;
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
    const totalRoomTypes = countUniqueSpaces(
      allDefectItems.value.map((d) => ({
        floor: d.floorId != null ? { floorId: d.floorId } : null,
        room: d.masterRoomId != null ? { roomId: d.masterRoomId } : null,
        subRoom: d.subRoomId != null ? { subRoomId: d.subRoomId } : null,
      })),
    );
    const jobTypeNames = new Set(
      allDefectItems.value
        .flatMap((d) => d.categoryNames)
        .filter((name) => Boolean(name) && name !== '-'),
    );
    return {
      totalRoomTypes,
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
      // roundsData มาเรียงตาม roundNumber ASC — เอาเฉพาะรอบล่าสุดที่ไม่ถูกยกเลิก ไม่รวมรอบก่อนหน้า
      const activeRounds = roundsData.filter((r) => r.status !== 'CANCELLED');
      const latestRound = activeRounds[activeRounds.length - 1];
      const { data: defects } = latestRound
        ? await api.get<DefectResponse[]>(`/defects/round/${latestRound.roundId}`, { params })
        : { data: [] as DefectResponse[] };

      const roomMap = new Map<string, RepairRoom>();
      const items: DefectItem[] = [];
      const locale = currentLocale();
      let nextRoomId = 1;

      for (const defect of defects) {
        const roomName = defect.room
          ? localizedText(defect.room.roomName, defect.room.roomNameEn) || '-'
          : '-';
        const displayRoomName = formatSpaceTitle(defect, locale, '-');
        const floorLabel = formatFloorLabel(defect.floor?.label, defect.floor?.labelEn, locale);
        const spaceKey = getSpaceKey(defect);

        let room = roomMap.get(spaceKey);
        if (!room) {
          room = {
            id: nextRoomId++,
            spaceKey,
            name: displayRoomName,
            tags: [roomName],
            floor: floorLabel,
            count: 0,
            passed: 0,
            failed: 0,
          };
          roomMap.set(spaceKey, room);
        }

        room.count++;

        const categoryNames = Array.from(
          new Set(
            (defect.subCategories ?? [])
              .map((sub) => localizedName(sub.category))
              .filter((name): name is string => !!name),
          ),
        );

        items.push({
          id: defect.defectId,
          roomId: room.id,
          spaceKey,
          masterRoomId: defect.room?.roomId ?? null,
          subRoomId: defect.subRoom?.subRoomId ?? null,
          floorId: defect.floor?.floorId ?? null,
          displayRoomName,
          image: defect.imageUrl
            ? defect.imageUrl.startsWith('http')
              ? defect.imageUrl
              : `${API_BASE_URL}${defect.imageUrl}`
            : '',
          location: formatLocation([displayRoomName, floorLabel]),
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

  const filteredRooms = computed(() => {
    const q = search.value.trim().toLowerCase();
    if (!q) return rooms.value;
    return rooms.value.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.floor.toLowerCase().includes(q) ||
        r.tags.some((tag) => tag.toLowerCase().includes(q)),
    );
  });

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
