import { computed, ref, type Ref } from 'vue';
import { isAxiosError } from 'axios';
import type { HousePlan } from 'src/models';
import { currentLocale, localizedText } from 'src/composables/useLocalizedField';
import type { SelectOption } from 'src/stores/useInspection';
import {
  defaultExtensionFloorOf,
  extensionFloorsOf,
  planNameFor,
  planUploadErrorKey,
  takenExtensionsOf,
  type PlanLayout,
  type PlanSection,
} from 'src/utils/planNames';

export { nextPlanFloor, comparePlans, isMainPlan, sortPlanItems } from 'src/utils/planNames';

// ชื่อแปลนที่โชว์ = ชื่อที่เก็บไว้ (backend ตั้งจากชั้น/ชนิดแปลน/ชื่อส่วนต่อเติมทุกครั้งที่สร้าง/ย้ายชั้น และแปลนเก่ามีชื่อเดิม เช่น "แปลนบ้าน 1")
// แปลนที่ยังไม่มีชื่อ (ไม่ควรเกิด) จึงค่อยถอยไปคำนวณจากชั้น
export function planDisplayName(
  plan: Pick<HousePlan, 'name' | 'nameEn' | 'floor'> &
    Partial<Pick<HousePlan, 'section' | 'sectionLabel'>>,
  layout: PlanLayout = 'FLOORS',
): string {
  if (!plan.name && plan.floor) {
    return planNameFor(plan.floor, {
      section: plan.section ?? 'MAIN',
      sectionLabel: plan.sectionLabel ?? null,
      layout,
      locale: currentLocale(),
    });
  }
  return localizedText(plan.name, plan.nameEn);
}

// ประเภทบ้านแบบห้องชุด (คอนโด/อพาร์ทเม้นท์) ใช้แปลนห้องชุดแทนแปลนรายชั้น
export function isUnitLayout(
  houseType: { planLayout?: PlanLayout | null } | null | undefined,
): boolean {
  return houseType?.planLayout === 'UNIT';
}

// 409 จาก backend = ชั้นนั้นมีแปลนหลักแล้ว หรือมีส่วนต่อเติมชื่อนี้แล้ว (แยกตาม section ที่ส่งไป)
export function isFloorTakenError(err: unknown): boolean {
  return isAxiosError(err) && err.response?.status === 409;
}

type PlanItem = {
  floor?: { floorId: number; floorOrder?: number | null } | null;
  section?: PlanSection | null;
  sectionLabel?: string | null;
};

// สถานะช่องเพิ่มแปลน (หลัก + ส่วนต่อเติม) ที่หน้าสร้าง/แก้งานและหน้า inspector ใช้ร่วมกัน
// หน้ายังถือ file input และการอัปโหลดเอง: แตะ tile/ยืนยัน dialog แล้ว composable เปิด input ให้ทันที (ยังอยู่ใน user gesture เดิม)
export function useHousePlanAdder(opts: {
  plans: Ref<PlanItem[]>;
  floors: () => SelectOption[];
  fileInput: Ref<HTMLInputElement | null>;
}) {
  const pendingPlan = ref<{
    floorId: number;
    section: PlanSection;
    sectionLabel: string | null;
  } | null>(null);
  const newPlanError = ref<string | null>(null);
  const extensionError = ref<string | null>(null);
  const showExtensionDialog = ref(false);

  const extensionFloorOptions = computed(() => extensionFloorsOf(opts.floors()));
  const defaultExtensionFloorId = computed(() =>
    defaultExtensionFloorOf(opts.plans.value, opts.floors()),
  );
  const takenExtensions = computed(() => takenExtensionsOf(opts.plans.value));

  const clearErrors = () => {
    newPlanError.value = null;
    extensionError.value = null;
  };
  const startPick = (plan: {
    floorId: number;
    section: PlanSection;
    sectionLabel: string | null;
  }) => {
    pendingPlan.value = plan;
    clearErrors();
    opts.fileInput.value?.click();
  };
  const addPlanForFloor = (floorId: number) =>
    startPick({ floorId, section: 'MAIN', sectionLabel: null });
  const openExtensionDialog = () => {
    extensionError.value = null;
    showExtensionDialog.value = true;
  };
  const addExtensionPlan = ({ floorId, sectionLabel }: { floorId: number; sectionLabel: string }) =>
    startPick({ floorId, section: 'EXTENSION', sectionLabel });

  // แสดง error ใต้ tile ที่กดมา (แปลนหลัก/ส่วนต่อเติม) — fallback คือข้อความทั่วไปของหน้านั้น (แปลแล้ว)
  const setUploadError = (
    err: unknown,
    section: PlanSection,
    translate: (key: string) => string,
    fallback: string,
  ) => {
    const key = planUploadErrorKey(err, section);
    const message = key ? translate(key) : fallback;
    if (section === 'EXTENSION') extensionError.value = message;
    else newPlanError.value = message;
  };

  return {
    pendingPlan,
    newPlanError,
    extensionError,
    showExtensionDialog,
    extensionFloorOptions,
    defaultExtensionFloorId,
    takenExtensions,
    clearErrors,
    addPlanForFloor,
    openExtensionDialog,
    addExtensionPlan,
    setUploadError,
  };
}
