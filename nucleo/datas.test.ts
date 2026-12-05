import { describe, expect, it } from 'vitest'
import { hojeSP, rotuloPrazo, somarDias, dataValida, segundaDaSemana, fmtCurta } from './datas.ts'

describe('hojeSP', () => {
  it('usa o fuso de São Paulo (23:30 de 04/12 ainda é 04/12)', () => {
    expect(hojeSP(new Date('2026-12-05T02:30:00Z'))).toBe('2026-12-04')
  })
  it('vira o dia à meia-noite de SP', () => {
    expect(hojeSP(new Date('2026-12-05T03:00:00Z'))).toBe('2026-12-05')
  })
})

describe('rotuloPrazo', () => {
  const hoje = '2026-12-04'
  it('hoje, amanhã e ontem', () => {
    expect(rotuloPrazo('2026-12-04', hoje)).toEqual({ texto: 'hoje', tom: 'hoje' })
    expect(rotuloPrazo('2026-12-05', hoje)).toEqual({ texto: 'amanhã', tom: 'normal' })
    expect(rotuloPrazo('2026-12-03', hoje)).toEqual({ texto: 'ontem', tom: 'atrasada' })
  })
  it('dia da semana abreviado para as outras datas', () => {
    expect(rotuloPrazo('2026-12-01', hoje)).toEqual({ texto: 'ter 01/12', tom: 'atrasada' })
    expect(rotuloPrazo('2026-12-09', hoje)).toEqual({ texto: 'qua 09/12', tom: 'normal' })
  })
  it('sem prazo', () => {
    expect(rotuloPrazo(null, hoje)).toEqual({ texto: 'sem prazo', tom: 'normal' })
  })
})

describe('utilitários de data', () => {
  it('somarDias atravessa mês', () => {
    expect(somarDias('2026-11-30', 1)).toBe('2026-12-01')
    expect(somarDias('2026-12-01', -1)).toBe('2026-11-30')
  })
  it('dataValida', () => {
    expect(dataValida('2026-12-05')).toBe(true)
    expect(dataValida('05/12/2026')).toBe(false)
    expect(dataValida('2026-02-30')).toBe(false)
  })
  it('segundaDaSemana', () => {
    expect(segundaDaSemana('2026-12-04')).toBe('2026-11-30')
    expect(segundaDaSemana('2026-11-30')).toBe('2026-11-30')
    expect(segundaDaSemana('2026-12-06')).toBe('2026-11-30')
  })
  it('fmtCurta', () => {
    expect(fmtCurta('2026-12-04')).toBe('sex 04/12')
  })
})

describe('atalhos e formatos', () => {
  it('próxima sexta pula para a semana seguinte quando hoje é sexta', async () => {
    const { proximaSexta } = await import('./datas.ts')
    expect(proximaSexta('2026-12-02')).toBe('2026-12-04') // qua → sex
    expect(proximaSexta('2026-12-04')).toBe('2026-12-11') // sex → sex seguinte
    expect(proximaSexta('2026-12-05')).toBe('2026-12-11') // sáb → sex
  })
  it('atalhos de prazo', async () => {
    const { atalhosPrazo } = await import('./datas.ts')
    expect(atalhosPrazo('2026-12-04').map((a) => `${a.rotulo}=${a.data}`)).toEqual([
      'Hoje=2026-12-04', 'Amanhã=2026-12-05', 'Sexta=2026-12-11', '+1 semana=2026-12-11',
    ])
  })
  it('data longa, dias entre e hora em SP', async () => {
    const { fmtLonga, diasEntre, horaSP } = await import('./datas.ts')
    expect(fmtLonga('2026-12-05')).toBe('sábado, 5 de dezembro')
    expect(diasEntre('2026-12-01', '2026-12-05')).toBe(4)
    expect(horaSP(new Date('2026-12-05T02:30:00Z'))).toBe(23) // 23:30 de 04/12 em SP
  })
})
