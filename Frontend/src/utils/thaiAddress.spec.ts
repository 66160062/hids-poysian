import { describe, expect, it } from 'vitest'
import { addressUnitLabels, formatThaiAddress, isBangkok } from './thaiAddress'

describe('thaiAddress', () => {
  it('detects Bangkok variants', () => {
    for (const p of ['กรุงเทพมหานคร', ' กรุงเทพฯ ', 'กรุงเทพ', 'bangkok']) expect(isBangkok(p)).toBe(true)
    expect(isBangkok('นนทบุรี')).toBe(false)
    expect(isBangkok(null)).toBe(false)
  })
  it('labels form fields by province', () => {
    expect(addressUnitLabels('กรุงเทพมหานคร', 'th-TH')).toEqual({ subDistrict: 'แขวง', district: 'เขต' })
    expect(addressUnitLabels('ชลบุรี', 'th-TH')).toEqual({ subDistrict: 'ตำบล', district: 'อำเภอ' })
    expect(addressUnitLabels('', 'th-TH')).toEqual({ subDistrict: 'ตำบล/แขวง', district: 'อำเภอ/เขต' })
    expect(addressUnitLabels('กรุงเทพมหานคร', 'en-US')).toEqual({ subDistrict: 'Sub-district', district: 'District' })
  })
  it('formats Bangkok without ต./อ./จ.', () => {
    expect(formatThaiAddress({ subDistrict: 'คลองเตยเหนือ', district: 'วัฒนา', province: 'กรุงเทพมหานคร', postalCode: '10110' }))
      .toBe('แขวงคลองเตยเหนือ เขตวัฒนา กรุงเทพมหานคร 10110')
  })
  it('formats provinces with ต./อ./จ.', () => {
    expect(formatThaiAddress({ houseNumber: '99/1', soi: '5', subDistrict: 'แสนสุข', district: 'เมืองชลบุรี', province: 'ชลบุรี', postalCode: '20130' }, { includeHouse: true }))
      .toBe('99/1 ซ.5 ต.แสนสุข อ.เมืองชลบุรี จ.ชลบุรี 20130')
  })
  it('skips empty parts', () => {
    expect(formatThaiAddress({ province: 'ชลบุรี' })).toBe('จ.ชลบุรี')
  })
  it('formats English addresses', () => {
    expect(formatThaiAddress({ houseNumber: '99/1', soi: '5', subDistrict: 'Saensuk', district: 'Mueang', province: 'Chonburi', postalCode: '20130' }, { locale: 'en-US', includeHouse: true }))
      .toBe('99/1 Soi 5, Sub-district Saensuk, District Mueang, Chonburi 20130')
  })
})
