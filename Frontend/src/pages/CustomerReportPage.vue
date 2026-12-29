<template>
  <q-page class="report-page bg-grey-1">

    <div class="q-px-md q-pt-md q-pb-xl">

      <!-- Empty State -->
      <q-card
        v-if="!isLoading && reportSections.length === 0"
        flat
        bordered
        class="info-card q-pa-xl text-center"
      >
        <q-icon name="assignment" size="56px" color="grey-4" class="q-mb-md" />
        <div class="text-subtitle1 text-weight-bold text-grey-8 q-mb-xs">
          {{ t('customer.report.emptyTitle') }}
        </div>
        <div class="text-body2 text-grey-6">
          {{ t('customer.report.emptyDescription') }}
        </div>
      </q-card>

      <!-- Sections -->
      <div v-for="section in reportSections" :key="section.title" class="q-mb-lg card-stagger">

        <q-card flat bordered class="info-card">

          <!-- Section Header -->
          <q-card-section class="section-title">
            {{ section.title }}
          </q-card-section>

          <q-separator />

          <!-- Items -->
          <q-card-section
            v-for="item in section.items"
            :key="item.heading"
            class="item-section"
          >

            <!-- Heading -->
            <div class="item-heading">
              {{ item.heading }}
            </div>

            <!-- Fields -->
            <div
              v-for="field in item.fields"
              :key="field.label"
              class="field-block"
            >

              <!-- Label -->
              <div v-if="field.label" class="field-label">
                {{ field.label }}
              </div>

              <!-- Radio (แสดงเฉพาะตัวเลือกที่ถูกเลือก) -->
              <div
                v-if="field.type === 'radio' && field.selected"
                class="option-group"
              >
                <q-radio
                  :model-value="field.selected"
                  :val="field.selected"
                  :label="String(field.selected)"
                  color="primary"
                  dense
                  disable
                />
              </div>

              <!-- Checkbox (แสดงเฉพาะตัวเลือกที่ถูกเลือก) -->
              <div
                v-if="field.type === 'checkbox' && Array.isArray(field.selected) && field.selected.length > 0"
                class="option-group"
              >
                <q-checkbox
                  v-for="opt in field.selected"
                  :key="opt"
                  :model-value="true"
                  :label="opt"
                  color="primary"
                  dense
                  disable
                />
              </div>

              <!-- Textarea -->
              <q-input
                v-if="field.type === 'textarea'"
                :model-value="field.value"
                type="textarea"
                outlined
                dense
                readonly
                rows="3"
                bg-color="grey-1"
                :placeholder="t('customer.report.notePlaceholder')"
                class="note-input"
              />

            </div>

          </q-card-section>

        </q-card>

      </div>

    </div>

  </q-page>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useReport } from 'src/stores/useCustomerReport'
import { useLinkAccess } from 'src/stores/useLinkAccess'
import { useQuasar } from 'quasar'
import { createIconSpinner } from 'src/composables/useIconSpinner'

const $q = useQuasar()
const reportSpinner = createIconSpinner('bar_chart')

const route = useRoute()
const { t } = useI18n()
const { hasLinkAccess, projectId, linkToken } = useLinkAccess()
const { reportSections, isLoading, fetchReport } = useReport()

function getJobId(): number | null {
  if (hasLinkAccess.value) return projectId.value
  const queryJobId = route.query.jobId
  if (typeof queryJobId === 'string' && queryJobId) return Number(queryJobId)
  return projectId.value
}

onMounted(async () => {
  const jobId = getJobId()
  if (!jobId) return
  $q.loading.show({
    spinner: reportSpinner,
    spinnerColor: 'primary',
    spinnerSize: 70,
    backgroundColor: 'white',
  })
  try {
    await fetchReport(jobId, linkToken.value)
  } finally {
    $q.loading.hide()
  }
})
</script>

<style scoped>

.report-page {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  max-width: 480px;
  margin: 0 auto;
  width: 100%;
}
@media (min-width: 768px) {
  .report-page {
    max-width: 720px;
  }
}
@media (min-width: 1024px) {
  .report-page {
    max-width: 1100px;
  }
}
@media (min-width: 1440px) {
  .report-page {
    max-width: 1280px;
  }
}

.card-stagger {
  animation: card-in 320ms var(--ease-out) both;
}
.card-stagger:nth-child(1) { animation-delay: 0ms; }
.card-stagger:nth-child(2) { animation-delay: 40ms; }
.card-stagger:nth-child(3) { animation-delay: 80ms; }
.card-stagger:nth-child(4) { animation-delay: 120ms; }
.card-stagger:nth-child(n + 5) { animation-delay: 150ms; }
@keyframes card-in {
  from { opacity: 0; transform: translateY(8px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .card-stagger { animation-duration: 0.01ms !important; }
}

.page-header{
  font-size:18px;
  font-weight:700;
  text-align:center;
  padding:16px;
  background:white;
  border-bottom:1px solid #eee;
}

.info-card{
  border-radius:16px;
  border-color:#ebebeb;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.05),
    0 4px 10px rgba(0, 0, 0, 0.04);
}

.section-title{
  text-align:center;
  font-weight:700;
  font-size:15px;
}

.item-section{
  padding-top:12px;
}

.item-heading{
  font-size:15px;
  font-weight:700;
  color:#1976D2;
  margin-bottom:8px;
}

.field-block{
  margin-bottom:14px;
}

.field-label{
  font-size:13px;
  color:#666;
  margin-bottom:6px;
}

.option-group{
  display:flex;
  flex-direction:column;
  gap:6px;
}

.note-input{
  margin-top:6px;
}

.q-radio :deep(.q-radio__label){
  font-size:13px;
}

.q-checkbox :deep(.q-checkbox__label){
  font-size:13px;
}

</style>
