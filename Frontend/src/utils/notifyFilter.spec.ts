import { describe, it, expect } from 'vitest'
import { shouldShowNotify } from './notifyFilter'

describe('shouldShowNotify', () => {
  it('shows errors marked by type or color', () => {
    expect(shouldShowNotify({ type: 'negative', message: 'x' })).toBe(true)
    expect(shouldShowNotify({ color: 'negative', message: 'x' })).toBe(true)
  })

  it('shows warnings (validation that blocks an action)', () => {
    expect(shouldShowNotify({ type: 'warning', message: 'x' })).toBe(true)
    expect(shouldShowNotify({ color: 'warning', message: 'x' })).toBe(true)
  })

  it('keeps success and info toasts muted', () => {
    expect(shouldShowNotify({ type: 'positive', message: 'saved' })).toBe(false)
    expect(shouldShowNotify({ color: 'positive', message: 'saved' })).toBe(false)
    expect(shouldShowNotify({ color: 'info', message: 'x' })).toBe(false)
    expect(shouldShowNotify({ color: 'primary', message: 'x' })).toBe(false)
    expect(shouldShowNotify({ message: 'plain' })).toBe(false)
  })

  it('handles string and missing options', () => {
    expect(shouldShowNotify('just text')).toBe(false)
    expect(shouldShowNotify(undefined)).toBe(false)
  })
})
