/**
 * Thai address formatting. Bangkok uses แขวง/เขต; other provinces use ต./อ./จ.
 * Dataset mapping: stored `subDistrict` = ตำบล/แขวง, `district` = อำเภอ/เขต.
 */
export interface ThaiAddressParts {
  houseNumber?: string | null
  soi?: string | null
  subDistrict?: string | null
  district?: string | null
  province?: string | null
  postalCode?: string | null
}

const BANGKOK_NAMES = ['กรุงเทพมหานคร', 'กรุงเทพฯ', 'กรุงเทพ', 'bangkok']

export function isBangkok(province: string | null | undefined): boolean {
  const p = province?.trim().toLowerCase()
  return !!p && BANGKOK_NAMES.includes(p)
}

export function addressUnitLabels(
  province: string | null | undefined,
  locale: string,
): { subDistrict: string; district: string } {
  if (locale.startsWith('en')) return { subDistrict: 'Sub-district', district: 'District' }
  if (!province?.trim()) return { subDistrict: 'ตำบล/แขวง', district: 'อำเภอ/เขต' }
  return isBangkok(province)
    ? { subDistrict: 'แขวง', district: 'เขต' }
    : { subDistrict: 'ตำบล', district: 'อำเภอ' }
}

export function formatThaiAddress(
  addr: ThaiAddressParts,
  opts: { locale?: string; includeHouse?: boolean; includeSoi?: boolean } = {},
): string {
  const clean = (v: string | null | undefined) => {
    const t = v?.trim() || ''
    return t === '-' ? '' : t
  }
  const isEnglish = (opts.locale ?? 'th-TH').startsWith('en')
  const house = opts.includeHouse ? clean(addr.houseNumber) : ''
  const soi = opts.includeSoi === false ? '' : clean(addr.soi)
  const subDistrict = clean(addr.subDistrict)
  const district = clean(addr.district)
  const province = clean(addr.province)
  const postalCode = clean(addr.postalCode)

  if (isEnglish) {
    const head = [house, soi ? `Soi ${soi}` : ''].filter(Boolean).join(' ')
    const units = [
      head,
      subDistrict ? `Sub-district ${subDistrict}` : '',
      district ? `District ${district}` : '',
      [province, postalCode].filter(Boolean).join(' '),
    ].filter(Boolean)
    return units.join(', ')
  }

  const bkk = isBangkok(province)
  return [
    house,
    soi ? `ซ.${soi}` : '',
    subDistrict ? `${bkk ? 'แขวง' : 'ต.'}${subDistrict}` : '',
    district ? `${bkk ? 'เขต' : 'อ.'}${district}` : '',
    province ? (bkk ? province : `จ.${province}`) : '',
    postalCode,
  ]
    .filter(Boolean)
    .join(' ')
}
