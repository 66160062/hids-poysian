export type LoginFailure = 'invalid' | 'unreachable';

// แยก "รหัสผิด" ออกจาก "ติดต่อเซิร์ฟเวอร์ไม่ได้" — ถ้ารวมกันผู้ใช้จะพิมพ์รหัสที่ถูกอยู่แล้วซ้ำๆ ตอนเน็ตหลุด/เซิร์ฟเวอร์ล่ม
export function classifyLoginError(err: unknown): LoginFailure {
  const status = (err as { response?: { status?: number } } | null)?.response?.status;
  if (status === 400 || status === 401) return 'invalid';
  return 'unreachable';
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
