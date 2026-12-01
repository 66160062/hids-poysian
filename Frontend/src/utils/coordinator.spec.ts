import { describe, it, expect } from 'vitest'
import { coordinatorOf } from './coordinator'

describe('coordinatorOf', () => {
  it('uses the contractor full name and phone', () => {
    expect(
      coordinatorOf({ fullName: 'สมชาย', companyName: 'บจ.ก่อสร้าง', phoneNumber: '0812345678' }),
    ).toEqual({ name: 'สมชาย', phone: '0812345678' })
  })
  it('falls back to company name when full name is blank', () => {
    expect(coordinatorOf({ fullName: ' ', companyName: 'บจ.ก่อสร้าง' })).toEqual({
      name: 'บจ.ก่อสร้าง',
      phone: '-',
    })
  })
  it('returns dashes when there is no contractor', () => {
    expect(coordinatorOf(null)).toEqual({ name: '-', phone: '-' })
    expect(coordinatorOf(undefined)).toEqual({ name: '-', phone: '-' })
  })
})
