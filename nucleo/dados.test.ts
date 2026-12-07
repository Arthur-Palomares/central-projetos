import { beforeEach, describe, expect, it } from 'vitest'
import { criarCentral } from './central.ts'
import { criarDados } from './dados.ts'
import { criarRestMemoria } from './rest-memoria.ts'

const P = { iq: 'p-iq', dom: 'p-dom', inj: 'p-inj', leg: 'p-leg' }
const C = { a: 'c-a', b: 'c-b' }

function base() {
  return criarRestMemoria({
    projetos: [
      { id: P.iq, slug: 'iquattro', nome: 'IQuattro', sigla: 'IQ', cor: '#EA580C', ordem: 1, ativo: true },
      { id: P.dom, slug: 'dominit', nome: 'Dominit', sigla: 'D', cor: '#16A34A', ordem: 2, ativo: true },
      { id: P.inj, slug: 'injection', nome: 'Injection', sigla: 'IN', cor: '#7C3AED', ordem: 3, ativo: true },
      { id: P.leg, slug: 'legion', nome: 'Legion Elite', sigla: 'LE', cor: '#0891B2', ordem: 4, ativo: true },
    ],
    clientes: [
      { id: C.a, slug: 'injection-a', nome: 'Cliente A', projeto_id: P.inj, ativo: true },
      { id: C.b, slug: 'injection-b', nome: 'Cliente B', projeto_id: P.inj, ativo: true },
    ],
    pessoas: [
      { id: 'pe-rice', nome: 'Rice Davidson', projeto_id: P.leg },
      { id: 'pe-marcos', nome: 'Marcos Brito', projeto_id: P.inj },
    ],
    tarefas: [
      { id: 't1', titulo: 'Atrasada da Legion', projeto_id: P.leg, cliente_id: null, status: 'a_fazer', prazo: '2026-12-03', pediu_id: 'pe-rice' },
      { id: 't2', titulo: 'Hoje do Cliente A', projeto_id: P.inj, cliente_id: C.a, status: 'em_andamento', prazo: '2026-12-04', pediu_id: null },
      { id: 't3', titulo: 'Concluída ontem', projeto_id: P.leg, cliente_id: null, status: 'concluida', prazo: '2026-12-01', pediu_id: null, concluido_em: '2026-12-03T18:00:00Z' },
      { id: 't4', titulo: 'Sem prazo IQ', projeto_id: P.iq, cliente_id: null, status: 'aguardando', prazo: null, pediu_id: null },
      { id: 't5', titulo: 'Semana que vem', projeto_id: P.dom, cliente_id: null, status: 'a_fazer', prazo: '2026-12-08', pediu_id: null },
    ],
    v_carga_projeto: [
      { id: P.iq, slug: 'iquattro', nome: 'IQuattro', ordem: 1, abertas: 1, atrasadas: 0, vencem_hoje: 0, aguardando: 1, retornos_abertos: 0, na_caixa: 0 },
      { id: P.dom, slug: 'dominit', nome: 'Dominit', ordem: 2, abertas: 1, atrasadas: 0, vencem_hoje: 0, aguardando: 0, retornos_abertos: 0, na_caixa: 0 },
      { id: P.inj, slug: 'injection', nome: 'Injection', ordem: 3, abertas: 1, atrasadas: 0, vencem_hoje: 1, aguardando: 0, retornos_abertos: 0, na_caixa: 1 },
      { id: P.leg, slug: 'legion', nome: 'Legion Elite', ordem: 4, abertas: 1, atrasadas: 1, vencem_hoje: 0, aguardando: 0, retornos_abertos: 0, na_caixa: 0 },
    ],
    retornos: [],
    caixa_entrada: [
      { id: 'cx1', texto: 'Marcos: revisar orçamento do Cliente A\nmanda até sexta', projeto_id: P.inj, cliente_id: C.a, pessoa_id: 'pe-marcos', origem: 'whatsapp', status: 'nova', criado_em: '2026-12-04T12:00:00Z' },
    ],
    relatorios: [],
    relatorio_anexos: [],
  })
}

const agora = () => new Date('2026-12-04T15:00:00Z') // qui 04/12, 12:00 em SP

