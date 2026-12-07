import { describe, expect, it } from 'vitest'
import { atalhosPeriodo, lerPeriodo } from './periodo'

describe('período de Campanhas', () => {
  it('atalhos terminam ontem; mês passado inteiro', () => {
    const a = atalhosPeriodo('2026-12-07')
    expect(a.map((x) => [x.chave, x.de, x.ate])).toEqual([
      ['7', '2026-11-30', '2026-12-06'],
      ['14', '2026-11-23', '2026-12-06'],
      ['30', '2026-11-07', '2026-12-06'],
      ['mes', '2026-12-01', '2026-12-06'],
      ['mes-passado', '2026-11-01', '2026-11-30'],
    ])
    expect(atalhosPeriodo('2026-12-01').map((x) => x.chave)).not.toContain('mes')
  })
  it('lê da URL, reconhece o atalho e a comparação', () => {
    expect(lerPeriodo({}, '2026-12-07')).toEqual({ de: '2026-11-30', ate: '2026-12-06', comparar: true, atalho: '7', aviso: null })
    expect(lerPeriodo({ de: '2026-11-01', ate: '2026-11-30', cmp: '0' }, '2026-12-07')).toMatchObject({ comparar: false, atalho: 'mes-passado' })
    expect(lerPeriodo({ de: '2026-10-03', ate: '2026-10-09' }, '2026-12-07')).toMatchObject({ atalho: null, aviso: null })
  })
  it('período inválido ou longo volta para 7 dias com aviso', () => {
    expect(lerPeriodo({ de: '2026-12-05', ate: '2026-12-01' }, '2026-12-07')).toMatchObject({ atalho: '7', aviso: expect.stringMatching(/inválido/) })
    expect(lerPeriodo({ de: '2026-12-01', ate: '2026-12-09' }, '2026-12-07').aviso).toMatch(/inválido/)
    expect(lerPeriodo({ de: '2024-01-01', ate: '2026-12-01' }, '2026-12-07').aviso).toMatch(/longo/)
  })
})
