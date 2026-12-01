// ชื่อแปลนและลำดับแปลน (pure function ไม่พึ่ง i18n/axios จึงเทสได้ตรงๆ)
// กฎการตั้งชื่อต้องตรงกับ backend HousePlansService.planNamesFor ทุกตัวอักษร

export type PlanSection = 'MAIN' | 'EXTENSION';
export type PlanLayout = 'FLOORS' | 'UNIT';

export const EXTENSION_PRESETS_FLOORS = [
  'ส่วนต่อเติมหน้าบ้าน',
  'ส่วนต่อเติมหลังบ้าน',
  'ส่วนต่อเติมข้างบ้าน',
  'เรือนรับรอง',
  'โรงจอดรถ',
];
export const EXTENSION_PRESETS_UNIT = ['ระเบียง', 'ห้องเก็บของ'];

// เหมือน backend normalizeFloorLabel: ตัดช่องว่างหัวท้าย ยุบช่องว่างซ้อน และไม่สนตัวพิมพ์
export function normalizeLabel(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('th');
}

// ห้องชุดชั้นแรก = ชั้น 1 (ดูทั้งชื่อไทยและอังกฤษ)
export function isFirstUnitLevel(floor: { label: string; labelEn?: string | null }): boolean {
  const labelEn = floor.labelEn?.trim() || null;
  return normalizeLabel(floor.label) === 'ชั้น 1' || (labelEn !== null && normalizeLabel(labelEn) === 'floor 1');
}

export function planNameFor(
  floor: { label: string; labelEn?: string | null; floorOrder?: number | null },
  opts: { section: PlanSection; sectionLabel?: string | null; layout: PlanLayout; locale: string },
): string {
  const label = floor.label.trim();
  const labelEn = floor.labelEn?.trim() || null;
  let name: string;
  let nameEn: string | null;
  if (opts.layout === 'UNIT') {
    const isFirst = isFirstUnitLevel(floor);
    name = isFirst ? 'แปลนห้องชุด' : `แปลนห้องชุด ${label}`;
    nameEn = isFirst ? 'Unit Plan' : labelEn ? `Unit Plan – ${labelEn}` : null;
  } else {
    name = `แปลน${label}`;
    nameEn = labelEn ? `${labelEn} Plan` : null;
  }
  const ext = opts.sectionLabel?.trim();
  if (opts.section === 'EXTENSION' && ext) {
    name = `${name} - ${ext}`;
    nameEn = nameEn ? `${nameEn} – ${ext}` : null;
  }
  // ไม่มีชื่ออังกฤษ (ชั้นที่ไม่มี labelEn) ใช้ชื่อไทยแทน เหมือน localizedText
  return opts.locale.startsWith('en') && nameEn ? nameEn : name;
}

// แปลนที่ไม่มี section (ข้อมูลเก่า/ยังไม่รู้) นับเป็นแปลนหลัก
export function isMainPlan(plan: { section?: PlanSection | null }): boolean {
  return (plan.section ?? 'MAIN') === 'MAIN';
}

type FloorOption = { value: number; label: string; isOther?: boolean; order?: number | null };

// แปลนหลักเรียงตามชั้นแบบตายตัว: รูปแรก = ชั้น 1, รูปถัดไป = ชั้น 2 ... ชั้น 10 แล้วชั้นลอย (ตาม floor_order)
// ใช้เฉพาะชั้นมาตรฐาน (มี order) ไม่รวม "อื่นๆ" และชั้นที่ผู้ตรวจพิมพ์เอง ส่วนต่อเติมไม่นับ
// ถ้าลบแปลนชั้นกลางทิ้ง ช่อง "+" จะเติมชั้นที่ว่างที่ต่ำสุดก่อน คืน null เมื่อทุกชั้นมีแปลนแล้ว
export function nextPlanFloor<T extends FloorOption>(
  floors: T[],
  plans: { floor?: { floorId: number } | null; section?: PlanSection | null }[],
): T | null {
  const taken = new Set(plans.flatMap((p) => (p.floor && isMainPlan(p) ? [p.floor.floorId] : [])));
  const standard = floors
    .filter((f) => !f.isOther && f.order != null)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return standard.find((f) => !taken.has(f.value)) ?? null;
}

// ลำดับเดียวกับ backend findByJob: ชั้น (ไม่มีชั้นอยู่ท้าย) → แปลนหลักก่อนส่วนต่อเติม
// ใช้กับ Array.sort (stable) จึงคงลำดับที่เพิ่มเข้ามาไว้เมื่อเท่ากัน
export function comparePlans(
  a: { floorOrder?: number | null; section?: PlanSection | null },
  b: { floorOrder?: number | null; section?: PlanSection | null },
): number {
  const fa = a.floorOrder ?? Number.MAX_SAFE_INTEGER;
  const fb = b.floorOrder ?? Number.MAX_SAFE_INTEGER;
  if (fa !== fb) return fa - fb;
  return Number(!isMainPlan(a)) - Number(!isMainPlan(b));
}

// ชื่อส่วนต่อเติมซ้ำในชั้นเดียวกันไหม (เทียบแบบเดียวกับ backend)
export function isExtensionLabelTaken(
  taken: { floorId: number; sectionLabel: string }[],
  floorId: number | null | undefined,
  sectionLabel: string,
): boolean {
  if (floorId == null) return false;
  const target = normalizeLabel(sectionLabel);
  return !!target && taken.some((x) => x.floorId === floorId && normalizeLabel(x.sectionLabel) === target);
}
