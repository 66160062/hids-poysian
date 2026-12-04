import { describe, it, expect } from 'vitest'
import { isJwtExpired } from './jwt'

function makeToken(payload: Record<string, unknown>): string {
  const enc = (o: unknown) =>
    Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
  return `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc(payload)}.signature`
}

const NOW = Date.UTC(2026, 11, 4, 9, 0, 0)
const nowSec = NOW / 1000

describe('isJwtExpired', () => {
  it('is false for a token that expires later', () => {
    expect(isJwtExpired(makeToken({ sub: 1, exp: nowSec + 3600 }), NOW)).toBe(false)
  })

  it('is true for a token whose exp has passed', () => {
    expect(isJwtExpired(makeToken({ sub: 1, exp: nowSec - 1 }), NOW)).toBe(true)
  })

  it('treats a token expiring within the skew window as expired', () => {
    expect(isJwtExpired(makeToken({ sub: 1, exp: nowSec + 10 }), NOW)).toBe(true)
  })

  it('is false when the token has no exp claim', () => {
    expect(isJwtExpired(makeToken({ sub: 1 }), NOW)).toBe(false)
  })

  it('is true for malformed tokens', () => {
    expect(isJwtExpired('not-a-jwt', NOW)).toBe(true)
    expect(isJwtExpired('a.%%%.c', NOW)).toBe(true)
  })

  it('decodes base64url payloads with - and _ characters', () => {
    expect(isJwtExpired(makeToken({ name: '???>>>', exp: nowSec + 3600 }), NOW)).toBe(false)
  })
})
