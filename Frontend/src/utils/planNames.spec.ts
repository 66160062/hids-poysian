import { describe, it, expect } from 'vitest';
import {
  comparePlans,
  defaultExtensionFloorOf,
  isExtensionLabelTaken,
  nextPlanFloor,
  planNameFor,
  planUploadErrorKey,
  sortPlanItems,
  takenExtensionsOf,
} from './planNames';

const th = 'th-TH';

describe('planNameFor', () => {
  it('keeps the floor name for a main plan in FLOORS layout', () => {
    expect(
      planNameFor(
        { label: 'ชั้น 2', labelEn: 'Floor 2' },
        { section: 'MAIN', layout: 'FLOORS', locale: th },
      ),
    ).toBe('แปลนชั้น 2');
  });

  it('names the first floor of a UNIT layout as the unit plan', () => {
    expect(
      planNameFor(
        { label: 'ชั้น 1', labelEn: 'Floor 1' },
        { section: 'MAIN', layout: 'UNIT', locale: th },
      ),
    ).toBe('แปลนห้องชุด');
    // ตรวจแบบ normalize เหมือน backend (ช่องว่างซ้อน/หัวท้าย)
    expect(
      planNameFor({ label: '  ชั้น   1 ' }, { section: 'MAIN', layout: 'UNIT', locale: th }),
    ).toBe('แปลนห้องชุด');
  });

  it('appends the floor for other floors of a UNIT layout', () => {
    expect(
      planNameFor(
        { label: 'ชั้น 2', labelEn: 'Floor 2' },
        { section: 'MAIN', layout: 'UNIT', locale: th },
      ),
    ).toBe('แปลนห้องชุด ชั้น 2');
  });

  it('appends the section label for an extension plan', () => {
    expect(
      planNameFor(
        { label: 'ชั้น 1', labelEn: 'Floor 1' },
        {
          section: 'EXTENSION',
          sectionLabel: ' ส่วนต่อเติมหลังบ้าน ',
          layout: 'FLOORS',
          locale: th,
        },
      ),
    ).toBe('แปลนชั้น 1 - ส่วนต่อเติมหลังบ้าน');
  });

  it('builds English names with an en dash', () => {
    expect(
      planNameFor(
        { label: 'ชั้น 2', labelEn: 'Floor 2' },
        { section: 'MAIN', layout: 'UNIT', locale: 'en-US' },
      ),
    ).toBe('Unit Plan – Floor 2');
    expect(
      planNameFor(
        { label: 'ชั้น 1', labelEn: 'Floor 1' },
        { section: 'EXTENSION', sectionLabel: 'ระเบียง', layout: 'UNIT', locale: 'en-US' },
      ),
    ).toBe('Unit Plan – ระเบียง');
    expect(
      planNameFor(
        { label: 'ชั้น 1', labelEn: ' Floor 1 ' },
        { section: 'MAIN', layout: 'FLOORS', locale: 'en-US' },
      ),
    ).toBe('Floor 1 Plan');
  });

  it('falls back to the Thai name in English when the floor has no English label', () => {
    expect(
      planNameFor({ label: 'ชั้น 3' }, { section: 'MAIN', layout: 'UNIT', locale: 'en-US' }),
    ).toBe('แปลนห้องชุด ชั้น 3');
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

describe('isExtensionLabelTaken', () => {
  const taken = [
    { floorId: 1, sectionLabel: 'ส่วนต่อเติม หลังบ้าน' },
    { floorId: 1, sectionLabel: 'Car Port' },
  ];

  it('compares after trimming and collapsing spaces', () => {
    expect(isExtensionLabelTaken(taken, 1, ' ส่วนต่อเติม  หลังบ้าน ')).toBe(true);
  });

  it('ignores letter case', () => {
    expect(isExtensionLabelTaken(taken, 1, 'car port')).toBe(true);
  });

  it('only clashes on the same floor and with a non-empty label', () => {
    expect(isExtensionLabelTaken(taken, 2, 'Car Port')).toBe(false);
    expect(isExtensionLabelTaken(taken, 1, '   ')).toBe(false);
    expect(isExtensionLabelTaken(taken, null, 'Car Port')).toBe(false);
  });
});

describe('plan grid helpers', () => {
  const floors = [
    { value: 10, label: 'ชั้น 1', order: 1 },
    { value: 20, label: 'ชั้น 2', order: 2 },
  ];

  it('sortPlanItems orders by floor option order, main first, floorless last', () => {
    const plans = [
      { id: 'x', floor: null, section: 'MAIN' as const },
      { id: 'b', floor: { floorId: 20 }, section: 'MAIN' as const },
      { id: 'e', floor: { floorId: 10 }, section: 'EXTENSION' as const },
      { id: 'a', floor: { floorId: 10 }, section: 'MAIN' as const },
      // ชั้นที่ไม่อยู่ใน floorOptions ใช้ floorOrder ที่มากับแปลน
      { id: 'c', floor: { floorId: 99, floorOrder: 5 }, section: 'MAIN' as const },
    ];
    expect(sortPlanItems(plans, floors).map((p) => p.id)).toEqual(['a', 'e', 'b', 'c', 'x']);
  });

  it('takenExtensionsOf lists only labelled extensions with a floor', () => {
    expect(
      takenExtensionsOf([
        { floor: { floorId: 10 }, section: 'MAIN' },
        { floor: { floorId: 10 }, section: 'EXTENSION', sectionLabel: 'โรงจอดรถ' },
        { floor: null, section: 'EXTENSION', sectionLabel: 'ระเบียง' },
      ]),
    ).toEqual([{ floorId: 10, sectionLabel: 'โรงจอดรถ' }]);
  });

  it('defaultExtensionFloorOf picks the lowest floor that has a main plan', () => {
    expect(
      defaultExtensionFloorOf(
        [
          { floor: { floorId: 20 }, section: 'MAIN' },
          { floor: { floorId: 10 }, section: 'EXTENSION', sectionLabel: 'โรงจอดรถ' },
        ],
        floors,
      ),
    ).toBe(20);
    expect(defaultExtensionFloorOf([], floors)).toBeNull();
  });
});

describe('planUploadErrorKey', () => {
  const err = (status: number) => ({ response: { status } });

  it('maps 409 by the section that was sent', () => {
    expect(planUploadErrorKey(err(409), 'MAIN')).toBe('components.planPosition.floorTaken');
    expect(planUploadErrorKey(err(409), 'EXTENSION')).toBe('components.planPosition.extensionNameTaken');
  });

  it('maps 400 only for extensions', () => {
    expect(planUploadErrorKey(err(400), 'EXTENSION')).toBe('components.planPosition.extensionNameRequired');
    expect(planUploadErrorKey(err(400), 'MAIN')).toBeNull();
  });

  it('returns null for other errors so the page uses its generic message', () => {
    expect(planUploadErrorKey(err(500), 'EXTENSION')).toBeNull();
    expect(planUploadErrorKey(new Error('network'), 'MAIN')).toBeNull();
  });
});
