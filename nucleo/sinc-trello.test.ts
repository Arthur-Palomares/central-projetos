import { beforeEach, describe, expect, it } from 'vitest'
import { criarDados } from './dados.ts'
import { criarRestMemoria } from './rest-memoria.ts'
import { criarSincTrello, textoDoCartao } from './sinc-trello.ts'
import { cartaoFalso, criarTrelloMemoria, type EstadoTrello } from './trello-memoria.ts'
import type { ItemCaixa, Sincronizacao, Tarefa } from './tipos.ts'

const P = { iq: 'p-iq', inj: 'p-inj' }
const EU = 'm-arthur'
const Q = 'q-iq'

function base() {
  return criarRestMemoria({
    projetos: [
      { id: P.iq, slug: 'iquattro', nome: 'IQuattro', sigla: 'IQ', cor: '#EA580C', ordem: 1, ativo: true },
      { id: P.inj, slug: 'injection', nome: 'Injection', sigla: 'IN', cor: '#7C3AED', ordem: 3, ativo: true },
    ],
    clientes: [{ id: 'c-a', slug: 'injection-a', nome: 'Cliente A', projeto_id: P.inj, ativo: true }],
    pessoas: [],
    tarefas: [],
    caixa_entrada: [],
    sincronizacoes: [],
    trello_quadros: [
      { id: 'tq1', quadro_id: Q, nome: 'IQuattro Dev', url: 'https://trello.com/b/x', projeto_id: P.iq, cliente_id: null, so_meus: true, listas: null, ativo: true },
    ],
  })
}

function trelloBase(): EstadoTrello {
  return {
    eu: { id: EU, username: 'arthur', fullName: 'Arthur' },
    quadros: [{ id: Q, name: 'IQuattro Dev', url: 'https://trello.com/b/x', closed: false }],
    listas: {
      [Q]: [
        { id: 'l-fazer', name: 'A fazer', closed: false },
        { id: 'l-fazendo', name: 'Fazendo', closed: false },
        { id: 'l-ok', name: 'Concluído ✅', closed: false },
      ],
    },
    cartoes: [
      cartaoFalso({ id: 'c1', name: 'Ajustar login', desc: 'Botão some no iPhone', idBoard: Q, idList: 'l-fazer', idMembers: [EU], due: '2026-12-10T15:00:00.000Z' }),
      cartaoFalso({ id: 'c2', name: 'Card do Gustavo', idBoard: Q, idList: 'l-fazer', idMembers: ['m-gustavo'] }),
      cartaoFalso({ id: 'c3', name: 'Já entregue', idBoard: Q, idList: 'l-ok', idMembers: [EU] }),
      cartaoFalso({ id: 'c4', name: 'Prazo marcado como feito', idBoard: Q, idList: 'l-fazendo', idMembers: [EU], due: '2026-12-01T12:00:00Z', dueComplete: true }),
    ],
  }
}

const agora = () => new Date('2026-12-05T09:07:00Z') // sex 05/12, 06:07 em SP

