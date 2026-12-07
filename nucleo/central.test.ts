import { beforeEach, describe, expect, it } from 'vitest'
import { criarCentral } from './central.ts'
import { criarRestMemoria } from './rest-memoria.ts'
import { cartaoFalso, criarTrelloMemoria } from './trello-memoria.ts'

const P = { iq: 'p-iq', dom: 'p-dom', inj: 'p-inj', leg: 'p-leg' }
const C = { a: 'c-a', b: 'c-b' }

function base() {
  return criarRestMemoria({
    projetos: [
      { id: P.iq, slug: 'iquattro', nome: 'IQuattro', sigla: 'IQ', ordem: 1, ativo: true },
      { id: P.dom, slug: 'dominit', nome: 'Dominit', sigla: 'D', ordem: 2, ativo: true },
      { id: P.inj, slug: 'injection', nome: 'Injection', sigla: 'IN', ordem: 3, ativo: true },
      { id: P.leg, slug: 'legion', nome: 'Legion Elite', sigla: 'LE', ordem: 4, ativo: true },
    ],
    clientes: [
      { id: C.a, slug: 'injection-a', nome: 'Cliente A', projeto_id: P.inj, ativo: true },
      { id: C.b, slug: 'injection-b', nome: 'Cliente B', projeto_id: P.inj, ativo: true },
    ],
    pessoas: [{ id: 'pe-rice', nome: 'Rice Davidson', projeto_id: P.leg }],
    tarefas: [
      { id: 't1', titulo: 'Atrasada da Legion', projeto_id: P.leg, cliente_id: null, status: 'a_fazer', prazo: '2026-12-03', pediu_id: 'pe-rice' },
      { id: 't2', titulo: 'Hoje do Cliente A', projeto_id: P.inj, cliente_id: C.a, status: 'em_andamento', prazo: '2026-12-04', pediu_id: null },
      { id: 't3', titulo: 'Concluída', projeto_id: P.leg, cliente_id: null, status: 'concluida', prazo: '2026-12-01', pediu_id: null, concluido_em: '2026-12-03T14:00:00Z' },
      { id: 't4', titulo: 'Sem prazo IQ', projeto_id: P.iq, cliente_id: null, status: 'aguardando', prazo: null, pediu_id: null },
    ],
    v_carga_projeto: [
      { id: P.iq, slug: 'iquattro', nome: 'IQuattro', ordem: 1, abertas: 1, atrasadas: 0, vencem_hoje: 0, aguardando: 1, retornos_abertos: 0, na_caixa: 0 },
      { id: P.dom, slug: 'dominit', nome: 'Dominit', ordem: 2, abertas: 0, atrasadas: 0, vencem_hoje: 0, aguardando: 0, retornos_abertos: 0, na_caixa: 0 },
      { id: P.inj, slug: 'injection', nome: 'Injection', ordem: 3, abertas: 1, atrasadas: 0, vencem_hoje: 1, aguardando: 0, retornos_abertos: 0, na_caixa: 0 },
      { id: P.leg, slug: 'legion', nome: 'Legion Elite', ordem: 4, abertas: 1, atrasadas: 1, vencem_hoje: 0, aguardando: 0, retornos_abertos: 1, na_caixa: 0 },
    ],
    retornos: [
      { id: 'r1', tipo: 'prometido', assunto: 'Mandar orçamento', projeto_id: P.leg, cliente_id: null, pessoa_id: 'pe-rice', prazo: '2026-12-05', status: 'aberto', criado_em: '2026-12-02T12:00:00Z' },
    ],
    caixa_entrada: [],
    metricas_anuncio: [],
    criativos: [],
    contas_anuncio: [
      { id: 'ca-a', projeto_id: P.inj, cliente_id: C.a, plataforma: 'meta', conta_id: '111', nome: 'Conta A', ativo: true, resultado_principal: ['lead'], rotulo_resultado: 'leads', coletado_ate: null, coletado_em: null },
    ],
    sincronizacoes: [],
  })
}

const agora = () => new Date('2026-12-04T15:00:00Z') // qui 04/12, 12:00 em SP