describe('dados', () => {
  let db: ReturnType<typeof base>
  let d: ReturnType<typeof criarDados>
  beforeEach(() => {
    db = base()
    d = criarDados(db.rest, agora)
  })

  describe('painel (tela Hoje)', () => {
    it('separa atrasadas, hoje, próximos 7 dias e sem prazo', async () => {
      const p = await d.painel()
      expect(p.hoje).toBe('2026-12-04')
      expect(p.atrasadas.map((t) => t.id)).toEqual(['t1'])
      expect(p.deHoje.map((t) => t.id)).toEqual(['t2'])
      expect(p.proximos7.map((t) => t.id)).toEqual(['t5'])
      expect(p.semPrazo.map((t) => t.id)).toEqual(['t4'])
      expect(p.concluidasSemana).toBe(1)
      expect(p.naCaixa).toBe(1)
    })
    it('conta igual ao resumo do Claude (mesma v_carga_projeto)', async () => {
      const p = await d.painel()
      const soma = (k: 'abertas' | 'atrasadas' | 'vencem_hoje') => p.carga.reduce((s, c) => s + c[k], 0)
      const txt = await criarCentral(db.rest, agora).resumo()
      expect(txt).toContain(`Total: ${soma('abertas')} abertas, ${soma('atrasadas')} atrasada, ${soma('vencem_hoje')} vencendo hoje.`)
    })
  })

  describe('busca', () => {
    it('acha tarefas, abertas primeiro, sem diferenciar maiúsculas', async () => {
      const r = await d.buscar('legion')
      expect(r.tarefas.map((t) => t.id)).toEqual(['t1'])
      const r2 = await d.buscar('ORÇAMENTO')
      expect(r2.itens.map((i) => i.id)).toEqual(['cx1'])
    })
    it('termo curto não busca', async () => {
      expect((await d.buscar('a')).tarefas).toEqual([])
    })
  })

  describe('tarefas pelo app', () => {
    it('cria com ids (o app manda ids) e origem manual', async () => {
      const t = await d.criarTarefa({ titulo: 'Revisar orçamento', projeto: P.inj, cliente: C.a, prazo: '2026-12-11', pediu: 'Marcos Brito' })
      expect(t).toMatchObject({ projeto_id: P.inj, cliente_id: C.a, origem: 'manual', pediu_id: 'pe-marcos', status: 'a_fazer' })
    })
    it('recusa cliente de outro projeto, mesmo por id', async () => {
      await expect(d.criarTarefa({ titulo: 'X', projeto: P.leg, cliente: C.a })).rejects.toThrow('O cliente Cliente A é da Injection, não da Legion Elite.')
    })
    it('"Geral" ou vazio = sem cliente', async () => {
      const t = await d.criarTarefa({ titulo: 'X', projeto: 'injection', cliente: 'Geral' })
      expect(t.cliente_id).toBeNull()
    })
    it('tirar o prazo com prazo vazio', async () => {
      const { tarefa, mudou } = await d.atualizarTarefa('t1', { prazo: '' })
      expect(tarefa.prazo).toBeNull()
      expect(mudou).toEqual(['prazo'])
    })
    it('trocar o cliente para um do mesmo projeto', async () => {
      const { tarefa } = await d.atualizarTarefa('t2', { cliente: C.b })
      expect(tarefa.cliente_id).toBe(C.b)
      await expect(d.atualizarTarefa('t1', { cliente: C.a })).rejects.toThrow(/não da Legion Elite/)
    })
  })

  describe('caixa de entrada', () => {
    it('capturar guarda texto, projeto e pessoa (cadastra se for nova)', async () => {
      const i = await d.capturar({ texto: 'Ligar pro Eduardo', projeto: 'dominit', pessoa: 'Eduardo', origem: 'audio' })
      expect(i).toMatchObject({ projeto_id: P.dom, origem: 'audio', status: 'nova' })
      expect(db.tabelas.pessoas.find((p) => p.id === i.pessoa_id)?.nome).toBe('Eduardo')
    })
    it('aceitar cria a tarefa e marca o item numa única ação (uma só gravação no banco)', async () => {
      const antes = db.chamadas.length
      const r = await d.classificarItemCaixa('cx1', 'tarefa', { prazo: '2026-12-11' })
      const escritas = db.chamadas.slice(antes).filter((c) => c.metodo !== 'GET')
      expect(escritas.map((c) => `${c.metodo} ${c.tabela}`)).toEqual(['RPC classificar_item_caixa'])
      const t = db.tabelas.tarefas.find((x) => x.id === r.id)!
      expect(t).toMatchObject({
        titulo: 'Marcos: revisar orçamento do Cliente A', projeto_id: P.inj, cliente_id: C.a, pediu_id: 'pe-marcos',
        prazo: '2026-12-11', origem: 'whatsapp', mensagem_origem: 'Marcos: revisar orçamento do Cliente A\nmanda até sexta',
      })
      expect(db.tabelas.caixa_entrada[0]).toMatchObject({ status: 'aceita', tarefa_id: r.id })
    })
    it('erro de validação não grava nada', async () => {
      const antes = db.chamadas.length
      await expect(d.classificarItemCaixa('cx1', 'tarefa', { projeto: 'legion', cliente: 'Cliente A' })).rejects.toThrow(/não da Legion Elite/)
      expect(db.chamadas.slice(antes).filter((c) => c.metodo !== 'GET')).toEqual([])
      expect(db.tabelas.caixa_entrada[0].status).toBe('nova')
    })
    it('virar retorno (estão me esperando) e não classificar duas vezes', async () => {
      const r = await d.classificarItemCaixa('cx1', 'retorno', { assunto: 'Responder sobre o orçamento' })
      expect(db.tabelas.retornos.find((x) => x.id === r.id)).toMatchObject({ tipo: 'sem_resposta', pessoa_id: 'pe-marcos', projeto_id: P.inj })
      await expect(d.classificarItemCaixa('cx1', 'descartar')).rejects.toThrow('Este item já foi classificado (aceita).')
    })
    it('sem projeto pede para escolher', async () => {
      const i = await d.capturar({ texto: 'algo solto' })
      await expect(d.classificarItemCaixa(i.id, 'tarefa')).rejects.toThrow('Escolha o projeto antes de classificar.')
      await d.classificarItemCaixa(i.id, 'descartar')
      expect(db.tabelas.caixa_entrada.find((x) => x.id === i.id)?.status).toBe('descartada')
    })
  })

  describe('relatórios', () => {
    it('salvar faz upsert por projeto + cliente + segunda-feira, em rascunho, e calcula o custo', async () => {
      const a = await d.salvarRelatorio({ projeto: 'injection', cliente: 'Cliente A', semana: '2026-12-03', investimento: 'R$ 1.250', resultados: '48' })
      expect(a.criado).toBe(true)
      expect(a.relatorio).toMatchObject({ semana: '2026-11-30', status: 'rascunho', investimento: 1250, resultados: 48, custo_por_resultado: 26.04 })
      const b = await d.salvarRelatorio({ projeto: 'injection', cliente: 'Cliente A', semana: '2026-12-06', feito: 'Pausei 2 anúncios' })
      expect(b.criado).toBe(false)
      expect(b.relatorio.id).toBe(a.relatorio.id)
      expect(db.tabelas.relatorios).toHaveLength(1)
      expect(db.tabelas.relatorios[0]).toMatchObject({ feito: 'Pausei 2 anúncios', investimento: 1250 })
    })
    it('compara o custo com a semana anterior', async () => {
      await d.salvarRelatorio({ projeto: 'legion', semana: '2026-11-23', investimento: 1000, resultados: 40 }) // 25,00
      const { relatorio } = await d.salvarRelatorio({ projeto: 'legion', semana: '2026-11-30', investimento: 1000, resultados: 50 }) // 20,00
      expect(relatorio.variacao_pct).toBe(-20)
    })
    it('não altera relatório já enviado e nunca marca como enviado', async () => {
      const { relatorio } = await d.salvarRelatorio({ projeto: 'legion', investimento: 10 })
      await d.marcarEnviado(relatorio.id, true)
      await expect(d.salvarRelatorio({ id: relatorio.id, feito: 'x' })).rejects.toThrow(/já foi marcado como enviado/)
      await d.marcarEnviado(relatorio.id, false)
      const r = await d.salvarRelatorio({ id: relatorio.id, feito: 'x' })
      expect(r.relatorio.status).toBe('rascunho')
    })
    it('anexos só com https', async () => {
      await expect(d.salvarRelatorio({ projeto: 'legion', anexos: [{ tipo: 'html', url: 'http://x.com' }] })).rejects.toThrow(/https/)
      const { anexos } = await d.salvarRelatorio({ projeto: 'legion', anexos: [{ tipo: 'html', url: 'https://x.com/r' }] })
      expect(anexos[0]).toMatchObject({ tipo: 'html', origem: 'automacao', nome: 'Relatório (HTML)' })
    })
    it('criar a semana nova traz o "próxima semana" da anterior como "o que fizemos"', async () => {
      await d.salvarRelatorio({ projeto: 'injection', cliente: 'Cliente B', semana: '2026-11-23', proxima: 'Testar oferta\nNovo público' })
      const { relatorio, criado } = await d.abrirOuCriarRelatorio({ projeto: P.inj, cliente: C.b, semana: '2026-12-04' })
      expect(criado).toBe(true)
      expect(relatorio).toMatchObject({ semana: '2026-11-30', feito: 'Testar oferta\nNovo público', status: 'rascunho' })
      const de_novo = await d.abrirOuCriarRelatorio({ projeto: P.inj, cliente: C.b, semana: '2026-11-30' })
      expect(de_novo).toMatchObject({ criado: false, relatorio: { id: relatorio.id } })
    })
  })
})

describe('central (texto) sobre os dados novos', () => {
  it('classificar e ver relatório pelo Claude', async () => {
    const db = base()
    const c = criarCentral(db.rest, agora)
    expect(await c.classificarItemCaixa('cx1', 'tarefa', { titulo: 'Revisar orçamento', prazo: '2026-12-05' }))
      .toMatch(/^Item virou tarefa: Revisar orçamento · Injection › Cliente A · amanhã \(id: /)
    const salvo = await c.salvarRelatorio({ projeto: 'injection', cliente: 'Cliente A', investimento: 500, resultados: 20, tipo_resultado: 'leads' })
    expect(salvo).toContain('Relatório criado em rascunho: Cliente A · semana 30/11')
    expect(salvo).toContain('Nada foi enviado ao cliente')
    const ver = await c.verRelatorio({ projeto: 'injection', cliente: 'Cliente A' })
    expect(ver).toContain('Resultados: 20 leads')
    expect(ver).toContain('Custo por resultado: R$ 25,00')
    expect(await c.verRelatorio({})).toMatch(/Semana 30\/11:\n- Cliente A · rascunho/)
  })
})
