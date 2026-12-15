import { describe, expect, it } from 'vitest';
import { sortSummaryOptions } from './summaryOptionSort';

describe('sortSummaryOptions', () => {
  it('preserves group order by earliest optionId and sorts numeric options ascending', () => {
    const input = [
      { optionId: 61, group: 'จำนวนสายไฟ', value: '2 Pole' },
      { optionId: 36, group: 'การติดตั้ง', value: 'ติดตั้งเรียบร้อย' },
      { optionId: 37, group: 'การติดตั้ง', value: 'ยังไม่ได้ติดตั้ง' },
      { optionId: 38, group: 'ขนาดเมนเบรคเกอร์', value: '100 แอมป์' },
      { optionId: 39, group: 'ขนาดเมนเบรคเกอร์', value: '150 แอมป์' },
      { optionId: 62, group: 'ขนาดเมนเบรคเกอร์', value: '50 แอมป์' },
      { optionId: 40, group: 'จำนวนสายไฟ', value: '1 Pole' },
      { optionId: 41, group: 'จำนวนสายไฟ', value: '3 Pole' },
    ];

    const sorted = sortSummaryOptions(input, 'มิเตอร์ไฟฟ้า');

    expect(sorted.map((o) => `${o.group}:${o.value}`)).toEqual([
      'การติดตั้ง:ติดตั้งเรียบร้อย',
      'การติดตั้ง:ยังไม่ได้ติดตั้ง',
      'ขนาดเมนเบรคเกอร์:50 แอมป์',
      'ขนาดเมนเบรคเกอร์:100 แอมป์',
      'ขนาดเมนเบรคเกอร์:150 แอมป์',
      'จำนวนสายไฟ:1 Pole',
      'จำนวนสายไฟ:2 Pole',
      'จำนวนสายไฟ:3 Pole',
    ]);
  });

  it('sorts house directions in canonical 4 cardinal + 4 intercardinal order', () => {
    const input = [
      { optionId: 60, group: 'ทิศทาง', value: 'ตะวันออกเฉียงใต้' },
      { optionId: 1, group: 'ทิศทาง', value: 'เหนือ' },
      { optionId: 5, group: 'ทิศทาง', value: 'ตะวันตกเฉียงใต้' },
      { optionId: 6, group: 'ทิศทาง', value: 'ตะวันออกเฉียงเหนือ' },
      { optionId: 2, group: 'ทิศทาง', value: 'ใต้' },
      { optionId: 59, group: 'ทิศทาง', value: 'ตะวันตกเฉียงเหนือ' },
      { optionId: 3, group: 'ทิศทาง', value: 'ตะวันออก' },
      { optionId: 4, group: 'ทิศทาง', value: 'ตะวันตก' },
    ];

    const sorted = sortSummaryOptions(input, 'ทิศทางของบ้าน');

    expect(sorted.map((o) => o.value)).toEqual([
      'เหนือ',
      'ใต้',
      'ตะวันออก',
      'ตะวันตก',
      'ตะวันออกเฉียงเหนือ',
      'ตะวันออกเฉียงใต้',
      'ตะวันตกเฉียงใต้',
      'ตะวันตกเฉียงเหนือ',
    ]);
  });
});
