// อ่านเวลาหมดอายุ (exp) จาก JWT ฝั่ง client เพื่อรู้ล่วงหน้าว่า session หมดแล้ว — ไม่ได้ตรวจลายเซ็น
// (backend ยังเป็นคนตัดสินจริง) ใช้แค่กันไม่ให้เปิดหน้าที่ต้องล็อกอินด้วย token ที่รู้อยู่แล้วว่าใช้ไม่ได้
const DEFAULT_SKEW_SECONDS = 30;
// ต่ออายุเมื่อ token อายุเกินนี้ — ไม่ต้องยิงทุกครั้งที่แตะจอ แต่เวลาที่เหลือยังใกล้เต็มเสมอระหว่างใช้งาน
const RENEW_AFTER_SECONDS = 15 * 60;

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

interface JwtClaims {
  sub?: unknown;
  iat?: unknown;
  exp?: unknown;
}

function readClaims(token: string): JwtClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    return JSON.parse(decodeBase64Url(parts[1])) as JwtClaims;
  } catch {
    return null;
  }
}

export function isRenewalDue(token: string, nowMs: number = Date.now()): boolean {
  const iat = readClaims(token)?.iat;
  return typeof iat === 'number' && nowMs / 1000 - iat >= RENEW_AFTER_SECONDS;
}

// true เมื่อ candidate เป็น token ที่ใหม่กว่าของผู้ใช้คนเดียวกัน
export function isNewerTokenForSameUser(candidate: string, current: string): boolean {
  const next = readClaims(candidate);
  const prev = readClaims(current);
  if (typeof next?.iat !== 'number' || typeof prev?.iat !== 'number') return false;
  return next.sub === prev.sub && next.iat > prev.iat;
}

export function isJwtExpired(
  token: string,
  nowMs: number = Date.now(),
  skewSeconds: number = DEFAULT_SKEW_SECONDS,
): boolean {
  const claims = readClaims(token);
  if (!claims) return true;
  if (typeof claims.exp !== 'number') return false;
  return claims.exp - skewSeconds <= nowMs / 1000;
}
