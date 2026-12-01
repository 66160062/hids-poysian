<template>
  <q-page class="bg-grey-1 column items-center justify-center q-pa-md">
    <div v-if="isVerifying" class="column items-center">
      <q-spinner color="primary" size="3em" />
      <div class="text-grey-6 q-mt-md">{{ t('common.linkEntry.verifying') }}</div>
    </div>

    <q-card v-else-if="errorMessage" flat bordered class="card-round q-pa-lg text-center" style="max-width: 360px">
      <q-icon name="link_off" size="48px" color="negative" class="q-mb-md" />
      <div class="text-subtitle1 text-weight-bold q-mb-sm">{{ t('common.linkEntry.invalidTitle') }}</div>
      <div class="text-body2 text-grey-7">{{ errorMessage }}</div>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import axios from 'axios';
import { useLinkAccess, type LinkAccessPayload, type LinkAccessRole } from 'src/stores/useLinkAccess';

const props = defineProps<{
  expectedRole: LinkAccessRole;
  redirectPath: string;
}>();

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { setAccess } = useLinkAccess();
const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(
  /\/+$/,
  '',
);

const isVerifying = ref(true);
const errorMessage = ref('');

function extractProjectId(): number | null {
  const slug = route.params.slug as string | undefined;
  if (!slug) return null;

  const match = slug.match(/^prj-(\d+)/);
  return match?.[1] ? Number(match[1]) : null;
}

async function verifyAndEnter(token: string, projectId: number) {
  const { data } = await axios.get<{
    valid: boolean;
    payload: { project_id: number; role: string; exp?: number };
  }>(`${apiBaseUrl}/auth/verify-link`, {
    params: { token },
  });

  const payload = data.payload;
  if (payload.project_id !== projectId || payload.role !== props.expectedRole) {
    throw new Error('invalid role or project');
  }

  const accessPayload: LinkAccessPayload = {
    project_id: payload.project_id,
    role: props.expectedRole,
  };
  if (payload.exp !== undefined) {
    accessPayload.exp = payload.exp;
  }

  setAccess(accessPayload, token);

  // ไม่ใส่ jobId ลง query อีกต่อไป — หน้าปลายทางอ่าน jobId จาก token ที่ verify แล้วใน
  // useLinkAccess เท่านั้น ป้องกันไม่ให้แก้ URL แล้วสลับไปดูข้อมูลงานอื่นได้
  await router.replace({ path: props.redirectPath });
}

function showError(err: unknown) {
  isVerifying.value = false;
  const message =
    err && typeof err === 'object' && 'response' in err
      ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
      : undefined;
  errorMessage.value = message || t('common.linkEntry.expiredOrInvalid');
}

onMounted(async () => {
  // ลิงก์สั้น /s/:code — แลก code เป็น { project_id, token } แล้วเข้า flow verify เดิม
  const code = route.params.code;
  if (typeof code === 'string' && code) {
    try {
      const { data } = await axios.get<{ project_id: number; token: string }>(
        `${apiBaseUrl}/auth/share/${encodeURIComponent(code)}`,
      );
      await verifyAndEnter(data.token, data.project_id);
    } catch (err) {
      showError(err);
    }
    return;
  }

  const token = route.query.token;
  const projectId = extractProjectId();

  if (typeof token !== 'string' || !token || !projectId) {
    isVerifying.value = false;
    errorMessage.value = t('common.linkEntry.incompleteLink');
    return;
  }

  try {
    await verifyAndEnter(token, projectId);
  } catch (err) {
    showError(err);
  }
});
</script>

<style scoped>
.card-round {
  border-radius: 16px;
  border-color: #eeeeee;
}
</style>
