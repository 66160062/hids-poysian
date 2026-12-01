import { describe, it, expect } from 'vitest'
import { formatFloorLabel } from './floorLabel'

describe('formatFloorLabel', () => {
  it('does not double the prefix', () => {
    expect(formatFloorLabel('ชั้น 2', 'Floor 2', 'th-TH')).toBe('ชั้น 2')
  })
  it('prefixes bare numbers', () => {
    expect(formatFloorLabel('3', null, 'th-TH')).toBe('ชั้น 3')
    expect(formatFloorLabel('3', null, 'en-US')).toBe('Floor 3')
  })
  it('keeps special labels as-is', () => {
    expect(formatFloorLabel('ชั้นลอย', 'Mezzanine', 'th-TH')).toBe('ชั้นลอย')
    expect(formatFloorLabel('ดาดฟ้า', null, 'th-TH')).toBe('ดาดฟ้า')
  })
  it('uses English label in English, falls back to Thai', () => {
    expect(formatFloorLabel('ชั้น 2', 'Floor 2', 'en-US')).toBe('Floor 2')
    expect(formatFloorLabel('ชั้นพิเศษ', null, 'en-US')).toBe('ชั้นพิเศษ')
  })
  it('returns dash when empty', () => {
    expect(formatFloorLabel(undefined, undefined, 'th-TH')).toBe('-')
  })
})
