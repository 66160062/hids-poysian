import { describe, it, expect } from 'vitest'
import { buildCustomerShareMessage } from './shareMessage'

const url = 'https://hids.app/#/s/Ab3dE9xQ2k'

describe('buildCustomerShareMessage', () => {
  it('full message', () => {
    expect(
      buildCustomerShareMessage({
        customerName: 'สมหญิง ใจดี',
        projectName: 'บ้านลดาวัลย์ 88/9',
        roundNumber: 2,
        url,
      }),
    ).toBe(
      'สวัสดีค่ะ คุณสมหญิง ใจดี\n' +
        'รายงานตรวจบ้าน บ้านลดาวัลย์ 88/9 รอบที่ 2 เสร็จสิ้นแล้ว\n' +
        'กดเข้าสู่ลิงก์ด้านล่างเพื่อดูรายละเอียดและดาวน์โหลดรายงานของคุณได้เลย\n' +
        url,
    )
  })

  it('omits missing parts', () => {
    expect(
      buildCustomerShareMessage({ customerName: ' ', projectName: null, roundNumber: null, url }),
    ).toBe(
      'สวัสดีค่ะ\n' +
        'รายงานตรวจบ้านของคุณเสร็จสิ้นแล้ว\n' +
        'กดเข้าสู่ลิงก์ด้านล่างเพื่อดูรายละเอียดและดาวน์โหลดรายงานของคุณได้เลย\n' +
        url,
    )
  })

  it('handles project without round and round without project', () => {
    expect(buildCustomerShareMessage({ projectName: 'บ้าน A', url })).toContain(
      'รายงานตรวจบ้าน บ้าน A เสร็จสิ้นแล้ว\n',
    )
    expect(buildCustomerShareMessage({ roundNumber: 1, url })).toContain(
      'รายงานตรวจบ้าน รอบที่ 1 เสร็จสิ้นแล้ว\n',
    )
  })
})
