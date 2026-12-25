<template>
  <q-card class="login-card" flat>
    <q-card-section class="text-center">
      <div class="title">{{ t('login.title') }}</div>
    </q-card-section>

    <!-- q-form + autocomplete ให้ตัวจัดการรหัสผ่านของเบราว์เซอร์/มือถือจำและเติมค่าให้ได้, Enter กดส่งได้ในตัว -->
    <q-form @submit.prevent="handleLogin">
    <q-card-section>
      <q-input
        v-model="email"
        :placeholder="t('login.email')"
        type="email"
        inputmode="email"
        autocomplete="username"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        outlined
        dense
        class="q-mb-md"
      />

      <q-input
        v-model="password"
        :type="showPassword ? 'text' : 'password'"
        :placeholder="t('login.password')"
        autocomplete="current-password"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        outlined
        dense
      >
        <template v-slot:append>
          <q-btn
            round
            flat
            dense
            class="eye-toggle"
            :class="{ 'eye-toggle--active': showPassword }"
            @click="showPassword = !showPassword"
          >
            <transition name="eye-fade" mode="out-in">
              <q-icon
                :key="showPassword ? 'off' : 'on'"
                :name="showPassword ? 'visibility_off' : 'visibility'"
                class="eye-icon"
              />
            </transition>
          </q-btn>
        </template>
      </q-input>

      <div class="text-right q-mt-xs">
        <a class="forgot">{{ t('login.forgotPassword') }}</a>
      </div>

      <div v-if="auth.sessionExpired && !loginFailure" class="text-grey-8 q-mt-sm" role="status">
        {{ t('login.sessionExpired') }}
      </div>

      <div v-if="wakingServer && loading" class="text-grey-7 text-center q-mt-sm" role="status">
        {{ t('login.wakingServer') }}
      </div>

      <div v-if="loginFailure" class="error q-mt-sm" role="alert">
        {{
          loginFailure === 'invalid'
            ? t('login.invalidCredentials')
            : loginFailure === 'timeout'
              ? t('login.serverTimeout')
              : t('login.serverUnreachable')
        }}
      </div>
    </q-card-section>

    <q-card-section class="flex flex-center">
      <q-btn
        type="submit"
        :label="t('login.submit')"
        class="login-btn"
        :class="{ 'login-btn--loading': loading }"
        :loading="loading"
        :disable="!email || !password"
        flat
      >
        <template v-slot:loading>
          <span class="login-spinner" />
        </template>
      </q-btn>
    </q-card-section>
    </q-form>
  </q-card>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from 'src/stores/useAuth';
import type { LoginFailure } from 'src/utils/authSession';

const router = useRouter();
const auth = useAuthStore();
const { t } = useI18n();

const email = ref('');
const password = ref('');
const loading = ref(false);
const wakingServer = ref(false);
const showPassword = ref(false);
const loginFailure = ref<LoginFailure | null>(null);
let wakingTimer: ReturnType<typeof setTimeout> | null = null;

onMounted(() => {
  auth.warmUpServer();
});

onBeforeUnmount(() => {
  if (wakingTimer) clearTimeout(wakingTimer);
});

const handleLogin = async () => {
  if (!email.value || !password.value || loading.value) return;

  loading.value = true;
  wakingServer.value = false;
  loginFailure.value = null;
  wakingTimer = setTimeout(() => {
    wakingServer.value = true;
  }, 5_000);

  try {
    const failure = await auth.login(email.value, password.value);
    if (failure) {
      loginFailure.value = failure;
      return;
    }

    const role = auth.user?.role;
    if (role === 'inspector') {
      await router.push('/inspector/Inspectsdashboard');
    } else if (role === 'admin' || role === 'super_admin') {
      await router.push('/admin');
    } else if (role === 'customer') {
      await router.push('/customer');
    } else {
      await router.push('/dashboard');
    }
  } finally {
    if (wakingTimer) {
      clearTimeout(wakingTimer);
      wakingTimer = null;
    }
    wakingServer.value = false;
    // ปลดปุ่มเสมอ แม้การเปลี่ยนหน้าจะพัง — ไม่งั้นปุ่มค้างหมุนจนต้องรีเฟรช
    loading.value = false;
  }
};
</script>

<style scoped>
.login-card {
  width: 100%;
  border-radius: 12px;
  border: 1px solid #cfcfcf;
  padding: 10px 20px 20px;
}
.title {
  font-size: 28px;
  font-weight: 700;
  color: #2d6fb7;
}
.forgot {
  font-size: 13px;
  color: #2d6fb7;
  cursor: pointer;
}
.login-btn {
  width: 200px;
  border-radius: 10px;
  background: #2d6fb7;
  color: white;
  font-weight: 600;
}
.login-btn--loading {
  pointer-events: none;
}
.login-spinner {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  animation: login-spin 0.6s linear infinite;
  display: inline-block;
}
@keyframes login-spin {
  to {
    transform: rotate(360deg);
  }
}
.error {
  color: red;
  font-size: 13px;
  text-align: center;
}
.eye-toggle {
  color: #9aa5b1;
  transition: color 0.25s ease, background-color 0.25s ease;
}
/* .eye-toggle:hover {
  color: #2d6fb7;
  background: rgba(45, 111, 183, 0.08);
} */
.eye-toggle--active {
  color: #2d6fb7;
}
.eye-icon {
  font-size: 20px;
}
.eye-fade-enter-active,
.eye-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.eye-fade-enter-from {
  opacity: 0;
  transform: scale(0.8);
}
.eye-fade-leave-to {
  opacity: 0;
  transform: scale(0.8);
}
@media (max-width: 600px) {
  .title {
    font-size: 24px;
  }
  .login-card {
    padding: 20px;
  }
}
</style>
