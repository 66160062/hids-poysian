/**
 * Display label for a floor. DB labels already include the word "ชั้น" (e.g. "ชั้น 2"),
 * while inspector-typed custom floors may be bare numbers ("3") or free text ("ดาดฟ้า").
 * Only bare numbers get a prefix.
 */
export function formatFloorLabel(
  label: string | null | undefined,
  labelEn: string | null | undefined,
  locale: string,
): string {
  const isEnglish = locale.startsWith('en')
  const picked = (isEnglish ? (labelEn ?? label) : label)?.trim()
  if (!picked) return '-'
  if (/^\d+$/.test(picked)) return `${isEnglish ? 'Floor' : 'ชั้น'} ${picked}`
  return picked
}
