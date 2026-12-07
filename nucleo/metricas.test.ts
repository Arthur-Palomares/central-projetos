import { describe, expect, it } from 'vitest'
import { criarMetricas, linkMeta, prepararCriativos, prepararLinhas, resumir, rotuloTipo, situacaoConta, tipoCurto, type ContaAnuncio } from './metricas.ts'
import { criarRestMemoria } from './rest-memoria.ts'

const P = { iq: 'p-iq', inj: 'p-inj' }
const CONTA: ContaAnuncio = {
  id: 'ca-1', projeto_id: P.iq, cliente_id: 'c-iq', plataforma: 'meta', conta_id: '697545831375214',
  nome: 'CA - iQuattro Main', ativo: true, rotulo_resultado: 'leads', coletado_ate: null, coletado_em: null,
  resultado_principal: ['offsite_conversion.fb_pixel_lead', 'offsite_conversion.fb_pixel_custom.LeadComunidade'],
}

const agora = () => new Date('2026-12-07T15:00:00Z') // seg 07/12 em SP

function base() {
  return criarRestMemoria({
    projetos: [
      { id: P.iq, slug: 'iquattro', nome: 'IQuattro', sigla: 'IQ', ordem: 1, ativo: true },
      { id: P.inj, slug: 'injection', nome: 'Injection', sigla: 'IN', ordem: 3, ativo: true },
    ],
    clientes: [
      { id: 'c-iq', slug: 'iquattro-propria', nome: 'IQuattro', projeto_id: P.iq, ativo: true },
      { id: 'c-a', slug: 'injection-a', nome: 'Cliente A', projeto_id: P.inj, ativo: true },
    ],
    pessoas: [],
    contas_anuncio: [{ ...CONTA }],
    metricas_anuncio: [],
    criativos: [],
    sincronizacoes: [],
  })
}

describe('tipos de resultado', () => {
  it('tira o prefixo actions:/conversions: e dá nome em português', () => {
    expect(tipoCurto('actions:offsite_conversion.fb_pixel_lead')).toBe('offsite_conversion.fb_pixel_lead')
    expect(tipoCurto('conversions:offsite_conversion.fb_pixel_custom.LeadComunidade')).toBe('offsite_conversion.fb_pixel_custom.LeadComunidade')
    expect(tipoCurto(' profile_visit_view ')).toBe('profile_visit_view')
    expect(rotuloTipo('offsite_conversion.fb_pixel_lead')).toBe('Leads no site')
    expect(rotuloTipo('offsite_conversion.fb_pixel_custom.LeadComunidade')).toBe('LeadComunidade')
    expect(rotuloTipo('video_thruplay_watched_actions')).toBe('ThruPlays')
    expect(rotuloTipo('algo_novo')).toBe('algo_novo')
  })
})

const AD = { campanha_id: '120', conjunto_id: '130', anuncio_id: '140' }

describe('prepararLinhas', () => {
  it('normaliza números, nomes e tipos de resultado', () => {
    const [l] = prepararLinhas([{
      data: '2026-12-05', ...AD, campanha_nome: 'LP FORM', conjunto_nome: 'Aberto', anuncio_nome: 'Vídeo 1', status: 'ACTIVE',
      investimento: 'R$ 1.250,50', impressoes: '9020', cliques: 258,
      resultados: { 'actions:offsite_conversion.fb_pixel_lead': 2, 'conversions:offsite_conversion.fb_pixel_custom.LeadComunidade': '3', profile_visit_view: 10 },
    }], '2026-12-05', '2026-12-06')
    expect(l).toEqual({
      data: '2026-12-05', ...AD, campanha_nome: 'LP FORM', conjunto_nome: 'Aberto', anuncio_nome: 'Vídeo 1', status: 'ACTIVE',
      investimento: 1250.5, impressoes: 9020, cliques: 258,
      tipo_resultado: 'offsite_conversion.fb_pixel_lead',
      resultados_tipo: { 'offsite_conversion.fb_pixel_lead': 2, 'offsite_conversion.fb_pixel_custom.LeadComunidade': 3, profile_visit_view: 10 },
    })
  })
  it('ignora "mixed" e valores vazios', () => {
    const [l] = prepararLinhas([{ data: '2026-12-05', ...AD, investimento: 10, resultados: { mixed: 'Not available', video_thruplay_watched_actions: 900, reach: '' } }], '2026-12-05', '2026-12-05')
    expect(l.resultados_tipo).toEqual({ video_thruplay_watched_actions: 900 })
    expect(l.tipo_resultado).toBe('video_thruplay_watched_actions')
  })
  it('recusa linha fora do período, sem ids, repetida ou negativa', () => {
    expect(() => prepararLinhas([{ data: '2026-12-01', ...AD, investimento: 1 }], '2026-12-05', '2026-12-06')).toThrow(/fora do período/)
    expect(() => prepararLinhas([{ data: '2026-12-05', campanha_id: '1', conjunto_id: '2', investimento: 1 }], '2026-12-05', '2026-12-06')).toThrow(/anuncio_id/)
    expect(() => prepararLinhas([
      { data: '2026-12-05', ...AD, investimento: 1 },
      { data: '2026-12-05', ...AD, investimento: 2 },
    ], '2026-12-05', '2026-12-06')).toThrow(/repetido/)
    expect(() => prepararLinhas([{ data: '2026-12-05', ...AD, investimento: -3 }], '2026-12-05', '2026-12-06')).toThrow(/negativo/)
  })
})

