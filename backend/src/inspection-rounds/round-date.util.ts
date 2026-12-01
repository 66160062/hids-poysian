import { BadRequestException } from '@nestjs/common';

const bangkokDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Bangkok',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const HAS_TIMEZONE = /(Z|[+-]\d{2}(:?\d{2})?)$/i;

function bangkokDateOf(instant: Date): string {
  return bangkokDateFormat.format(instant);
}

/** YYYY-MM-DD calendar date: literal for tz-less strings, Asia/Bangkok otherwise. */
function toCalendarDate(value: Date | string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const timePart = trimmed.slice(10);
    if (!HAS_TIMEZONE.test(timePart)) {
      return trimmed.slice(0, 10);
    }
    return bangkokDateOf(new Date(trimmed));
  }
  return bangkokDateOf(value);
}

/**
 * Backdated rounds (inspection already done) may use today or earlier;
 * regular rounds may use today or later. Compared by Bangkok calendar date.
 */
export function assertScheduledDateAllowed(
  scheduledDate: Date | string,
  isBackdated: boolean,
  now: Date = new Date(),
): void {
  const date = toCalendarDate(scheduledDate);
  const today = bangkokDateOf(now);

  if (isBackdated && date > today) {
    throw new BadRequestException('งานย้อนหลังต้องเลือกวันที่ไม่เกินวันนี้');
  }
  if (!isBackdated && date < today) {
    throw new BadRequestException('ไม่สามารถเลือกวันนัดหมายย้อนหลังได้');
  }
}
