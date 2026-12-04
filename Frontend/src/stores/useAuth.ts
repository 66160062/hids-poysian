import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from 'src/boot/axios';
import { LocalStorage } from 'quasar';
import type { User } from 'src/models.ts';
import { invalidateCache } from 'src/utils/responseCache';
import { isJwtExpired } from 'src/utils/jwt';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);
  const token = ref<string | null>(null);
  // true เมื่อหลุดออกเพราะ session หมดอายุ — หน้า login ใช้บอกผู้ใช้ว่าทำไมต้องเข้าใหม่
  const sessionExpired = ref(false);

  const isLogin = computed(() => !!token.value);
  const currentUser = computed(() => user.value);

  // Role helpers
  const isSuperAdmin = computed(() => user.value?.role === 'super_admin');
  const isBranchAdmin = computed(
    () => user.value?.role === 'admin' && !!user.value?.branchId,
  );
  const userBranchId = computed(() => user.value?.branchId ?? null);

  async function login(email: string, password: string): Promise<boolean> {
    try {
      console.log('Calling:', api.defaults.baseURL + '/auth/login');
      const res = await api.post('/auth/login', { email, password });

      invalidateCache();
      user.value = res.data.user;
      token.value = res.data.access_token;
      sessionExpired.value = false;

      LocalStorage.set('user', user.value);
      LocalStorage.set('token', token.value);

      return true;
    } catch (err) {
      console.error('Login Error:', err);
      return false;
    }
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
    if (token.value && isJwtExpired(token.value)) expireSession();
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
    logout,
    dropExpiredSession,
    expireSession,
    sessionExpired,
  };
});

