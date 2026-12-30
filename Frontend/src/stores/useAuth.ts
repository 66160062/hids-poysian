import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api, LOGIN_ATTEMPT_TIMEOUT_MS, REQUEST_TIMEOUT_MS } from 'src/boot/axios';
import {
  classifyLoginError,
  isTransientServerError,
  type LoginFailure,
} from 'src/utils/authSession';
import { LocalStorage } from 'quasar';
import type { User } from 'src/models.ts';
import { invalidateCache } from 'src/utils/responseCache';
import { isJwtExpired, isNewerTokenForSameUser, isRenewalDue } from 'src/utils/jwt';

// เว้นระยะระหว่างความพยายามต่ออายุ เผื่อเน็ตหลุดหรือนาฬิกาเครื่องเพี้ยน จะได้ไม่ยิงทุกครั้งที่แตะจอ
const RENEW_ATTEMPT_INTERVAL_MS = 5 * 60_000;

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);
  const token = ref<string | null>(null);
  // true เมื่อหลุดออกเพราะ session หมดอายุ — หน้า login ใช้บอกผู้ใช้ว่าทำไมต้องเข้าใหม่
  const sessionExpired = ref(false);
  let lastRenewAttemptAt = 0;

  const isLogin = computed(() => !!token.value);
  const currentUser = computed(() => user.value);

  // Role helpers
  const isSuperAdmin = computed(() => user.value?.role === 'super_admin');
  const isBranchAdmin = computed(
    () => user.value?.role === 'admin' && !!user.value?.branchId,
  );
  const userBranchId = computed(() => user.value?.branchId ?? null);

  // ปลุกเซิร์ฟเวอร์ล่วงหน้าทันทีที่เปิดหน้า Login (ลดเวลารอตอน Render cold start) — ไม่บล็อก UI และไม่โยน error
  function warmUpServer(): void {
    void api.get('/', { timeout: 10_000 }).catch(() => {
      // เงียบไว้ เพราะเป็นเพียงการปลุกเซิร์ฟเวอร์เบื้องหลัง
    });
  }

  // คืน null เมื่อสำเร็จ หรือเหตุที่ล้มเหลว เพื่อให้หน้า login บอกผู้ใช้ได้ถูกว่ารหัสผิด เซิร์ฟเวอร์กำลังตื่น หรือติดต่อไม่ได้
  async function login(email: string, password: string): Promise<LoginFailure | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const maxAttempts = 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // อีเมลไม่สนตัวพิมพ์ — คีย์บอร์ดมือถือมักขึ้นต้นด้วยตัวใหญ่/เติมช่องว่างท้าย (ไม่ trim รหัสผ่าน)
        const res = await api.post(
          '/auth/login',
          { email: normalizedEmail, password },
          { timeout: LOGIN_ATTEMPT_TIMEOUT_MS },
        );

        invalidateCache();
        user.value = res.data.user;
        token.value = res.data.access_token;
        sessionExpired.value = false;

        LocalStorage.set('user', user.value);
        LocalStorage.set('token', token.value);

        return null;
      } catch (err) {
        if (attempt < maxAttempts && isTransientServerError(err)) {
          await new Promise((resolve) => setTimeout(resolve, 1_500));
          continue;
        }
        return classifyLoginError(err);
      }
    }

    return 'unreachable';
  }

  function logout() {
    invalidateCache(); // ไม่ให้ข้อมูลของผู้ใช้เดิมไปโผล่ให้คนที่ล็อกอินต่อ
    user.value = null;
    token.value = null;
    LocalStorage.remove('user');
    LocalStorage.remove('token');
    sessionExpired.value = false;
  }

  function expireSession() {
    logout();
    sessionExpired.value = true;
  }

  // token ของ staff มีอายุจำกัด (backend ตั้ง expiresIn ไว้) แต่ถูกเก็บใน LocalStorage ข้ามวัน —
  // ถ้าไม่ล้าง token ที่หมดอายุทิ้ง router จะคิดว่ายังล็อกอินอยู่ เปิด dashboard แล้วทุก request โดน 401 จนหน้าขึ้น error
  function dropExpiredSession(): void {
    if (token.value && isJwtExpired(token.value) && !adoptNewerSession()) expireSession();
  }

  // แต่ละแท็บถือ token ของตัวเอง — ถ้าอีกแท็บต่ออายุไปแล้วให้ใช้ตัวนั้น ไม่งั้นแท็บเก่าจะล้าง token ใหม่ทิ้งไปด้วย
  function adoptNewerSession(): boolean {
    const stored = LocalStorage.getItem<string>('token');
    if (!token.value || !stored || isJwtExpired(stored)) return false;
    if (!isNewerTokenForSameUser(stored, token.value)) return false;
    user.value = LocalStorage.getItem('user');
    token.value = stored;
    return true;
  }

  // เรียกเมื่อผู้ใช้แตะจอ/พิมพ์ — ล้มเหลวได้เงียบๆ เพราะ token เดิมยังใช้ได้ (401 จัดการใน boot/axios)
  async function renewSessionIfDue(): Promise<void> {
    if (!token.value || !isRenewalDue(token.value) || isJwtExpired(token.value)) return;
    if (adoptNewerSession() && !isRenewalDue(token.value)) return;
    if (Date.now() - lastRenewAttemptAt < RENEW_ATTEMPT_INTERVAL_MS) return;
    lastRenewAttemptAt = Date.now();

    const renewedFrom = token.value;
    try {
      const res = await api.post<{ access_token: string; user: User }>('/auth/renew', undefined, {
        timeout: REQUEST_TIMEOUT_MS,
      });
      // ออกจากระบบหรือเปลี่ยนผู้ใช้ไประหว่างรอคำตอบ — ห้ามปลุก session เดิมกลับมา
      if (token.value !== renewedFrom) return;
      user.value = { ...user.value, ...res.data.user };
      token.value = res.data.access_token;
      LocalStorage.set('user', user.value);
      LocalStorage.set('token', token.value);
    } catch {
      // ลองใหม่เมื่อผู้ใช้ใช้งานครั้งถัดไป
    }
  }

  function loadUserFromStorage() {
    user.value = LocalStorage.getItem('user');
    token.value = LocalStorage.getItem('token');
    dropExpiredSession();
  }

  loadUserFromStorage();

  return {
    user,
    token,
    isLogin,
    currentUser,
    isSuperAdmin,
    isBranchAdmin,
    userBranchId,
    login,
    warmUpServer,
    logout,
    dropExpiredSession,
    expireSession,
    adoptNewerSession,
    renewSessionIfDue,
    sessionExpired,
  };
});

