import { describe, expect, it } from 'vitest'
import { lerArgs, executar } from './central.ts'
import { criarRestMemoria } from '../nucleo/rest-memoria.ts'

describe('lerArgs', () => {
  it('separa comando, posicionais e flags', () => {
    expect(lerArgs(['criar-tarefa', '--titulo', 'Revisar a LP do cliente', '--projeto', 'legion', '--todas']))
      .toEqual({ comando: 'criar-tarefa', posicionais: [], flags: { titulo: 'Revisar a LP do cliente', projeto: 'legion', todas: true } })
  })
  it('aceita --flag=valor e posicional', () => {
    expect(lerArgs(['atualizar-tarefa', 'abc', '--status=feito']))
      .toEqual({ comando: 'atualizar-tarefa', posicionais: ['abc'], flags: { status: 'feito' } })
  })
  it('sem comando vira ajuda', () => {
    expect(lerArgs([]).comando).toBe('ajuda')
  })
})

describe('executar', () => {
  const { rest } = criarRestMemoria({ projetos: [], v_carga_projeto: [] })
  it('comando desconhecido mostra a ajuda', async () => {
    await expect(executar(lerArgs(['xyz']), rest)).rejects.toThrow(/Comando desconhecido: xyz[\s\S]*resumo/)
  })
  it('ajuda lista os comandos', async () => {
    const txt = await executar(lerArgs(['--ajuda']), rest)
    expect(txt).toContain('criar-tarefa')
    expect(txt).toContain('resumo')
  })
  it('criar-tarefa exige --titulo e --projeto', async () => {
    await expect(executar(lerArgs(['criar-tarefa', '--projeto', 'legion']), rest)).rejects.toThrow(/--titulo/)
  })
  it('apagar-tarefa exige --confirmo', async () => {
    await expect(executar(lerArgs(['apagar-tarefa', 'x']), rest)).rejects.toThrow(/--confirmo/)
  })
})
