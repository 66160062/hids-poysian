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

<style scoped lang="scss" src="./CustomerReportPage.scss" />
