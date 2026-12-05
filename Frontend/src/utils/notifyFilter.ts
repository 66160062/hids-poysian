// HIDS ปิด toast แจ้งผลสำเร็จ/ข้อมูลทั่วไปไว้ตามดีไซน์ แต่ข้อผิดพลาดต้องเห็น — ไม่งั้นบันทึก/ลบ/อนุมัติที่ล้มเหลว
// หรือการกรอกไม่ครบที่ขวางการกดปุ่ม จะเงียบหายไปและผู้ใช้เข้าใจว่าทำสำเร็จแล้ว
// ใช้ type หรือ color 'negative' (ผิดพลาด) และ 'warning' (ทำต่อไม่ได้จนกว่าจะแก้) ตามที่ call site ทั้งระบบใช้อยู่
const VISIBLE_KINDS = new Set(['negative', 'warning']);

export function shouldShowNotify(opts: unknown): boolean {
  if (!opts || typeof opts !== 'object') return false;
  const { type, color } = opts as { type?: unknown; color?: unknown };
  return (
    (typeof type === 'string' && VISIBLE_KINDS.has(type)) ||
    (typeof color === 'string' && VISIBLE_KINDS.has(color))
  );
}
