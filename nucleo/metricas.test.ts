import { describe, expect, it } from 'vitest'
import { criarMetricas, prepararLinhas, resumir, rotuloTipo, situacaoConta, tipoCurto, type ContaAnuncio } from './metricas.ts'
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
    metricas_campanha: [],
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

describe('prepararLinhas', () => {
  it('normaliza números e tipos e calcula o resultado principal', () => {
    const [l] = prepararLinhas(CONTA, [{
      data: '2026-12-05', campanha_id: '120', campanha_nome: 'LP FORM', status: 'ACTIVE',
      investimento: 'R$ 1.250,50', impressoes: '9020', cliques: 258,
      resultados: { 'actions:offsite_conversion.fb_pixel_lead': 2, 'conversions:offsite_conversion.fb_pixel_custom.LeadComunidade': '3', profile_visit_view: 10 },
    }], '2026-12-05', '2026-12-06')
    expect(l).toEqual({
      data: '2026-12-05', campanha_id: '120', campanha_nome: 'LP FORM', status: 'ACTIVE',
      investimento: 1250.5, impressoes: 9020, cliques: 258, resultados: 5,
      tipo_resultado: 'offsite_conversion.fb_pixel_lead',
      resultados_tipo: { 'offsite_conversion.fb_pixel_lead': 2, 'offsite_conversion.fb_pixel_custom.LeadComunidade': 3, profile_visit_view: 10 },
    })
  })
  it('ignora "mixed" e valores vazios; sem resultado principal fica 0', () => {
    const [l] = prepararLinhas(CONTA, [{ data: '2026-12-05', campanha_id: '9', investimento: 10, resultados: { mixed: 'Not available', video_thruplay_watched_actions: 900, reach: '' } }], '2026-12-05', '2026-12-05')
    expect(l.resultados_tipo).toEqual({ video_thruplay_watched_actions: 900 })
    expect(l.resultados).toBe(0)
    expect(l.tipo_resultado).toBe('video_thruplay_watched_actions')
  })
  it('recusa linha fora do período, sem campanha ou repetida', () => {
    expect(() => prepararLinhas(CONTA, [{ data: '2026-12-01', campanha_id: '1', investimento: 1 }], '2026-12-05', '2026-12-06')).toThrow(/fora do período/)
    expect(() => prepararLinhas(CONTA, [{ data: '2026-12-05', investimento: 1 }], '2026-12-05', '2026-12-06')).toThrow(/campanha_id/)
    expect(() => prepararLinhas(CONTA, [
      { data: '2026-12-05', campanha_id: '1', investimento: 1 },
      { data: '2026-12-05', campanha_id: '1', investimento: 2 },
    ], '2026-12-05', '2026-12-06')).toThrow(/repetida/)
    expect(() => prepararLinhas(CONTA, [{ data: '2026-12-05', campanha_id: '1', investimento: -3 }], '2026-12-05', '2026-12-06')).toThrow(/negativo/)
  })
})

describe('resumir', () => {
  const linhas: Parameters<typeof resumir>[1] = [
    { data: '2026-11-25', campanha_id: 'a', campanha_nome: 'Leads', investimento: 100, resultados: 2, resultados_tipo: { 'offsite_conversion.fb_pixel_lead': 2 }, tipo_resultado: 'offsite_conversion.fb_pixel_lead', status: 'ACTIVE' },
    { data: '2026-12-01', campanha_id: 'a', campanha_nome: 'Leads', investimento: 100, resultados: 4, resultados_tipo: { 'offsite_conversion.fb_pixel_lead': 4 }, tipo_resultado: 'offsite_conversion.fb_pixel_lead', status: 'ACTIVE' },
    { data: '2026-12-03', campanha_id: 'a', campanha_nome: 'Leads', investimento: 100, resultados: 6, resultados_tipo: { 'offsite_conversion.fb_pixel_lead': 6 }, tipo_resultado: 'offsite_conversion.fb_pixel_lead', status: 'PAUSED' },
    { data: '2026-12-03', campanha_id: 'v', campanha_nome: 'Vídeo', investimento: 50, resultados: 0, resultados_tipo: { video_thruplay_watched_actions: 5000 }, tipo_resultado: 'video_thruplay_watched_actions', status: 'ACTIVE' },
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
  it('campanhas por investimento, com status do último dia e o tipo de resultado', () => {
    expect(r.campanhas.map((c) => c.nome)).toEqual(['Leads', 'Vídeo'])
    expect(r.campanhas[0]).toMatchObject({ status: 'PAUSED', investimento: 200, resultados: 10, cpr: 20, cprAnterior: 50 })
    expect(r.campanhas[1]).toMatchObject({ resultados: 0, cpr: null, principal: false, resultadoProprio: 5000, rotuloProprio: 'ThruPlays' })
  })
  it('tipos: o principal primeiro', () => {
    expect(r.tipos).toEqual([
      { tipo: 'offsite_conversion.fb_pixel_lead', rotulo: 'Leads no site', valor: 10, principal: true },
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
      { data: '2026-12-05', campanha_id: 'a', investimento: 10, resultados: { 'actions:offsite_conversion.fb_pixel_lead': 1 } },
      { data: '2026-12-06', campanha_id: 'a', investimento: 20 },
    ] })
    const r = await m.gravar({ conta: 'iquattro main', de: '2026-12-06', ate: '2026-12-06', linhas: [
      { data: '2026-12-06', campanha_id: 'a', investimento: 25 },
    ] })
    expect(r).toMatchObject({ linhas: 1, investimento: 25 })
    expect(db.tabelas.metricas_campanha.map((l) => [l.data, l.investimento])).toEqual([['2026-12-05', 10], ['2026-12-06', 25]])
    expect(db.tabelas.metricas_campanha[0]).toMatchObject({ projeto_id: P.iq, cliente_id: 'c-iq', resultados: 1 })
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
      { data: '2026-12-06', campanha_id: 'a', investimento: 10, resultados: { profile_visit_view: 7, 'offsite_conversion.fb_pixel_lead': 1 } },
    ] })
    await m.salvarConta(CONTA.id, { resultado_principal: ['profile_visit_view'], rotulo_resultado: 'visitas' })
    expect(db.tabelas.contas_anuncio[0]).toMatchObject({ resultado_principal: ['profile_visit_view'], rotulo_resultado: 'visitas' })
    const r = await m.resumo({ cliente: 'iquattro', de: '2026-11-30', ate: '2026-12-06' })
    expect(r?.atual).toMatchObject({ investimento: 10, resultados: 7 })
    expect(r?.rotulo).toBe('visitas')
    await expect(m.salvarConta(CONTA.id, { resultado_principal: [] })).rejects.toThrow(/pelo menos um tipo/)
  })
})
