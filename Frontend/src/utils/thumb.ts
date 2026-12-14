// รูปต้นฉบับใน Storage กว้างถึง 1920px แต่ในรายการแสดงแค่ไม่กี่ร้อย px บนมือถือ
// ขอรูปย่อจาก backend (GET /images/thumb ย่อครั้งเดียวแล้วเก็บไว้ใน Storage) โหลดเร็วกว่าหลายเท่า
// ใช้ตรรกะเดียวกับ resolveImageUrl ใน DefectReport.vue

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const STORAGE_PUBLIC_PREFIX = '/storage/v1/object/public/';

// ต้องตรงกับ ALLOWED_THUMB_WIDTHS ฝั่ง backend (storage.service.ts)
export type ThumbWidth = 400 | 600 | 720 | 1200;

declare global {
  interface Window {
    // Puppeteer (backend/src/reports/reports.service.ts) ฉีดแผนที่ URL ต้นฉบับ → URL รูปย่อโดยตรงบน Storage
    // เพื่อข้ามการยิง /images/thumb (302 redirect) หลายสิบครั้งตอนสร้าง PDF
    __REPORT_THUMB_MAP__?: Record<string, string>;
  }
}

export function resolveImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return /^(https?:|data:|blob:)/.test(path) ? path : `${apiUrl}${path}`;
}

// รูปที่ยังไม่อยู่ใน Storage (blob: ตอนกำลังบันทึก, path เก่า) ใช้ URL เดิม
export function thumbUrl(path: string | null | undefined, width: ThumbWidth = 400): string | null {
  const resolved = resolveImageUrl(path);
  if (!resolved) return null;
  const thumbMap = typeof window !== 'undefined' ? window.__REPORT_THUMB_MAP__ : undefined;
  if (thumbMap) {
    const mapped = thumbMap[resolved] ?? (path ? thumbMap[path] : undefined);
    if (mapped) return resolveImageUrl(mapped);
  }
  if (!resolved.includes(STORAGE_PUBLIC_PREFIX)) return resolved;
  return `${apiUrl}/images/thumb?w=${width}&src=${encodeURIComponent(resolved)}`;
}
