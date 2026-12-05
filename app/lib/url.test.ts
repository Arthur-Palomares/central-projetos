import { describe, expect, it } from 'vitest'
import { comParams } from './url'

describe('comParams', () => {
  it('mantém, troca e tira parâmetros', () => {
    expect(comParams('/', { p: 'legion', t: '1' }, { t: '2' })).toBe('/?p=legion&t=2')
    expect(comParams('/p/x', { t: '1' }, { t: null })).toBe('/p/x')
  })
})
