import { describe, it, expect } from 'vitest';
import { comparePlans, nextPlanFloor, planNameFor } from './planNames';

const th = 'th-TH';

describe('planNameFor', () => {
  it('keeps the floor name for a main plan in FLOORS layout', () => {
    expect(planNameFor({ label: 'ชั้น 2', labelEn: 'Floor 2' }, { section: 'MAIN', layout: 'FLOORS', locale: th })).toBe(
      'แปลนชั้น 2',
    );
  });

  it('names the first floor of a UNIT layout as the unit plan', () => {
    expect(planNameFor({ label: 'ชั้น 1', labelEn: 'Floor 1' }, { section: 'MAIN', layout: 'UNIT', locale: th })).toBe(
      'แปลนห้องชุด',
    );
    // ตรวจแบบ normalize เหมือน backend (ช่องว่างซ้อน/หัวท้าย)
    expect(planNameFor({ label: '  ชั้น   1 ' }, { section: 'MAIN', layout: 'UNIT', locale: th })).toBe('แปลนห้องชุด');
  });

  it('appends the floor for other floors of a UNIT layout', () => {
    expect(planNameFor({ label: 'ชั้น 2', labelEn: 'Floor 2' }, { section: 'MAIN', layout: 'UNIT', locale: th })).toBe(
      'แปลนห้องชุด ชั้น 2',
    );
  });

  it('appends the section label for an extension plan', () => {
    expect(
      planNameFor(
        { label: 'ชั้น 1', labelEn: 'Floor 1' },
        { section: 'EXTENSION', sectionLabel: ' ส่วนต่อเติมหลังบ้าน ', layout: 'FLOORS', locale: th },
      ),
    ).toBe('แปลนชั้น 1 - ส่วนต่อเติมหลังบ้าน');
  });

  it('builds English names with an en dash', () => {
    expect(
      planNameFor({ label: 'ชั้น 2', labelEn: 'Floor 2' }, { section: 'MAIN', layout: 'UNIT', locale: 'en-US' }),
    ).toBe('Unit Plan – Floor 2');
    expect(
      planNameFor(
        { label: 'ชั้น 1', labelEn: 'Floor 1' },
        { section: 'EXTENSION', sectionLabel: 'ระเบียง', layout: 'UNIT', locale: 'en-US' },
      ),
    ).toBe('Unit Plan – ระเบียง');
    expect(
      planNameFor({ label: 'ชั้น 1', labelEn: ' Floor 1 ' }, { section: 'MAIN', layout: 'FLOORS', locale: 'en-US' }),
    ).toBe('Floor 1 Plan');
  });

  it('falls back to the Thai name in English when the floor has no English label', () => {
    expect(planNameFor({ label: 'ชั้น 3' }, { section: 'MAIN', layout: 'UNIT', locale: 'en-US' })).toBe(
      'แปลนห้องชุด ชั้น 3',
    );
  });
});

describe('nextPlanFloor', () => {
  const floors = [
    { value: 1, label: 'ชั้น 1', order: 1 },
    { value: 2, label: 'ชั้น 2', order: 2 },
    { value: 99, label: 'ชั้นอื่นๆ', isOther: true, order: null },
  ];

  it('ignores extension plans when finding the next free floor', () => {
    expect(nextPlanFloor(floors, [{ floor: { floorId: 1 }, section: 'EXTENSION' }])?.value).toBe(1);
  });

  it('skips floors that already have a main plan (legacy plans without section count as main)', () => {
    expect(nextPlanFloor(floors, [{ floor: { floorId: 1 }, section: 'MAIN' }])?.value).toBe(2);
    expect(nextPlanFloor(floors, [{ floor: { floorId: 1 } }])?.value).toBe(2);
  });
});

describe('comparePlans', () => {
  it('orders by floor (nulls last), then main before extension, then insertion order', () => {
    const plans = [
      { id: 'a', floorOrder: null, section: 'MAIN' as const },
      { id: 'b', floorOrder: 1, section: 'EXTENSION' as const },
      { id: 'c', floorOrder: 2, section: 'MAIN' as const },
      { id: 'd', floorOrder: 1, section: 'MAIN' as const },
      { id: 'e', floorOrder: 1, section: 'EXTENSION' as const },
    ];
    expect([...plans].sort(comparePlans).map((p) => p.id)).toEqual(['d', 'b', 'e', 'c', 'a']);
  });
});
