// หลัง deploy ใหม่ ไฟล์ JS/CSS ของหน้าที่โหลดแบบ lazy มีชื่อ (hash) เปลี่ยน — แท็บที่เปิดค้างไว้จะขอไฟล์ชื่อเก่า
// ที่ไม่มีแล้ว การเปลี่ยนหน้าจึงพังเงียบหรือได้หน้าขาว ใช้ฟังก์ชันนี้แยก error แบบนี้ออกมาเพื่อสั่งรีโหลดหน้า
const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /unable to preload css/i,
  /loading (css )?chunk .* failed/i,
];

export function isChunkLoadError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const { name, message } = err as { name?: unknown; message?: unknown };
  if (name === 'ChunkLoadError') return true;
  if (typeof message !== 'string') return false;
  return CHUNK_ERROR_PATTERNS.some((re) => re.test(message));
}
