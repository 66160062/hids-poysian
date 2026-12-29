import { memoryStorage } from 'multer';

// รูปจากมือถือหลังบีบอัดฝั่ง client ไม่เกิน ~1MB เผื่อกรณีส่งต้นฉบับมาตรงๆ ไว้ที่ 15MB ต่อไฟล์
// (ไฟล์ถูกโหลดเข้า memory ทั้งก้อน ถ้าไม่จำกัด ไฟล์ใหญ่ไฟล์เดียวทำให้ server ล่มได้)
export const IMAGE_UPLOAD_OPTIONS = {
  storage: memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
};

// หน้าเว็บส่งไฟล์แปลนต้นฉบับมาโดยไม่บีบอัด แปลนที่สแกนมาจึงใหญ่กว่ารูปถ่ายมาก
export const HOUSE_PLAN_UPLOAD_OPTIONS = {
  storage: memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
};
