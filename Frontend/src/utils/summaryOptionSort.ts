const HOUSE_DIRECTION_ORDER: ReadonlyMap<string, number> = new Map([
  ['เหนือ', 0],
  ['ใต้', 1],
  ['ตะวันออก', 2],
  ['ตะวันตก', 3],
  ['ตะวันออกเฉียงเหนือ', 4],
  ['ตะวันออกเฉียงใต้', 5],
  ['ตะวันตกเฉียงใต้', 6],
  ['ตะวันตกเฉียงเหนือ', 7],
]);

const LEADING_NUMBER_RE = /^\s*(\d+(?:\.\d+)?)/;

function extractLeadingNumber(value: string | null | undefined): number | null {
  const match = LEADING_NUMBER_RE.exec(value ?? '');
  if (!match?.[1]) return null;
  const parsed = Number.parseFloat(match[1]);
  return Number.isNaN(parsed) ? null : parsed;
}

export interface SortableSummaryOption {
  optionId: number;
  value: string;
  group?: string | null;
  sortOrder?: number;
}

// จัดเรียงตัวเลือกแบบ 2 ชั้น: ล็อกลำดับกลุ่มตาม MIN(optionId) ของกลุ่ม + เรียงตัวเลือกตัวเลขจากน้อยไปมากภายในกลุ่ม
export function sortSummaryOptions<T extends SortableSummaryOption>(
  options: readonly T[] | null | undefined,
  templateLabel?: string | null,
): T[] {
  if (!Array.isArray(options) || options.length === 0) return [];

  const groupMinId = new Map<string, number>();
  for (const opt of options) {
    const key = (opt.group ?? '').trim();
    const prev = groupMinId.get(key);
    if (prev === undefined || opt.optionId < prev) {
      groupMinId.set(key, opt.optionId);
    }
  }

  const isHouseDirection = templateLabel?.trim() === 'ทิศทางของบ้าน';

  return [...options].sort((a, b) => {
    const groupA = (a.group ?? '').trim();
    const groupB = (b.group ?? '').trim();
    if (groupA !== groupB) {
      return (
        (groupMinId.get(groupA) ?? Number.MAX_SAFE_INTEGER) -
        (groupMinId.get(groupB) ?? Number.MAX_SAFE_INTEGER)
      );
    }

    const orderA = a.sortOrder ?? 0;
    const orderB = b.sortOrder ?? 0;
    if (orderA !== orderB) return orderA - orderB;

    if (orderA === 0 && orderB === 0 && isHouseDirection) {
      const rankA = HOUSE_DIRECTION_ORDER.get(a.value?.trim() ?? '');
      const rankB = HOUSE_DIRECTION_ORDER.get(b.value?.trim() ?? '');
      if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
      if (rankA !== undefined) return -1;
      if (rankB !== undefined) return 1;
    }

    const numA = extractLeadingNumber(a.value);
    const numB = extractLeadingNumber(b.value);
    if (numA !== null && numB !== null) {
      if (numA !== numB) return numA - numB;
      const cmp = (a.value ?? '').localeCompare(b.value ?? '', undefined, {
        numeric: true,
      });
      if (cmp !== 0) return cmp;
    }

    return a.optionId - b.optionId;
  });
}