describe('criativos', () => {
  it('links do Meta viram https', () => {
    expect(linkMeta('/reel/142/', 'facebook')).toBe('https://www.facebook.com/reel/142/')
    expect(linkMeta('3976_1631', 'facebook')).toBe('https://www.facebook.com/3976_1631')
    expect(linkMeta('https://www.instagram.com/p/abc/', 'instagram')).toBe('https://www.instagram.com/p/abc/')
    expect(linkMeta('', 'instagram')).toBeNull()
    expect(() => linkMeta('javascript:alert(1)', 'facebook')).toThrow(/inválido/)
  })
  it('valida e normaliza', () => {
    expect(prepararCriativos([{ anuncio_id: ' 140 ', tipo: 'video', miniatura_url: 'https://x/y.jpg', link_facebook: '/reel/1/' }])).toEqual([{
      anuncio_id: '140', criativo_id: null, tipo: 'VIDEO', titulo: null, texto: null, miniatura_url: 'https://x/y.jpg',
      link_facebook: 'https://www.facebook.com/reel/1/', link_instagram: null,
    }])
    expect(() => prepararCriativos([{ tipo: 'VIDEO' }])).toThrow(/anuncio_id/)
    expect(() => prepararCriativos([{ anuncio_id: '1', miniatura_url: 'ftp://x' }])).toThrow(/https/)
  })
})

describe('resumir', () => {
  const lead = 'offsite_conversion.fb_pixel_lead'
  const L = (data: string, camp: string, conj: string, ad: string, inv: number, tipos: Record<string, number>, status = 'ACTIVE') => ({
    data, campanha_id: camp, campanha_nome: `Camp ${camp}`, conjunto_id: conj, conjunto_nome: `Conj ${conj}`, anuncio_id: ad, anuncio_nome: `Ad ${ad}`,
    investimento: inv, resultados_tipo: tipos, tipo_resultado: Object.keys(tipos)[0] ?? null, status,
  })
  const linhas: Parameters<typeof resumir>[1] = [
    L('2026-11-25', 'a', 'a1', 'x', 100, { [lead]: 2 }),
    L('2026-12-01', 'a', 'a1', 'x', 60, { [lead]: 3 }),
    L('2026-12-01', 'a', 'a1', 'y', 40, { [lead]: 1 }),
    L('2026-12-03', 'a', 'a2', 'z', 100, { [lead]: 6 }, 'PAUSED'),
    L('2026-12-03', 'v', 'v1', 'w', 50, { video_thruplay_watched_actions: 5000 }),
  ]
  const r = resumir([CONTA], linhas, '2026-11-30', '2026-12-06')

  it('compara o período com o anterior do mesmo tamanho', () => {
    expect(r.deAnt).toBe('2026-11-23')
    expect(r.ateAnt).toBe('2026-11-29')
    expect(r.atual).toMatchObject({ investimento: 250, resultados: 10, cpr: 25 })
    expect(r.anterior).toMatchObject({ investimento: 100, resultados: 2, cpr: 50 })
    expect(r.variacaoCpr).toBeCloseTo(-50)
    expect(r.rotulo).toBe('leads')
  })
  it('série por dia com todos os dias do período', () => {
    expect(r.porDia).toHaveLength(7)
    expect(r.porDia.find((d) => d.data === '2026-12-03')).toEqual({ data: '2026-12-03', investimento: 150, resultados: 6 })
    expect(r.porDia.find((d) => d.data === '2026-12-02')).toEqual({ data: '2026-12-02', investimento: 0, resultados: 0 })
  })
  it('árvore campanha → conjunto → anúncio, por investimento', () => {
    expect(r.campanhas.map((c) => c.nome)).toEqual(['Camp a', 'Camp v'])
    const a = r.campanhas[0]
    expect(a).toMatchObject({ nivel: 'campanha', status: 'ACTIVE', investimento: 200, resultados: 10, cpr: 20, cprAnterior: 50 })
    expect(a.filhos.map((c) => [c.nome, c.investimento, c.status])).toEqual([['Conj a1', 100, 'ACTIVE'], ['Conj a2', 100, 'PAUSED']])
    expect(a.filhos[0].filhos.map((c) => [c.nivel, c.nome, c.investimento, c.resultados])).toEqual([['anuncio', 'Ad x', 60, 3], ['anuncio', 'Ad y', 40, 1]])
    expect(a.filhos[0].filhos[0]).toMatchObject({ investimentoAnterior: 100, resultadosAnterior: 2, cprAnterior: 50 })
    expect(r.campanhas[1]).toMatchObject({ resultados: 0, cpr: null, principal: false, resultadoProprio: 5000, rotuloProprio: 'ThruPlays' })
  })
  it('tipos: o principal primeiro', () => {
    expect(r.tipos).toEqual([
      { tipo: lead, rotulo: 'Leads no site', valor: 10, principal: true },
      { tipo: 'video_thruplay_watched_actions', rotulo: 'ThruPlays', valor: 5000, principal: false },
    ])
  })
})