describe('sincronização do Trello', () => {
  let db: ReturnType<typeof base>
  let tr: ReturnType<typeof criarTrelloMemoria>
  let s: ReturnType<typeof criarSincTrello>
  const caixa = () => db.tabelas.caixa_entrada as unknown as ItemCaixa[]
  const tarefas = () => db.tabelas.tarefas as unknown as Tarefa[]
  const sincs = () => db.tabelas.sincronizacoes as unknown as Sincronizacao[]

  beforeEach(() => {
    db = base()
    tr = criarTrelloMemoria(trelloBase())
    s = criarSincTrello(db.rest, agora)
  })

  it('card novo atribuído a mim vira sugestão na caixa, com link, projeto do quadro e dados do card', async () => {
    const r = await s.sincronizar(tr.trello)
    expect(r.erro).toBeNull()
    expect(r.criadas).toBe(1)
    expect(caixa()).toHaveLength(1)
    const it = caixa()[0]
    expect(it).toMatchObject({
      origem: 'trello', origem_ref: 'c1', origem_url: 'https://trello.com/c/c1', projeto_id: P.iq, cliente_id: null, status: 'nova',
    })
    expect(it.texto.split('\n')[0]).toBe('Ajustar login')
    expect(it.texto).toContain('IQuattro Dev › A fazer · prazo 10/12')
    expect(it.texto).toContain('Botão some no iPhone')
    expect(it.origem_dados).toEqual({
      quadro: Q, quadro_nome: 'IQuattro Dev', lista: 'A fazer', titulo: 'Ajustar login', prazo: '2026-12-10', fechado: false, motivo: null,
    })
  })

  it('fica de fora: card de outra pessoa, card em lista de concluído e card com prazo marcado como feito', async () => {
    await s.sincronizar(tr.trello)
    expect(caixa().map((i) => i.origem_ref)).toEqual(['c1'])
  })

  it('"só os meus" desligado traz os cards de todos (menos os concluídos)', async () => {
    db.tabelas.trello_quadros[0].so_meus = false
    await s.sincronizar(tr.trello)
    expect(caixa().map((i) => i.origem_ref).sort()).toEqual(['c1', 'c2'])
  })

  it('filtro de listas, quando configurado, limita os cards', async () => {
    db.tabelas.trello_quadros[0].listas = ['l-fazendo']
    await s.sincronizar(tr.trello)
    expect(caixa()).toHaveLength(0)
  })

  it('sincronizar de novo não duplica', async () => {
    await s.sincronizar(tr.trello)
    const r2 = await s.sincronizar(tr.trello)
    expect(r2.criadas).toBe(0)
    expect(r2.atualizadas).toBe(0)
    expect(caixa()).toHaveLength(1)
  })

  it('sugestão ainda não triada acompanha o card (título e texto novos)', async () => {
    await s.sincronizar(tr.trello)
    tr.estado.cartoes[0].name = 'Ajustar login no iPhone'
    const r = await s.sincronizar(tr.trello)
    expect(r.atualizadas).toBe(1)
    expect(caixa()[0].texto.split('\n')[0]).toBe('Ajustar login no iPhone')
  })

  it('sugestão descartada não volta, mesmo se o card mudar', async () => {
    await s.sincronizar(tr.trello)
    await criarDados(db.rest, agora).classificarItemCaixa(caixa()[0].id, 'descartar')
    tr.estado.cartoes[0].name = 'Mudou'
    const r = await s.sincronizar(tr.trello)
    expect(r.criadas + r.atualizadas).toBe(0)
    expect(caixa()).toHaveLength(1)
    expect(caixa()[0].status).toBe('descartada')
  })

  describe('card aceito como tarefa', () => {
    async function aceitar(mudancas: Record<string, unknown> = {}) {
      await s.sincronizar(tr.trello)
      const d = criarDados(db.rest, agora)
      await d.classificarItemCaixa(caixa()[0].id, 'tarefa', { titulo: 'Ajustar login', prazo: '2026-12-10', ...mudancas })
      return tarefas()[0]
    }

    it('a tarefa nasce com origem e dados do Trello', async () => {
      const t = await aceitar()
      expect(t).toMatchObject({ origem: 'trello', origem_ref: 'c1', origem_url: 'https://trello.com/c/c1', prazo: '2026-12-10' })
      expect(t.origem_dados?.prazo).toBe('2026-12-10')
    })

    it('mudança no Trello (título e prazo) vai para a tarefa, sem criar outra', async () => {
      await aceitar()
      tr.estado.cartoes[0].name = 'Ajustar login (urgente)'
      tr.estado.cartoes[0].due = '2026-12-08T15:00:00Z'
      const r = await s.sincronizar(tr.trello)
      expect(r).toMatchObject({ criadas: 0, atualizadas: 1 })
      expect(tarefas()).toHaveLength(1)
      expect(tarefas()[0]).toMatchObject({ titulo: 'Ajustar login (urgente)', prazo: '2026-12-08' })
    })

    it('o que o Arthur mudou na Central fica, se o Trello não mudou', async () => {
      await aceitar({ titulo: 'Login iPhone (meu título)', prazo: '2026-12-09' })
      const r = await s.sincronizar(tr.trello)
      expect(r.atualizadas).toBe(0)
      expect(tarefas()[0]).toMatchObject({ titulo: 'Login iPhone (meu título)', prazo: '2026-12-09' })
    })

    it('prazo tirado no Trello tira o prazo da tarefa', async () => {
      await aceitar()
      tr.estado.cartoes[0].due = null
      await s.sincronizar(tr.trello)
      expect(tarefas()[0].prazo).toBeNull()
    })

    it('card arquivado: a tarefa ganha a marca "fechado" e continua aberta', async () => {
      await aceitar()
      tr.estado.cartoes[0].closed = true
      const r = await s.sincronizar(tr.trello)
      expect(r.fechadas).toBe(1)
      expect(tarefas()[0].status).toBe('a_fazer')
      expect(tarefas()[0].origem_dados).toMatchObject({ fechado: true, motivo: 'arquivado' })
    })

    it('card excluído: marca "fechado" com motivo excluído', async () => {
      await aceitar()
      tr.estado.cartoes = tr.estado.cartoes.filter((c) => c.id !== 'c1')
      await s.sincronizar(tr.trello)
      expect(tarefas()[0].origem_dados).toMatchObject({ fechado: true, motivo: 'excluido' })
    })

    it('card movido para "Concluído": marca fechado, sem concluir', async () => {
      await aceitar()
      tr.estado.cartoes[0].idList = 'l-ok'
      await s.sincronizar(tr.trello)
      expect(tarefas()[0]).toMatchObject({ status: 'a_fazer', origem_dados: { fechado: true, motivo: 'lista_concluida', lista: 'Concluído ✅' } })
    })

    it('card que deixou de ser meu continua sendo acompanhado', async () => {
      await aceitar()
      tr.estado.cartoes[0].idMembers = ['m-flavio']
      tr.estado.cartoes[0].name = 'Agora é do Flávio'
      await s.sincronizar(tr.trello)
      expect(tarefas()[0].titulo).toBe('Agora é do Flávio')
    })

    it('tarefa concluída na Central não é consultada à toa', async () => {
      await aceitar({ status: 'concluida' })
      tr.estado.cartoes[0].closed = true
      tr.chamadas.length = 0
      await s.sincronizar(tr.trello)
      expect(tr.chamadas.filter((c) => c.startsWith('cartao:'))).toEqual([])
    })
  })

  describe('acesso', () => {
    it('removido do quadro: aviso na sincronização e nada marcado como fechado', async () => {
      await s.sincronizar(tr.trello)
      await criarDados(db.rest, agora).classificarItemCaixa(caixa()[0].id, 'tarefa', { titulo: 'Ajustar login' })
      tr.estado.semAcesso = [Q]
      const r = await s.sincronizar(tr.trello)
      expect(r.erro).toMatch(/IQuattro Dev: Sem acesso no Trello/)
      expect(r.quadros[0].erro).toMatch(/removido do quadro/)
      expect(tarefas()[0].origem_dados?.fechado).toBe(false)
      expect(sincs().at(-1)).toMatchObject({ fonte: 'trello', erro: r.erro })
    })

    it('token recusado: erro registrado, nada criado', async () => {
      tr.estado.credencialRecusada = true
      const r = await s.sincronizar(tr.trello)
      expect(r.erro).toMatch(/recusou a chave ou o token/)
      expect(caixa()).toHaveLength(0)
      const reg = sincs().at(-1)!
      expect(reg.fim).toBeTruthy()
      expect(reg.erro).toBe(r.erro)
    })

    it('nenhum quadro escolhido: aviso, sem erro', async () => {
      db.tabelas.trello_quadros = []
      const r = await s.sincronizar(tr.trello)
      expect(r.erro).toBeNull()
      expect(r.avisos[0]).toMatch(/Ajustes/)
    })

    it('registra a execução em sincronizacoes, com contagens e detalhe', async () => {
      const r = await s.sincronizar(tr.trello)
      const reg = sincs().at(-1)!
      expect(reg).toMatchObject({ fonte: 'trello', criadas: 1, atualizadas: 0, erro: null })
      expect(reg.detalhe).toMatchObject({ usuario: 'arthur', fechadas: 0, quadros: [{ nome: 'IQuattro Dev', cartoes: 1 }] })
      expect((await s.ultima())?.id).toBe(r.id)
    })

    it('duas sincronizações ao mesmo tempo: o índice único segura, e conta como já existia', async () => {
      const original = db.rest.post.bind(db.rest)
      let primeira = true
      db.rest.post = (async (tabela: string, corpo: Record<string, unknown>) => {
        if (tabela === 'caixa_entrada' && primeira) {
          primeira = false
          await original(tabela, corpo)
          throw new Error('Supabase 409: duplicate key value violates unique constraint "caixa_origem_ref_uq"')
        }
        return original(tabela, corpo)
      }) as typeof db.rest.post
      const r = await s.sincronizar(tr.trello)
      expect(r.erro).toBeNull()
      expect(r.criadas).toBe(0)
      expect(caixa()).toHaveLength(1)
    })
  })

  describe('quadros escolhidos', () => {
    it('salvar: cria ou atualiza pelo id do quadro, com projeto pelo nome', async () => {
      db.tabelas.trello_quadros = []
      await s.salvarQuadro({ quadro_id: 'q2', nome: 'Outro', projeto: 'IQuattro' })
      await s.salvarQuadro({ quadro_id: 'q2', nome: 'Outro (novo nome)', projeto: 'iquattro', so_meus: false })
      const qs = await s.quadros()
      expect(qs).toHaveLength(1)
      expect(qs[0]).toMatchObject({ quadro_id: 'q2', nome: 'Outro (novo nome)', projeto_id: P.iq, so_meus: false, ativo: true })
    })

    it('cliente precisa ser do projeto do quadro', async () => {
      await expect(s.salvarQuadro({ quadro_id: 'q3', nome: 'X', projeto: 'iquattro', cliente: 'Cliente A' }))
        .rejects.toThrow('O cliente Cliente A é da Injection, não da IQuattro.')
    })

    it('remover tira o quadro da sincronização', async () => {
      await s.removerQuadro('tq1')
      expect(await s.quadros()).toEqual([])
    })
  })

  it('textoDoCartao: título, onde está, prazo e descrição (curta)', () => {
    const t = textoDoCartao('desc '.repeat(2000), { quadro: Q, quadro_nome: 'Quadro', lista: 'Lista', titulo: 'Título', prazo: '2026-12-10', fechado: false })
    const [l1, l2] = t.split('\n')
    expect(l1).toBe('Título')
    expect(l2).toBe('Trello · Quadro › Lista · prazo 10/12')
    expect(t.length).toBeLessThanOrEqual(4000)
  })
})
