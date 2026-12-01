import { BadRequestException } from '@nestjs/common';
import { assertScheduledDateAllowed } from './round-date.util';

describe('assertScheduledDateAllowed', () => {
  const now = new Date('2026-12-01T10:00:00+07:00');

  it('allows a past date for a backdated round', () => {
    expect(() =>
      assertScheduledDateAllowed('2026-11-15', true, now),
    ).not.toThrow();
  });

  it('allows today for a backdated round', () => {
    expect(() =>
      assertScheduledDateAllowed('2026-12-01', true, now),
    ).not.toThrow();
  });

  it('rejects a future date for a backdated round', () => {
    expect(() => assertScheduledDateAllowed('2026-12-02', true, now)).toThrow(
      new BadRequestException('งานย้อนหลังต้องเลือกวันที่ไม่เกินวันนี้'),
    );
  });

  it('rejects a past date for a regular round', () => {
    expect(() => assertScheduledDateAllowed('2026-11-30', false, now)).toThrow(
      new BadRequestException('ไม่สามารถเลือกวันนัดหมายย้อนหลังได้'),
    );
  });

  it('uses the literal date of a timezone-less datetime string', () => {
    expect(() =>
      assertScheduledDateAllowed('2026-12-01 09:00:00', false, now),
    ).not.toThrow();
  });

  it('converts a Z string to the Bangkok calendar date', () => {
    expect(() =>
      assertScheduledDateAllowed('2026-11-30T23:30:00Z', false, now),
    ).not.toThrow();
  });

  it('converts a Date instant to the Bangkok calendar date', () => {
    expect(() =>
      assertScheduledDateAllowed(new Date('2026-11-30T23:30:00Z'), false, now),
    ).not.toThrow();
  });
});
