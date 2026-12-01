import { isAxiosError } from 'axios';
import type { HousePlan } from 'src/models';
import { currentLocale, localizedText } from 'src/composables/useLocalizedField';
import { planNameFor, type PlanLayout } from 'src/utils/planNames';

export { nextPlanFloor, comparePlans, isMainPlan } from 'src/utils/planNames';

// ชื่อแปลนที่โชว์ = ชื่อที่เก็บไว้ (backend ตั้งจากชั้น/ชนิดแปลน/ชื่อส่วนต่อเติมทุกครั้งที่สร้าง/ย้ายชั้น และแปลนเก่ามีชื่อเดิม เช่น "แปลนบ้าน 1")
// แปลนที่ยังไม่มีชื่อ (ไม่ควรเกิด) จึงค่อยถอยไปคำนวณจากชั้น
export function planDisplayName(
  plan: Pick<HousePlan, 'name' | 'nameEn' | 'floor'> & Partial<Pick<HousePlan, 'section' | 'sectionLabel'>>,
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
export function isUnitLayout(houseType: { planLayout?: PlanLayout | null } | null | undefined): boolean {
  return houseType?.planLayout === 'UNIT';
}

// 409 จาก backend = ชั้นนั้นมีแปลนหลักแล้ว หรือมีส่วนต่อเติมชื่อนี้แล้ว (แยกตาม section ที่ส่งไป)
export function isFloorTakenError(err: unknown): boolean {
  return isAxiosError(err) && err.response?.status === 409;
}

// 400 จาก backend ตอนเพิ่มส่วนต่อเติม = ไม่มีชื่อส่วนต่อเติม
export function isBadRequestError(err: unknown): boolean {
  return isAxiosError(err) && err.response?.status === 400;
}
