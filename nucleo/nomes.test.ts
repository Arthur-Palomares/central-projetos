import { describe, expect, it } from 'vitest'
import { acharPorNome, normalizar } from './nomes.ts'

const projetos = [
  { id: '1', slug: 'iquattro', nome: 'IQuattro' },
  { id: '2', slug: 'dominit', nome: 'Dominit' },
  { id: '3', slug: 'injection', nome: 'Injection' },
  { id: '4', slug: 'legion', nome: 'Legion Elite' },
]
const clientes = [
  { id: 'a', slug: 'injection-a', nome: 'Cliente A' },
  { id: 'b', slug: 'injection-b', nome: 'Cliente B' },
]

describe('normalizar', () => {
  it('tira acento, caixa e espaços extras', () => {
    expect(normalizar('  Flávio   Gustavo ')).toBe('flavio gustavo')
  })
})

describe('acharPorNome', () => {
  it('acha por slug ou nome, sem caixa e sem acento', () => {
    expect(acharPorNome(projetos, 'LEGION', 'projeto')).toEqual({ ok: projetos[3] })
    expect(acharPorNome(projetos, 'legion elite', 'projeto')).toEqual({ ok: projetos[3] })
    expect(acharPorNome(projetos, 'iquattro', 'projeto')).toEqual({ ok: projetos[0] })
  })
  it('acha por começo único', () => {
    expect(acharPorNome(projetos, 'domi', 'projeto')).toEqual({ ok: projetos[1] })
  })
  it('erro com sugestão quando não acha', () => {
    const r = acharPorNome(projetos, 'injecao', 'projeto')
    expect('erro' in r && r.erro).toContain('Você quis dizer Injection?')
    const r2 = acharPorNome(projetos, 'legiao', 'projeto')
    expect('erro' in r2 && r2.erro).toContain('Legion Elite')
    expect('erro' in r2 && r2.erro).toContain('IQuattro (iquattro)')
  })
  it('acha cliente pelo nome', () => {
    expect(acharPorNome(clientes, 'cliente a', 'cliente')).toEqual({ ok: clientes[0] })
  })
  it('erro quando ambíguo', () => {
    const r = acharPorNome(clientes, 'cliente', 'cliente')
    expect('erro' in r && r.erro).toContain('mais de um')
  })
})
