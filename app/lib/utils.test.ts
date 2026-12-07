import { describe, expect, it } from 'vitest'
import { cn } from './utils'

describe('cn', () => {
  it('junta classes e ignora falsos', () => {
    expect(cn('a', false, null, 'b')).toBe('a b')
    expect(cn('a', undefined, '', 0, 'c')).toBe('a c')
  })
})
