import { describe, it, expect } from 'vitest'
import {
  classifyLoginError,
  isResponseForCurrentSession,
  isTransientServerError,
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

  it('treats timeouts and 502/503/504 gateway errors as timeout (server waking)', () => {
    expect(classifyLoginError({ code: 'ECONNABORTED', message: 'timeout of 35000ms exceeded' })).toBe('timeout')
    expect(classifyLoginError(new Error('timeout of 20000ms exceeded'))).toBe('timeout')
    expect(classifyLoginError({ response: { status: 502 } })).toBe('timeout')
    expect(classifyLoginError({ response: { status: 503 } })).toBe('timeout')
    expect(classifyLoginError({ response: { status: 504 } })).toBe('timeout')
  })

  it('treats network errors and 500 errors as unreachable', () => {
    expect(classifyLoginError({ message: 'Network Error' })).toBe('unreachable')
    expect(classifyLoginError({ response: { status: 500 } })).toBe('unreachable')
  })
})

describe('isTransientServerError', () => {
  it('returns true for timeouts, network errors, and 502/503/504', () => {
    expect(isTransientServerError({ code: 'ECONNABORTED' })).toBe(true)
    expect(isTransientServerError({ message: 'Network Error' })).toBe(true)
    expect(isTransientServerError({ response: { status: 502 } })).toBe(true)
    expect(isTransientServerError({ response: { status: 503 } })).toBe(true)
    expect(isTransientServerError({ response: { status: 504 } })).toBe(true)
  })

  it('returns false for 4xx and 500 responses', () => {
    expect(isTransientServerError({ response: { status: 400 } })).toBe(false)
    expect(isTransientServerError({ response: { status: 401 } })).toBe(false)
    expect(isTransientServerError({ response: { status: 500 } })).toBe(false)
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
