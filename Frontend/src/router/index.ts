import { defineRouter } from '#q-app/wrappers';
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';
import routes from './routes';
import { useAuthStore } from 'src/stores/useAuth';
import { isChunkLoadError } from 'src/utils/chunkError';

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

const roleHome: Record<string, string> = {
  super_admin: '/admin',
  admin: '/admin',
  inspector: '/inspector/Inspectsdashboard',
  customer: '/customer',
};

export default defineRouter(function (/* { store, ssrContext } */) {
  const createHistory = process.env.SERVER
    ? createMemoryHistory
    : process.env.VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory;

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Leave this as is and make changes in quasar.conf.js instead!
    // quasar.conf.js -> build -> vueRouterMode
    // quasar.conf.js -> build -> publicPath
    history: createHistory(process.env.VUE_ROUTER_BASE),
  });
  // 🔐 Route Guard
  Router.beforeEach((to, from, next) => {
    const auth = useAuthStore();
    // แท็บที่เปิดค้างไว้ข้ามคืน token อาจหมดอายุระหว่างใช้งาน — เช็คทุกครั้งที่เปลี่ยนหน้า
    auth.dropExpiredSession();

    if (to.meta.publicLink) {
      next();
      return;
    }

    // login แล้วไม่ให้กลับมาหน้า /login — ส่งกลับหน้าหลักของ role ตัวเอง
    if (to.path === '/login' && auth.token) {
      const home = roleHome[auth.user?.role ?? ''];
      if (home) {
        next(home);
        return;
      }
    }

    const isAdminRoute = to.path.startsWith('/admin');
    const isInspectorRoute = to.path.startsWith('/inspector');
    const requiresAuth = to.meta.requiresAuth || isAdminRoute || isInspectorRoute;

    if (requiresAuth && !auth.token) {
      next('/login');
      return;
    }

    const role = auth.user?.role;
    const isAdminRole = role === 'admin' || role === 'super_admin';

    if (isAdminRoute && !isAdminRole) {
      next(role === 'inspector' ? '/inspector/Inspectsdashboard' : '/login');
      return;
    }

    if (isInspectorRoute && role !== 'inspector') {
      next(isAdminRole ? '/admin' : '/login');
      return;
    }

    next();
  });

  // หลัง deploy ไฟล์ของหน้าที่โหลดแบบ lazy เปลี่ยนชื่อ แท็บที่เปิดค้างจะเปลี่ยนหน้าไม่ได้ (หน้าค้าง/หน้าขาว)
  // → โหลดหน้าเว็บใหม่ไปยังหน้าที่จะไป เพื่อดึงไฟล์ชุดใหม่ กันวนรีโหลดซ้ำด้วยการจำเวลาไว้ใน sessionStorage
  Router.onError((error, to) => {
    if (process.env.SERVER || !isChunkLoadError(error)) return;
    const KEY = 'chunkReloadAt';
    let last = 0;
    try {
      last = Number(sessionStorage.getItem(KEY)) || 0;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      // sessionStorage ใช้ไม่ได้ (โหมดส่วนตัวบางเบราว์เซอร์) — ยังรีโหลดได้ แค่ไม่มีตัวกันวน
    }
    if (Date.now() - last < 10_000) return;
    window.location.assign(Router.resolve(to).href);
  });

  return Router;
});
