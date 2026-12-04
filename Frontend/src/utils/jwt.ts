// อ่านเวลาหมดอายุ (exp) จาก JWT ฝั่ง client เพื่อรู้ล่วงหน้าว่า session หมดแล้ว — ไม่ได้ตรวจลายเซ็น
// (backend ยังเป็นคนตัดสินจริง) ใช้แค่กันไม่ให้เปิดหน้าที่ต้องล็อกอินด้วย token ที่รู้อยู่แล้วว่าใช้ไม่ได้
const DEFAULT_SKEW_SECONDS = 30;

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function isJwtExpired(
  token: string,
  nowMs: number = Date.now(),
  skewSeconds: number = DEFAULT_SKEW_SECONDS,
): boolean {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return true;
  try {
    const payload = JSON.parse(decodeBase64Url(parts[1])) as { exp?: unknown };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp - skewSeconds <= nowMs / 1000;
  } catch {
    return true;
  }
}
