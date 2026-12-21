import { ref, computed } from 'vue'
import { api } from 'src/boot/axios'
import { localizedName } from 'src/composables/useLocalizedField'

// circumference ของ circle r=36 → 2π×36 ≈ 226.2
const CIRCUMFERENCE = 226.2

interface DefectSubCategoryResponse {
  subCategoryId: number
  name: string
  nameEn?: string | null
  category?: { categoryId: number; name: string; nameEn?: string | null }
}

interface DefectResponse {
  defectId: number
  status: string
  subCategories?: DefectSubCategoryResponse[]
}

interface RoundResponse {
  roundId: number
  status?: string
}

export function useDefectSummary() {
  const totalDefects = ref(0)
  const inProgress = ref(0)
  const passed = ref(0)
  const jobTypes = ref<{ label: string; count: number }[]>([])
  const isLoading = ref(false)

  async function fetchSummary(jobId: number, linkToken?: string | null) {
    isLoading.value = true
    const params = linkToken ? { token: linkToken } : {}
    try {
      const { data: rounds } = await api.get<RoundResponse[]>(`/daily-reports/${jobId}/rounds`, {
        params,
      })

      // rounds มาเรียงตาม roundNumber ASC — เอาเฉพาะรอบล่าสุดที่ไม่ถูกยกเลิก ไม่รวมรอบก่อนหน้า
      const activeRounds = rounds.filter((r) => r.status !== 'CANCELLED')
      const latestRound = activeRounds[activeRounds.length - 1]
      const { data: defects } = latestRound
        ? await api.get<DefectResponse[]>(`/defects/round/${latestRound.roundId}`, { params })
        : { data: [] as DefectResponse[] }

      totalDefects.value = defects.length
      passed.value = defects.filter((d) => d.status === 'verified').length
      inProgress.value = totalDefects.value - passed.value

      const categoryCounts = new Map<string, number>()
      for (const defect of defects) {
        const categoryNames = new Set(
          (defect.subCategories ?? [])
            .map((sub) => localizedName(sub.category))
            .filter((name): name is string => !!name),
        )
        for (const name of categoryNames) {
          categoryCounts.set(name, (categoryCounts.get(name) ?? 0) + 1)
        }
      }
      jobTypes.value = Array.from(categoryCounts.entries()).map(([label, count]) => ({
        label,
        count,
      }))
    } finally {
      isLoading.value = false
    }
  }

  // ── Computed ─────────────────────────────────────────────────────────────
  const progressValue = computed(() =>
    totalDefects.value > 0 ? passed.value / totalDefects.value : 0,
  )
  const progressPercent = computed(() => Math.round(progressValue.value * 100))

  // สำหรับ SVG pie chart
  const passedDash = computed(() =>
    totalDefects.value > 0 ? (passed.value / totalDefects.value) * CIRCUMFERENCE : 0,
  )
  const inProgressDash = computed(() =>
    totalDefects.value > 0 ? (inProgress.value / totalDefects.value) * CIRCUMFERENCE : 0,
  )

  return {
    totalDefects,
    inProgress,
    passed,
    jobTypes,
    isLoading,
    progressValue,
    progressPercent,
    passedDash,
    inProgressDash,
    circumference: CIRCUMFERENCE,
    fetchSummary,
  }
}
