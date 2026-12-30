export type LoginFailure = 'invalid' | 'timeout' | 'unreachable';

interface HttpErrorLike {
  code?: string;
  message?: string;
  response?: { status?: number };
}

function getHttpStatus(err: unknown): number | undefined {
  return (err as HttpErrorLike | null)?.response?.status;
}

function isTimeoutError(err: unknown): boolean {
  const e = err as HttpErrorLike | null;
  if (!e) return false;
  if (e.code === 'ECONNABORTED' || e.code === 'ETIMEDOUT') return true;
  return typeof e.message === 'string' && /timeout/i.test(e.message);
}

// error ชั่วคราวที่มักเกิดตอนเซิร์ฟเวอร์กำลังตื่น (Render cold start) หรือกำลังรีสตาร์ท — ควรลองใหม่ได้อัตโนมัติ
export function isTransientServerError(err: unknown): boolean {
  const status = getHttpStatus(err);
  if (status === 502 || status === 503 || status === 504) return true;
  if (status !== undefined) return false;
  return isTimeoutError(err) || typeof (err as HttpErrorLike | null)?.message === 'string';
}

// แยก "รหัสผิด" ออกจาก "เซิร์ฟเวอร์ตอบช้า/กำลังปลุก" และ "ติดต่อเซิร์ฟเวอร์ไม่ได้"
// เพื่อไม่ให้ผู้ใช้พิมพ์รหัสที่ถูกอยู่แล้วซ้ำๆ หรือเข้าใจผิดว่าเน็ตตัวเองเสียตอนเซิร์ฟเวอร์กำลังตื่น
export function classifyLoginError(err: unknown): LoginFailure {
  const status = getHttpStatus(err);
  if (status === 400 || status === 401) return 'invalid';
  if (status === 502 || status === 503 || status === 504 || isTimeoutError(err)) {
    return 'timeout';
  }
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
