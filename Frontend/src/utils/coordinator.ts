interface ContractorLike {
  fullName?: string | null
  companyName?: string | null
  phoneNumber?: string | null
}

const clean = (v?: string | null): string => (v ?? '').trim()

/** ผู้ประสานงาน = ผู้รับเหมาของงาน (ชื่อ → ชื่อบริษัท → '-') ใช้ร่วมกันทุกหน้าและ PDF */
export function coordinatorOf(contractor: ContractorLike | null | undefined): {
  name: string
  phone: string
} {
  return {
    name: clean(contractor?.fullName) || clean(contractor?.companyName) || '-',
    phone: clean(contractor?.phoneNumber) || '-',
  }
}
