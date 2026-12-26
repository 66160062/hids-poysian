import { defineBoot } from '#q-app/wrappers';
import { useAuthStore } from 'src/stores/useAuth';

// ต่ออายุจากการใช้งานจริงของคนเท่านั้น ไม่ผูกกับ request — หน้าที่เปิดทิ้งไว้แล้ว poll เองต้องหมดอายุตามปกติ
export default defineBoot(() => {
  const auth = useAuthStore();
  const onActivity = () => void auth.renewSessionIfDue();

  for (const event of ['pointerdown', 'keydown']) {
    window.addEventListener(event, onActivity, { capture: true, passive: true });
  }
});