describe('situacaoConta', () => {
  it('nunca coletou, em dia e atrasada (mais de 2 dias)', () => {
    expect(situacaoConta(CONTA, '2026-12-07')).toMatchObject({ nunca: true, velha: true })
    expect(situacaoConta({ ...CONTA, coletado_ate: '2026-12-06' }, '2026-12-07')).toMatchObject({ nunca: false, velha: false, dias: 1 })
    expect(situacaoConta({ ...CONTA, coletado_ate: '2026-12-05' }, '2026-12-07')).toMatchObject({ velha: false, dias: 2 })
    expect(situacaoConta({ ...CONTA, coletado_ate: '2026-12-04' }, '2026-12-07')).toMatchObject({ velha: true, dias: 3 })
  })
})

describe('criarMetricas', () => {
  it('gravar substitui o período inteiro e marca a coleta', async () => {
    const db = base()
    const m = criarMetricas(db.rest, agora)
    await m.gravar({ conta: '697545831375214', de: '2026-12-05', ate: '2026-12-06', linhas: [
      { data: '2026-12-05', ...AD, investimento: 10, resultados: { 'actions:offsite_conversion.fb_pixel_lead': 1 } },
      { data: '2026-12-06', ...AD, investimento: 20 },
    ] })
    const r = await m.gravar({ conta: 'iquattro main', de: '2026-12-06', ate: '2026-12-06', linhas: [
      { data: '2026-12-06', ...AD, investimento: 25 },
    ] })
    expect(r).toMatchObject({ linhas: 1, investimento: 25, anuncios: 1 })
    expect(db.tabelas.metricas_anuncio.map((l) => [l.data, l.investimento])).toEqual([['2026-12-05', 10], ['2026-12-06', 25]])
    expect(db.tabelas.metricas_anuncio[0]).toMatchObject({ projeto_id: P.iq, cliente_id: 'c-iq', anuncio_id: '140', resultados_tipo: { 'offsite_conversion.fb_pixel_lead': 1 } })
    expect(db.tabelas.contas_anuncio[0].coletado_ate).toBe('2026-12-06')
    expect(db.tabelas.sincronizacoes).toHaveLength(2)
    expect(db.tabelas.sincronizacoes[1]).toMatchObject({ fonte: 'meta', criadas: 1 })
  })
  it('gravar sem linhas (nenhum gasto) também marca a coleta', async () => {
    const db = base()
    await criarMetricas(db.rest, agora).gravar({ conta: CONTA.id, de: '2026-12-06', ate: '2026-12-06', linhas: [] })
    expect(db.tabelas.contas_anuncio[0].coletado_ate).toBe('2026-12-06')
  })
  it('recusa período no futuro ou conta desconhecida', async () => {
    const m = criarMetricas(base().rest, agora)
    await expect(m.gravar({ conta: CONTA.id, de: '2026-12-07', ate: '2026-12-08', linhas: [] })).rejects.toThrow(/passar de hoje/)
    await expect(m.gravar({ conta: 'nada', de: '2026-12-06', ate: '2026-12-06', linhas: [] })).rejects.toThrow(/Conta de anúncio/)
  })
  it('resumo por cliente: mesmo cliente de outro projeto é recusado', async () => {
    const db = base()
    const m = criarMetricas(db.rest, agora)
    await expect(m.resumo({ cliente: 'cliente a', projeto: 'iquattro' })).rejects.toThrow(/é da Injection/)
    const r = await m.resumo({ cliente: 'iquattro' })
    expect(r?.atual.investimento).toBe(0)
    expect(await m.resumo({ cliente: 'cliente a' })).toBeNull()
  })
  it('salvarConta muda o resultado principal e o resumo passa a contar o novo tipo', async () => {
    const db = base()
    const m = criarMetricas(db.rest, agora)
    await m.gravar({ conta: CONTA.id, de: '2026-12-06', ate: '2026-12-06', linhas: [
      { data: '2026-12-06', ...AD, investimento: 10, resultados: { profile_visit_view: 7, 'offsite_conversion.fb_pixel_lead': 1 } },
    ] })
    await m.salvarConta(CONTA.id, { resultado_principal: ['profile_visit_view'], rotulo_resultado: 'visitas' })
    expect(db.tabelas.contas_anuncio[0]).toMatchObject({ resultado_principal: ['profile_visit_view'], rotulo_resultado: 'visitas' })
    const r = await m.resumo({ cliente: 'iquattro', de: '2026-11-30', ate: '2026-12-06' })
    expect(r?.atual).toMatchObject({ investimento: 10, resultados: 7 })
    expect(r?.rotulo).toBe('visitas')
    await expect(m.salvarConta(CONTA.id, { resultado_principal: [] })).rejects.toThrow(/pelo menos um tipo/)
  })
  it('resumo lê mais de 1000 linhas e respeita o período escolhido', async () => {
    const db = base()
    for (let i = 0; i < 1200; i++) {
      db.tabelas.metricas_anuncio.push({ conta_anuncio_id: CONTA.id, data: '2026-11-10', campanha_id: 'c', conjunto_id: 'j', anuncio_id: `a${i}`, investimento: 1, resultados_tipo: {} })
    }
    db.tabelas.metricas_anuncio.push({ conta_anuncio_id: CONTA.id, data: '2026-12-01', campanha_id: 'c', conjunto_id: 'j', anuncio_id: 'a1', investimento: 5, resultados_tipo: {} })
    const r = await criarMetricas(db.rest, agora).resumo({ conta: CONTA.id, de: '2026-11-01', ate: '2026-11-30' })
    expect(r?.atual.investimento).toBe(1200)
    expect(r?.campanhas[0].filhos[0].filhos).toHaveLength(1200)
  })
  it('criativos: grava, mantém a cópia da miniatura e refaz quando o criativo muda', async () => {
    const db = base()
    const m = criarMetricas(db.rest, agora)
    await m.gravarCriativos({ conta: CONTA.id, itens: [{ anuncio_id: '140', criativo_id: 'k1', tipo: 'VIDEO', miniatura_url: 'https://cdn/1.jpg' }] })
    const [c] = await m.criativos(CONTA.id)
    await m.marcarCopia(c.id, 'ca-1/140.jpg')
    expect(await m.semCopia()).toHaveLength(0)
    await m.gravarCriativos({ conta: CONTA.id, itens: [{ anuncio_id: '140', criativo_id: 'k1', texto: 'novo texto' }] })
    expect((await m.criativos(CONTA.id, ['140']))[0]).toMatchObject({ miniatura_path: 'ca-1/140.jpg', texto: 'novo texto', miniatura_url: 'https://cdn/1.jpg' })
    await m.gravarCriativos({ conta: CONTA.id, itens: [{ anuncio_id: '140', criativo_id: 'k2', miniatura_url: 'https://cdn/2.jpg' }] })
    expect((await m.semCopia()).map((x) => x.miniatura_url)).toEqual(['https://cdn/2.jpg'])
    expect(await m.criativos(CONTA.id, [])).toEqual([])
  })
})