describe('central', () => {
  let db: ReturnType<typeof base>
  let central: ReturnType<typeof criarCentral>
  beforeEach(() => {
    db = base()
    central = criarCentral(db.rest, agora)
  })

  describe('resumo', () => {
    it('mostra abertas por projeto, inclusive os vazios', async () => {
      const txt = await central.resumo()
      expect(txt).toContain('IQuattro: 1 aberta')
      expect(txt).toContain('Dominit: 0 abertas')
      expect(txt).toContain('Legion Elite: 1 aberta (1 atrasada)')
      expect(txt).toContain('Total: 3 abertas')
    })
    it('lista atrasadas e as de hoje', async () => {
      const txt = await central.resumo()
      expect(txt).toMatch(/Atrasadas \(1\)[\s\S]*Atrasada da Legion · Legion Elite · ontem/)
      expect(txt).toMatch(/Vencem hoje \(1\)[\s\S]*Hoje do Cliente A · Injection › Cliente A/)
    })
  })

  describe('listarTarefas', () => {
    it('por padrão só abertas', async () => {
      const txt = await central.listarTarefas({})
      expect(txt).not.toContain('Concluída')
      expect(txt).toContain('Sem prazo IQ')
    })
    it('filtra por projeto sem vazar outro projeto', async () => {
      const txt = await central.listarTarefas({ projeto: 'legion' })
      expect(txt).toContain('Atrasada da Legion')
      expect(txt).not.toContain('Cliente A')
      expect(txt).not.toContain('Sem prazo IQ')
      expect(db.chamadas.find((c) => c.metodo === 'GET' && c.tabela === 'tarefas')!.params).toMatchObject({ projeto_id: `eq.${P.leg}` })
    })
    it('mostra quem pediu e o id', async () => {
      const txt = await central.listarTarefas({ projeto: 'legion' })
      expect(txt).toContain('pediu: Rice Davidson')
      expect(txt).toContain('(id: t1)')
    })
    it('todas inclui concluídas', async () => {
      const txt = await central.listarTarefas({ projeto: 'legion', todas: true })
      expect(txt).toContain('Concluída')
      expect(txt).toContain('feita em 03/12')
    })
  })

  describe('criarTarefa', () => {
    it('grava com origem claude e acha cliente pelo nome', async () => {
      const txt = await central.criarTarefa({ titulo: '  Revisar LP ', projeto: 'injection', cliente: 'cliente a', prazo: '2026-12-05' })
      expect(txt).toContain('Tarefa criada: Revisar LP · Injection › Cliente A · amanhã')
      const nova = db.tabelas.tarefas.at(-1)!
      expect(nova).toMatchObject({ titulo: 'Revisar LP', projeto_id: P.inj, cliente_id: C.a, origem: 'claude', status: 'a_fazer', prazo: '2026-12-05' })
    })
    it('recusa cliente de outro projeto', async () => {
      await expect(central.criarTarefa({ titulo: 'X', projeto: 'legion', cliente: 'cliente a' }))
        .rejects.toThrow('O cliente Cliente A é da Injection, não da Legion Elite')
      expect(db.tabelas.tarefas).toHaveLength(4)
    })
    it('recusa título vazio e prazo em formato errado', async () => {
      await expect(central.criarTarefa({ titulo: '   ', projeto: 'legion' })).rejects.toThrow(/Título/)
      await expect(central.criarTarefa({ titulo: 'X', projeto: 'legion', prazo: '05/12/2026' })).rejects.toThrow(/AAAA-MM-DD/)
    })
    it('projeto inexistente sugere o certo', async () => {
      await expect(central.criarTarefa({ titulo: 'X', projeto: 'injecao' })).rejects.toThrow(/Injection/)
    })
    it('usa pessoa existente ou cria no projeto', async () => {
      await central.criarTarefa({ titulo: 'A', projeto: 'legion', pediu: 'rice davidson' })
      expect(db.tabelas.tarefas.at(-1)!.pediu_id).toBe('pe-rice')
      await central.criarTarefa({ titulo: 'B', projeto: 'dominit', pediu: 'Eduardo' })
      const pessoa = db.tabelas.pessoas.at(-1)!
      expect(pessoa).toMatchObject({ nome: 'Eduardo', projeto_id: P.dom })
      expect(db.tabelas.tarefas.at(-1)!.pediu_id).toBe(pessoa.id)
    })
    it('aceita apelidos de status do protótipo', async () => {
      await central.criarTarefa({ titulo: 'C', projeto: 'legion', status: 'fazendo' })
      expect(db.tabelas.tarefas.at(-1)!.status).toBe('em_andamento')
    })
  })

  describe('atualizarTarefa', () => {
    it('conclui', async () => {
      const txt = await central.atualizarTarefa('t1', { status: 'feito' })
      expect(txt).toContain('concluída')
      expect(db.tabelas.tarefas.find((t) => t.id === 't1')!.status).toBe('concluida')
    })
    it('tira o prazo', async () => {
      await central.atualizarTarefa('t1', { semPrazo: true })
      expect(db.tabelas.tarefas.find((t) => t.id === 't1')!.prazo).toBeNull()
    })
    it('recusa cliente de outro projeto', async () => {
      await expect(central.atualizarTarefa('t1', { cliente: 'cliente b' })).rejects.toThrow(/não da Legion Elite/)
    })
    it('id inexistente', async () => {
      await expect(central.atualizarTarefa('nao-existe', { status: 'concluida' })).rejects.toThrow(/não encontrada/)
    })
    it('sem mudança nenhuma', async () => {
      await expect(central.atualizarTarefa('t1', {})).rejects.toThrow(/Nada para mudar/)
    })
  })

  describe('retornos', () => {
    it('lista os abertos', async () => {
      const txt = await central.listarRetornos({})
      expect(txt).toContain('Mandar orçamento')
      expect(txt).toContain('Você → Rice Davidson')
    })
    it('cria e resolve', async () => {
      const txt = await central.criarRetorno({ tipo: 'sem_resposta', assunto: 'Eduardo perguntou do servidor', projeto: 'dominit', pessoa: 'Eduardo' })
      expect(txt).toContain('Retorno registrado')
      const r = db.tabelas.retornos.at(-1)!
      expect(r).toMatchObject({ tipo: 'sem_resposta', projeto_id: P.dom, status: 'aberto' })
      await central.resolverRetorno(String(r.id))
      expect(db.tabelas.retornos.at(-1)!.status).toBe('resolvido')
    })
    it('recusa tipo inválido', async () => {
      await expect(central.criarRetorno({ tipo: 'x', assunto: 'a', projeto: 'legion' })).rejects.toThrow(/prometido/)
    })
  })

  describe('verProjeto', () => {
    it('mostra clientes e tarefas agrupadas', async () => {
      const txt = await central.verProjeto('injection')
      expect(txt).toContain('Injection')
      expect(txt).toContain('Clientes: Cliente A (injection-a), Cliente B (injection-b)')
      expect(txt).toMatch(/Cliente A[\s\S]*Hoje do Cliente A/)
      expect(txt).not.toContain('Atrasada da Legion')
    })
  })

  describe('verMetricas', () => {
    it('cliente sem conta de anúncio e conta ainda sem números', async () => {
      expect(await central.verMetricas({ cliente: 'cliente b' })).toContain('Cliente B não tem conta de anúncio')
      expect(await central.verMetricas({ cliente: 'cliente a' })).toContain('A rotina da manhã ainda não puxou nada do Meta')
    })
    it('compara os 7 dias até ontem com os 7 anteriores, com campanhas e outros resultados', async () => {
      await central.gravarMetricas({ conta: '111', de: '2026-11-20', ate: '2026-12-03', linhas: [
        { data: '2026-11-25', campanha_id: 'x', campanha_nome: 'Leads', conjunto_id: 'x1', conjunto_nome: 'Aberto', anuncio_id: 'xa', anuncio_nome: 'Vídeo A', investimento: 100, resultados: { 'actions:lead': 2 } },
        { data: '2026-12-01', campanha_id: 'x', campanha_nome: 'Leads', conjunto_id: 'x1', conjunto_nome: 'Aberto', anuncio_id: 'xa', anuncio_nome: 'Vídeo A', status: 'ACTIVE', investimento: 100, resultados: { 'actions:lead': 4 } },
        { data: '2026-12-03', campanha_id: 'x', campanha_nome: 'Leads', conjunto_id: 'x2', conjunto_nome: 'Remarketing', anuncio_id: 'xb', anuncio_nome: 'Imagem B', status: 'ACTIVE', investimento: 100, resultados: { 'actions:lead': 6 } },
        { data: '2026-12-03', campanha_id: 'v', campanha_nome: 'Vídeo', conjunto_id: 'v1', anuncio_id: 'va', status: 'PAUSED', investimento: 50, resultados: { video_thruplay_watched_actions: 5000 } },
      ] })
      const txt = await central.verMetricas({ cliente: 'cliente a' })
      expect(txt).toContain('Cliente A (Injection) · Meta: Conta A')
      expect(txt).toContain('27/11 a 03/12: R$ 250,00 investidos · 10 leads · R$ 25,00 por lead')
      expect(txt).toContain('20/11 a 26/11: R$ 100,00 investidos · 2 leads · R$ 50,00 por lead')
      expect(txt).toContain('Custo por lead caiu 50%; Investimento subiu 150%')
      expect(txt).toContain('- Leads [ativa]: R$ 200,00 · 10 leads · R$ 20,00 por lead (antes R$ 50,00)')
      expect(txt).toContain('- Vídeo [pausada]: R$ 50,00 · 5.000 ThruPlays (não conta como lead)')
      expect(txt).toContain('Números até 03/12.')
      const camp = await central.verMetricas({ conta: '111', ate: '2026-12-03', campanha: 'leads' })
      expect(camp).toContain('Campanha: Leads [ativa]: R$ 200,00 · 10 leads')
      expect(camp).toContain('Conjunto: Aberto [ativa]: R$ 100,00 · 4 leads · R$ 25,00 por lead (antes R$ 50,00)')
      expect(camp).toContain('  - Imagem B [ativa]: R$ 100,00 · 6 leads · R$ 16,67 por lead')
      expect(await central.verMetricas({ conta: '111', ate: '2026-12-03', campanha: 'nada' })).toContain('Nenhuma campanha com "nada"')
    })
  })

  describe('contas e gravação de métricas', () => {
    it('lista as contas com o resultado principal e grava sem duplicar', async () => {
      expect(await central.listarContasAnuncio()).toContain('- Conta A (Meta 111) · Injection › Cliente A · resultado principal "leads": Leads [lead] · ainda sem números')
      const linhas = [{ data: '2026-12-03', campanha_id: 'x', conjunto_id: 'y', anuncio_id: 'z', investimento: '10,50', resultados: { lead: 1 } }]
      await central.gravarMetricas({ conta: 'conta a', de: '2026-12-03', ate: '2026-12-03', linhas })
      const txt = await central.gravarMetricas({ conta: 'conta a', de: '2026-12-03', ate: '2026-12-03', linhas })
      expect(txt).toContain('Gravado: Conta A, 03/12: 1 linha, 1 campanha, 1 anúncio, R$ 10,50, 1 lead.')
      expect(db.tabelas.metricas_anuncio).toHaveLength(1)
      expect(await central.gravarCriativos({ conta: '111', itens: [{ anuncio_id: 'z', tipo: 'VIDEO', link_facebook: '/reel/9/' }] })).toContain('Criativos gravados: Conta A, 1 anúncio.')
      expect(db.tabelas.criativos[0]).toMatchObject({ projeto_id: P.inj, link_facebook: 'https://www.facebook.com/reel/9/' })
      expect(await central.listarContasAnuncio()).toContain('números até 03/12')
    })
    it('o resumo do dia avisa quando os números estão velhos', async () => {
      expect(await central.resumo()).toContain('Anúncios: Conta A ainda sem números')
      db.tabelas.contas_anuncio[0].coletado_ate = '2026-12-01'
      expect(await central.resumo()).toContain('Anúncios: ATENÇÃO, Conta A sem números novos desde')
      db.tabelas.contas_anuncio[0].coletado_ate = '2026-12-03'
      expect(await central.resumo()).toContain('Anúncios: Conta A com números até')
    })
  })
  describe('mandarParaCaixa', () => {
    it('grava na caixa com origem claude e não cria tarefa', async () => {
      const txt = await central.mandarParaCaixa({ texto: 'Rice pediu criativo novo\nno grupo', projeto: 'legion', pessoa: 'Rice Davidson' })
      expect(txt).toMatch(/^Mandado para a caixa de entrada: Rice pediu criativo novo · Legion Elite · Rice Davidson \(id: /)
      expect(txt).toContain('O Arthur decide no app')
      const [item] = db.tabelas.caixa_entrada
      expect(item).toMatchObject({ origem: 'claude', status: 'nova', projeto_id: P.leg, pessoa_id: 'pe-rice' })
      expect(db.tabelas.tarefas).toHaveLength(4)
    })
    it('aceita a origem de onde veio (trello, whatsapp) e item sem projeto', async () => {
      await central.mandarParaCaixa({ texto: 'Card novo no Trello', origem: 'trello' })
      expect(db.tabelas.caixa_entrada[0]).toMatchObject({ origem: 'trello', projeto_id: null })
    })
    it('recusa texto vazio', async () => {
      await expect(central.mandarParaCaixa({ texto: '  ' })).rejects.toThrow(/Texto/)
    })
  })

  describe('Trello', () => {
    const quadro = { id: 'tq1', quadro_id: 'q1', nome: 'IQuattro Dev', url: null, projeto_id: P.iq, cliente_id: null, so_meus: true, listas: null, ativo: true }
    const trello = () => criarTrelloMemoria({
      eu: { id: 'eu', username: 'arthur', fullName: 'Arthur' },
      quadros: [{ id: 'q1', name: 'IQuattro Dev', url: 'https://trello.com/b/q1', closed: false }],
      listas: { q1: [{ id: 'l1', name: 'A fazer', closed: false }] },
      cartoes: [cartaoFalso({ id: 'c1', name: 'Card novo', idBoard: 'q1', idList: 'l1', idMembers: ['eu'] })],
    }).trello

    it('resumo sem Trello configurado não fala de Trello', async () => {
      expect(await central.resumo()).not.toContain('Trello')
    })
    it('resumo com quadro e sem sincronização ainda', async () => {
      db.tabelas.trello_quadros = [{ ...quadro }]
      expect(await central.resumo()).toContain('Trello: ainda não sincronizou.')
    })
    it('resumo mostra a última sincronização e o erro, se houve', async () => {
      db.tabelas.trello_quadros = [{ ...quadro }]
      db.tabelas.sincronizacoes = [
        { id: 's1', fonte: 'trello', inicio: '2026-12-04T09:07:00Z', fim: '2026-12-04T09:07:05Z', criadas: 2, atualizadas: 1, erro: null },
      ]
      expect(await central.resumo()).toContain('Trello: sincronizado em 04/12 às 06:07 (2 novas, 1 atualizada).')
      db.tabelas.sincronizacoes.push({ id: 's2', fonte: 'trello', inicio: '2026-12-04T12:00:00Z', fim: '2026-12-04T12:00:01Z', criadas: 0, atualizadas: 0, erro: 'IQuattro Dev: Sem acesso no Trello (401).' })
      expect(await central.resumo()).toContain('Trello: ATENÇÃO, a sincronização de 04/12 às 09:00 falhou: IQuattro Dev: Sem acesso no Trello (401).')
    })
    it('resumo avisa quando a sincronização está velha (mais de 36 h)', async () => {
      db.tabelas.trello_quadros = [{ ...quadro }]
      db.tabelas.sincronizacoes = [{ id: 's1', fonte: 'trello', inicio: '2026-12-02T09:07:00Z', fim: '2026-12-02T09:07:05Z', criadas: 0, atualizadas: 0, erro: null }]
      expect(await central.resumo()).toMatch(/Trello: sincronizado em 02\/12 às 06:07 \(nada novo\)\. Atenção: faz mais de 36 h/)
    })
    it('tarefa e item fechados no Trello aparecem marcados nas listas', async () => {
      db.tabelas.tarefas.push({ id: 't9', titulo: 'Card arquivado', projeto_id: P.iq, cliente_id: null, status: 'a_fazer', prazo: null, pediu_id: null, origem: 'trello', origem_dados: { quadro: 'q1', lista: 'A fazer', titulo: 'Card arquivado', prazo: null, fechado: true, motivo: 'arquivado' } })
      expect(await central.listarTarefas({ projeto: 'iquattro' })).toMatch(/Card arquivado · IQuattro · sem prazo · fechado no Trello \(arquivado\)/)
      db.tabelas.caixa_entrada.push({ id: 'cx9', texto: 'Sugestão velha', projeto_id: P.iq, cliente_id: null, pessoa_id: null, origem: 'trello', status: 'nova', criado_em: '2026-12-03T12:00:00Z', origem_dados: { quadro: 'q1', lista: 'Feito', titulo: 'x', prazo: null, fechado: true, motivo: 'lista_concluida' } })
      expect(await central.listarCaixa({})).toContain('Sugestão velha · IQuattro · trello · fechado no Trello (lista de concluído)')
    })
    it('sincronizarTrello: resumo curto do que entrou', async () => {
      db.tabelas.trello_quadros = [{ ...quadro }]
      const txt = await central.sincronizarTrello(trello())
      expect(txt).toMatch(/^Trello sincronizado \(@arthur\): 1 sugestão nova na caixa/)
      expect(txt).toContain('IQuattro Dev: 1 card')
      expect(await central.sincronizarTrello(trello())).toMatch(/nada novo/)
    })
    it('sincronizarTrello sem Trello configurado no app: erro claro', async () => {
      await expect(central.sincronizarTrello(null)).rejects.toThrow(/TRELLO_API_KEY e TRELLO_TOKEN/)
    })
    it('sincronizarTrello com token recusado: erro', async () => {
      db.tabelas.trello_quadros = [{ ...quadro }]
      const t = criarTrelloMemoria({ eu: { id: 'eu', username: 'a', fullName: 'A' }, quadros: [], listas: {}, cartoes: [], credencialRecusada: true }).trello
      await expect(central.sincronizarTrello(t)).rejects.toThrow(/A sincronização do Trello falhou: O Trello recusou/)
    })
  })
})
