import { defineBoot } from '#q-app/wrappers';
import axios, { type AxiosInstance } from 'axios';
import { useAuthStore } from 'src/stores/useAuth';
import { shouldExpireSessionOn401 } from 'src/utils/authSession';

declare module 'vue' {
  interface ComponentCustomProperties {
    $axios: AxiosInstance;
    $api: AxiosInstance;
  }
}

// Be careful when using SSR for cross-request state pollution
// due to creating a Singleton instance here;
// If any client changes this (global) instance, it might be a
// good idea to move this instance creation inside of the
// "export default () => {}" function below (which runs individually
// for each client)
// timeout สำหรับ flow ตรวจหน้างาน (สัญญาณอ่อน) ไม่ให้ request ค้างตลอดกาล: loader ไม่หาย, การ์ดค้าง "กำลังบันทึก"
// ใส่เป็นราย request ไม่ตั้งเป็นค่า default เพราะบาง request ใช้เวลานานโดยธรรมชาติ (สร้าง PDF/AI, อัปโหลดแปลน)
export const REQUEST_TIMEOUT_MS = 20_000;
// timeout ต่อครั้งของการล็อกอิน — รองรับ Render cold start ที่อาจใช้เวลา 30–60+ วินาที (ใช้คู่กับ auto-retry 1 ครั้ง)
export const LOGIN_ATTEMPT_TIMEOUT_MS = 35_000;
// timeout สำหรับหน้าหลัก (Dashboard) เพื่อไม่ให้ loading spinner ค้างตลอดกาล
export const DASHBOARD_TIMEOUT_MS = 30_000;
// อัปโหลดรูปผ่าน 4G ช้าใช้เวลานานกว่า request ทั่วไป
export const UPLOAD_TIMEOUT_MS = 60_000;

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

export default defineBoot(({ app, router }) => {
  // ⭐ เพิ่ม Request Interceptor (แนบ JWT Token)
  api.interceptors.request.use((config) => {
    const auth = useAuthStore();

    if (auth.token) {
      config.headers.Authorization = `Bearer ${auth.token}`;
    }

    return config;
  });

  // ⭐ เพิ่ม Response Interceptor (เช็ค 401)
  api.interceptors.response.use(
    (response) => {
      return response;
    },
    (error) => {
      if (error.response?.status === 401) {
        const auth = useAuthStore();
        const config = (error as { config?: { url?: string; headers?: Record<string, unknown> } })
          .config;
        const requestAuth = config?.headers?.Authorization;
        // ทิ้ง session เฉพาะเมื่อ 401 มาจาก request ที่ส่ง token ของ session ปัจจุบันจริง และไม่ใช่ /auth/login
        // (คำตอบช้าจาก session เก่า หรือการตรวจรหัสเดิมที่หน้าโปรไฟล์ ต้องไม่เตะคนที่ยังใช้งานอยู่)
        const isCurrentSession = shouldExpireSessionOn401(
          {
            url: config?.url,
            authHeader: typeof requestAuth === 'string' ? requestAuth : undefined,
          },
          auth.token,
        );
        if (isCurrentSession && !auth.adoptNewerSession()) {
          auth.expireSession();
          // พาไปหน้า login แทนที่จะปล่อยหน้าค้างโชว์ error (ไม่แตะลูกค้า/ผู้รับเหมาที่เข้าผ่านลิงก์)
          const current = router.currentRoute.value;
          if (current.path !== '/login' && !current.meta.publicLink) {
            void router.replace('/login');
          }
        }
      }

      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    },
  );

  // for use inside Vue files (Options API) through this.$axios and this.$api
  app.config.globalProperties.$axios = axios;

  // this.$api
  app.config.globalProperties.$api = api;
});

export { api };
