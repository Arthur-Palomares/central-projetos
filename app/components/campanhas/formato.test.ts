import { describe, expect, it } from 'vitest'
import { qtd, reaisCurto, variacao } from './formato'

describe('formato das métricas', () => {
  it('custo que cai é bom; investimento não tem tom', () => {
    expect(variacao(-12.4, true)).toEqual({ texto: '↓ 12% vs. período anterior', tom: 'ok' })
    expect(variacao(20, true)?.tom).toBe('bad')
    expect(variacao(20, false)?.tom).toBeUndefined()
    expect(variacao(0.2, true)?.texto).toBe('igual ao período anterior')
    expect(variacao(null, true)).toBeNull()
  })
  it('quantidade no singular e valores curtos', () => {
    expect(qtd(1, 'leads')).toBe('1 lead')
    expect(qtd(1200, 'leads')).toBe('1.200 leads')
    expect(reaisCurto(95.2)).toBe('R$ 95')
    expect(reaisCurto(2007)).toBe('R$ 2,0 mil')
    expect(reaisCurto(15400)).toBe('R$ 15 mil')
  })
})
