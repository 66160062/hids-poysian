import { describe, it, expect } from 'vitest'
import {
  classifyLoginError,
  isResponseForCurrentSession,
  shouldExpireSessionOn401,
} from './authSession'

describe('shouldExpireSessionOn401', () => {
  it('expires on a 401 from a normal API call made with the current token', () => {
    expect(shouldExpireSessionOn401({ url: '/inspection-jobs', authHeader: 'Bearer abc' }, 'abc')).toBe(true)
  })

  it('never expires on a 401 from /auth/login (wrong current password check on the profile page)', () => {
    expect(shouldExpireSessionOn401({ url: '/auth/login', authHeader: 'Bearer abc' }, 'abc')).toBe(false)
    expect(shouldExpireSessionOn401({ url: 'http://api.test/auth/login', authHeader: 'Bearer abc' }, 'abc')).toBe(false)
  })

  it('ignores late 401s from a previous session', () => {
    expect(shouldExpireSessionOn401({ url: '/users', authHeader: 'Bearer old' }, 'new')).toBe(false)
  })
})

describe('classifyLoginError', () => {
  it('treats 401 and 400 as wrong credentials', () => {
    expect(classifyLoginError({ response: { status: 401 } })).toBe('invalid')
    expect(classifyLoginError({ response: { status: 400 } })).toBe('invalid')
  })

  it('treats no response (offline/timeout/CORS) as unreachable', () => {
    expect(classifyLoginError({ message: 'Network Error' })).toBe('unreachable')
    expect(classifyLoginError(new Error('timeout of 20000ms exceeded'))).toBe('unreachable')
  })

  it('treats server errors as unreachable', () => {
    expect(classifyLoginError({ response: { status: 500 } })).toBe('unreachable')
    expect(classifyLoginError({ response: { status: 503 } })).toBe('unreachable')
  })
})

describe('isResponseForCurrentSession', () => {
  it('is true when the request carried the current token', () => {
    expect(isResponseForCurrentSession('Bearer abc', 'abc')).toBe(true)
  })

  it('is false for a late response from a previous session', () => {
    expect(isResponseForCurrentSession('Bearer old', 'new')).toBe(false)
  })

  it('is false when the request had no token or there is no session', () => {
    expect(isResponseForCurrentSession(undefined, 'abc')).toBe(false)
    expect(isResponseForCurrentSession('Bearer abc', null)).toBe(false)
  })
})
