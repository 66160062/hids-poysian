import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { api } from 'src/boot/axios'
import { sortSummaryOptions } from 'src/utils/summaryOptionSort'
import { localizedText } from 'src/composables/useLocalizedField'

// ── Types ─────────────────────────────────────────────────────────────────────
export interface ReportField {
  label?:       string
  type:         'radio' | 'checkbox' | 'textarea'
  options?:     string[]
  selected?:    string | string[]
  value?:       string
  placeholder?: string
}

export interface ReportItem {
  heading: string
  fields:  ReportField[]
}

export interface ReportSection {
  title: string
  items: ReportItem[]
}

interface SummaryOptionResponse {
  optionId: number
  value: string
  valueEn?: string | null
  group?: string | null
  groupEn?: string | null
  type: string
}

interface SummaryTemplateResponse {
  templateId: number
  category: string
  categoryEn?: string | null
  label: string
  labelEn?: string | null
  options: SummaryOptionResponse[]
}

interface SummaryItemResponse {
  itemId: number
  detailValue?: string
  photoUrl?: string | null
  customGroup?: string | null
  customValue?: string | null
  template: { templateId: number }
  option: { optionId: number; value: string; group?: string; type: string } | null
}

type AnswerItemResponse = SummaryItemResponse & { option: NonNullable<SummaryItemResponse['option']> }

interface RoundResponse {
  roundId: number
  roundNumber: number
  status?: string
}

// ── Composable ────────────────────────────────────────────────────────────────
export function useReport() {
  const { t } = useI18n()

  const reportSections = reactive<ReportSection[]>([])
  const isLoading = ref(false)

  async function fetchReport(jobId: number, linkToken?: string | null) {
    isLoading.value = true
    const params = linkToken ? { token: linkToken } : {}
    try {
      const { data: rounds } = await api.get<RoundResponse[]>(`/daily-reports/${jobId}/rounds`, {
        params,
      })
      const activeRounds = rounds.filter((r) => r.status !== 'CANCELLED')
      const latestRound = activeRounds[activeRounds.length - 1]
      if (!latestRound) {
        reportSections.splice(0, reportSections.length)
        return
      }

      const [{ data: templates }, { data: items }] = await Promise.all([
        api.get<SummaryTemplateResponse[]>('/summary-templates'),
        api.get<SummaryItemResponse[]>(
          `/inspection-summary-items/round/${latestRound.roundId}`,
          { params },
        ),
      ])

      const sectionsMap = new Map<string, { title: string; items: ReportItem[] }>()

      for (const template of templates) {
        const groups = new Map<string, SummaryOptionResponse[]>()
        for (const opt of sortSummaryOptions(template.options, template.label)) {
          const groupName = opt.group || template.label
          if (!groups.has(groupName)) groups.set(groupName, [])
          groups.get(groupName)!.push(opt)
        }

        // แถวรูปหลักฐานไม่มี option และไม่มี customValue จึงถูกกรองออกตรงนี้
        const templateOptionItems = items.filter(
          (i): i is AnswerItemResponse => i.template.templateId === template.templateId && i.option !== null,
        )
        const templateCustomItems = items.filter(
          (i) => i.template.templateId === template.templateId && !i.photoUrl && !!i.customValue,
        )
        const hasPhoto = items.some(
          (i) => i.template.templateId === template.templateId && !!i.photoUrl,
        )
        // หัวข้อที่ไม่ได้เลือกตัวเลือก ไม่มีค่าพิมพ์เอง และไม่มีรูป ถือว่ายังไม่ได้กรอก จึงไม่แสดง
        if (templateOptionItems.length === 0 && templateCustomItems.length === 0 && !hasPhoto) continue
        const showLabel = groups.size > 1

        const fields: ReportField[] = []
        for (const [groupName, opts] of groups) {
          const type: 'radio' | 'checkbox' = opts[0]?.type === 'checkbox' ? 'checkbox' : 'radio'
          const selectedOptionIds = new Set(
            templateOptionItems
              .filter((i) => (i.option.group || template.label) === groupName)
              .map((i) => i.option.optionId),
          )
          const selectedValues = opts
            .filter((o) => selectedOptionIds.has(o.optionId))
            .map((o) => localizedText(o.value, o.valueEn))
          const customMatch = templateCustomItems.find(
            (i) => (i.customGroup || template.label) === groupName,
          )
          if (customMatch?.customValue) {
            selectedValues.push(customMatch.customValue)
          }

          const groupDisplayLabel = opts[0]?.group
            ? localizedText(opts[0].group, opts.find((o) => o.groupEn)?.groupEn)
            : localizedText(template.label, template.labelEn)

          fields.push({
            ...(showLabel ? { label: groupDisplayLabel } : {}),
            type,
            options: opts.map((o) => localizedText(o.value, o.valueEn)),
            ...(type === 'checkbox'
              ? { selected: selectedValues }
              : selectedValues[0] !== undefined
                ? { selected: selectedValues[0] }
                : {}),
          })
        }

        const note = [...templateOptionItems, ...templateCustomItems].find((i) => i.detailValue)?.detailValue
        if (note) {
          fields.push({ label: t('stores.customerReport.note'), type: 'textarea', value: note })
        }

        const existingSection = sectionsMap.get(template.category)
        if (!existingSection) {
          sectionsMap.set(template.category, {
            title: localizedText(template.category, template.categoryEn),
            items: [{ heading: localizedText(template.label, template.labelEn), fields }],
          })
        } else {
          existingSection.items.push({
            heading: localizedText(template.label, template.labelEn),
            fields,
          })
        }
      }

      const sections = Array.from(sectionsMap.values())
      reportSections.splice(0, reportSections.length, ...sections)
    } finally {
      isLoading.value = false
    }
  }

  return {
    reportSections,
    isLoading,
    fetchReport,
  }
}
