export interface CustomerShareMessageInput {
  customerName?: string | null
  projectName?: string | null
  roundNumber?: number | null
  url: string
}

// ข้อความสำเร็จรูปสำหรับส่งลิงก์รายงานให้ลูกค้าทาง LINE — ตัดส่วนที่ไม่มีข้อมูลออกแทนที่จะเว้นว่าง
export function buildCustomerShareMessage(input: CustomerShareMessageInput): string {
  const name = input.customerName?.trim()
  const project = input.projectName?.trim()
  const round =
    typeof input.roundNumber === 'number' && Number.isFinite(input.roundNumber)
      ? `รอบที่ ${input.roundNumber}`
      : ''

  const greeting = name ? `สวัสดีค่ะ คุณ${name}` : 'สวัสดีค่ะ'
  const status =
    project || round
      ? `${['รายงานตรวจบ้าน', project, round].filter(Boolean).join(' ')} เสร็จสิ้นแล้ว`
      : 'รายงานตรวจบ้านของคุณเสร็จสิ้นแล้ว'

  return [
    greeting,
    status,
    'กดเข้าสู่ลิงก์ด้านล่างเพื่อดูรายละเอียดและดาวน์โหลดรายงานของคุณได้เลย',
    input.url,
  ].join('\n')
}
