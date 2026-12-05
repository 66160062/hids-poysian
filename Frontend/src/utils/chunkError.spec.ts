import { describe, it, expect } from 'vitest'
import { isChunkLoadError } from './chunkError'

describe('isChunkLoadError', () => {
  it('recognises the messages browsers use when a lazy route chunk is gone after a deploy', () => {
    for (const msg of [
      'Failed to fetch dynamically imported module: https://app/assets/AdminPage-abc.js',
      'error loading dynamically imported module',
      'Importing a module script failed.',
      'Unable to preload CSS for /assets/x.css',
    ]) {
      expect(isChunkLoadError(new TypeError(msg))).toBe(true)
    }
  })

  it('recognises webpack-style ChunkLoadError by name', () => {
    expect(isChunkLoadError(Object.assign(new Error('Loading chunk 3 failed'), { name: 'ChunkLoadError' }))).toBe(true)
  })

  it('ignores ordinary errors', () => {
    expect(isChunkLoadError(new Error('Request failed with status code 500'))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
    expect(isChunkLoadError('oops')).toBe(false)
  })
})
