export type LoginFailure = 'invalid' | 'unreachable';

// แยก "รหัสผิด" ออกจาก "ติดต่อเซิร์ฟเวอร์ไม่ได้" — ถ้ารวมกันผู้ใช้จะพิมพ์รหัสที่ถูกอยู่แล้วซ้ำๆ ตอนเน็ตหลุด/เซิร์ฟเวอร์ล่ม
export function classifyLoginError(err: unknown): LoginFailure {
  const status = (err as { response?: { status?: number } } | null)?.response?.status;
  if (status === 400 || status === 401) return 'invalid';
  return 'unreachable';
}

// /auth/login ตอบ 401 = "รหัสผิด" เสมอ ไม่ใช่ session หมดอายุ — หน้าโปรไฟล์ใช้ endpoint นี้ตรวจรหัสเดิมตอนเปลี่ยนรหัส
// ขณะล็อกอินอยู่ (แนบ token ปัจจุบันไปด้วย) ถ้านับเป็น session หมดอายุ ผู้ใช้จะโดนเตะออกแค่เพราะพิมพ์รหัสเดิมผิด
export function shouldExpireSessionOn401(
  request: { url?: string | undefined; authHeader?: string | undefined },
  currentToken: string | null,
): boolean {
  if (request.url && /(^|\/)auth\/login(\?|$)/.test(request.url)) return false;
  return isResponseForCurrentSession(request.authHeader, currentToken);
}

// คำตอบ 401 ที่มาช้าจาก request ของ session ก่อนหน้า (เช่นหน้า dashboard ที่หมดอายุยิงค้างไว้)
// ต้องไม่ไป logout session ที่ผู้ใช้เพิ่งล็อกอินใหม่
export function isResponseForCurrentSession(
  requestAuthHeader: string | undefined,
  currentToken: string | null,
): boolean {
  if (!requestAuthHeader || !currentToken) return false;
  return requestAuthHeader === `Bearer ${currentToken}`;
}
