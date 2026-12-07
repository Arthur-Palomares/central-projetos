// Métricas de anúncios (etapa 3): gravar o que a rotina do Claude lê no Meta e resumir
// para o app, o Conector e o relatório. Regras num lugar só, com testes.
//
// Cada campanha mede um tipo de resultado (leads, visitas ao perfil, vídeo...). Somar tudo
// daria um número sem sentido; por isso cada conta tem um "resultado principal" (lista de
// tipos) e o custo por resultado usa só ele. Todos os tipos ficam em resultados_tipo e o
// principal é recalculado na leitura: mudar o resultado principal em Ajustes vale também
// para o passado, sem regravar nada.

import { criarDados } from './dados.ts'
import { dataValida, diasEntre, hojeSP, somarDias } from './datas.ts'
import { acharPorNome, normalizar } from './nomes.ts'
import { falha, lerNumero } from './regras.ts'
import type { Rest } from './supabase-rest.ts'

export type ContaAnuncio = {
  id: string
  projeto_id: string
  cliente_id: string
  plataforma: 'meta' | 'google'
  conta_id: string
  nome: string | null
  ativo: boolean
  resultado_principal: string[]
  rotulo_resultado: string
  coletado_ate: string | null
  coletado_em: string | null
}

export type LinhaMetrica = {
  data: string
  campanha_id: string
  campanha_nome: string | null
  status: string | null
  investimento: number
  impressoes: number | null
  cliques: number | null
  resultados: number
  tipo_resultado: string | null
  resultados_tipo: Record<string, number>
}

/** Entrada da rotina: resultados como { indicador do Meta: valor }. */
export type EntradaMetrica = {
  data?: string
  campanha_id?: string
  campanha_nome?: string | null
  status?: string | null
  investimento?: number | string | null
  impressoes?: number | string | null
  cliques?: number | string | null
  resultados?: Record<string, number | string | null> | null
  tipo_resultado?: string | null
}

const CONTA_SELECT = 'id,projeto_id,cliente_id,plataforma,conta_id,nome,ativo,resultado_principal,rotulo_resultado,coletado_ate,coletado_em'

const ROTULOS: Record<string, string> = {
  'offsite_conversion.fb_pixel_lead': 'Leads no site',
  'onsite_conversion.lead_grouped': 'Leads (formulário)',
  'leadgen.other': 'Leads (formulário)',
  lead: 'Leads',
  'onsite_conversion.messaging_conversation_started_7d': 'Conversas iniciadas',
  'offsite_conversion.fb_pixel_purchase': 'Compras',
  'offsite_conversion.fb_pixel_add_to_cart': 'Adições ao carrinho',
  'offsite_conversion.fb_pixel_view_content': 'Visualizações de conteúdo',
  profile_visit_view: 'Visitas ao perfil',
  video_thruplay_watched_actions: 'ThruPlays',
  link_click: 'Cliques no link',
  omni_landing_page_view: 'Visualizações da página',
  post_engagement: 'Engajamentos',
  reach: 'Alcance',
}

/** "actions:offsite_conversion.fb_pixel_lead" → "offsite_conversion.fb_pixel_lead". */
export function tipoCurto(indicador: string): string {
  return indicador.trim().replace(/^(actions|conversions):/, '')
}

export function rotuloTipo(tipo: string): string {
  const t = tipoCurto(tipo)
  if (ROTULOS[t]) return ROTULOS[t]
  const custom = /fb_pixel_custom\.(.+)$/.exec(t)
  return custom ? custom[1] : t
}

function principalDe(tipos: Record<string, number>, principal: string[]): number {
  return principal.reduce((s, t) => s + (tipos[t] ?? 0), 0)
}

function inteiro(v: number | string | null | undefined, campo: string): number | null {
  const n = lerNumero(v ?? null, campo)
  return n == null ? null : Math.round(n)
}

/** Valida e normaliza as linhas de um período de uma conta. */
export function prepararLinhas(conta: ContaAnuncio, entrada: EntradaMetrica[], de: string, ate: string): LinhaMetrica[] {
  if (!Array.isArray(entrada)) falha('As linhas precisam vir numa lista.')
  const vistas = new Set<string>()
  return entrada.map((e, i) => {
    const onde = `Linha ${i + 1}`
    const data = (e.data ?? '').trim()
    if (!dataValida(data)) falha(`${onde}: data "${e.data ?? ''}" inválida. Use AAAA-MM-DD.`)
    if (data < de || data > ate) falha(`${onde}: ${data} está fora do período (${de} a ${ate}).`)
    const campanha = String(e.campanha_id ?? '').trim()
    if (!campanha) falha(`${onde}: falta campanha_id.`)
    const chave = `${data}|${campanha}`
    if (vistas.has(chave)) falha(`${onde}: campanha ${campanha} repetida no dia ${data}.`)
    vistas.add(chave)
    const investimento = lerNumero(e.investimento ?? 0, `${onde}: investimento`) ?? 0
    if (investimento < 0) falha(`${onde}: investimento negativo.`)

    const tipos: Record<string, number> = {}
    let primeiro: string | null = null
    for (const [ind, v] of Object.entries(e.resultados ?? {})) {
      const t = tipoCurto(ind)
      if (!t || t === 'mixed') continue
      if (v == null || v === '' || (typeof v === 'string' && !/\d/.test(v))) continue
      const n = lerNumero(v, `${onde}: resultado ${t}`) ?? 0
      tipos[t] = (tipos[t] ?? 0) + n
      primeiro ??= t
    }
    return {
      data,
      campanha_id: campanha,
      campanha_nome: e.campanha_nome?.trim() || null,
      status: e.status?.trim() || null,
      investimento,
      impressoes: inteiro(e.impressoes, `${onde}: impressões`),
      cliques: inteiro(e.cliques, `${onde}: cliques`),
      resultados: principalDe(tipos, conta.resultado_principal),
      tipo_resultado: e.tipo_resultado ? tipoCurto(e.tipo_resultado) : primeiro,
      resultados_tipo: tipos,
    }
  })
}

type LinhaLida = {
  data: string
  campanha_id: string
  campanha_nome?: string | null
  status?: string | null
  investimento: number | string
  impressoes?: number | string | null
  cliques?: number | string | null
  resultados?: number | string | null
  tipo_resultado?: string | null
  resultados_tipo?: Record<string, number> | null
  conta_anuncio_id?: string
}

export type Totais = { investimento: number; resultados: number; cpr: number | null; impressoes: number; cliques: number }
export type CampanhaResumo = {
  id: string
  nome: string
  status: string | null
  investimento: number
  resultados: number
  cpr: number | null
  investimentoAnterior: number
  cprAnterior: number | null
  principal: boolean
  tipoProprio: string | null
  rotuloProprio: string | null
  resultadoProprio: number
}
export type ResumoMetricas = {
  de: string
  ate: string
  deAnt: string
  ateAnt: string
  rotulo: string
  contas: ContaAnuncio[]
  atual: Totais
  anterior: Totais
  variacaoCpr: number | null
  variacaoInvestimento: number | null
  porDia: { data: string; investimento: number; resultados: number }[]
  campanhas: CampanhaResumo[]
  tipos: { tipo: string; rotulo: string; valor: number; principal: boolean }[]
}

const num = (v: unknown) => (v == null || v === '' ? 0 : Number(v))

function variacao(atual: number | null, anterior: number | null): number | null {
  return atual != null && anterior != null && anterior > 0 ? ((atual - anterior) / anterior) * 100 : null
}

/** Resume o período [de, ate] contra o período anterior do mesmo tamanho. */
export function resumir(contas: ContaAnuncio[], linhas: LinhaLida[], de: string, ate: string): ResumoMetricas {
  const dias = diasEntre(de, ate) + 1
  const deAnt = somarDias(de, -dias)
  const ateAnt = somarDias(de, -1)
  const porId = new Map(contas.map((c) => [c.id, c]))
  const principalDaLinha = (l: LinhaLida) => {
    const c = (l.conta_anuncio_id && porId.get(l.conta_anuncio_id)) || contas[0]
    if (l.resultados_tipo && Object.keys(l.resultados_tipo).length && c) return principalDe(l.resultados_tipo, c.resultado_principal)
    return num(l.resultados)
  }
  const ehPrincipal = (t: string) => contas.some((c) => c.resultado_principal.includes(t))

  const totais = (a: string, b: string): Totais => {
    const ls = linhas.filter((l) => l.data >= a && l.data <= b)
    const investimento = ls.reduce((s, l) => s + num(l.investimento), 0)
    const resultados = ls.reduce((s, l) => s + principalDaLinha(l), 0)
    return {
      investimento,
      resultados,
      cpr: resultados > 0 ? investimento / resultados : null,
      impressoes: ls.reduce((s, l) => s + num(l.impressoes), 0),
      cliques: ls.reduce((s, l) => s + num(l.cliques), 0),
    }
  }
  const atual = totais(de, ate)
  const anterior = totais(deAnt, ateAnt)

  const porDia = Array.from({ length: dias }, (_, i) => {
    const data = somarDias(de, i)
    const ls = linhas.filter((l) => l.data === data)
    return { data, investimento: ls.reduce((s, l) => s + num(l.investimento), 0), resultados: ls.reduce((s, l) => s + principalDaLinha(l), 0) }
  })

  type Acum = { id: string; nome: string; status: string | null; ultimo: string; tipo: string | null; inv: number; res: number; invAnt: number; resAnt: number; tipos: Record<string, number> }
  const camp = new Map<string, Acum>()
  for (const l of [...linhas].sort((a, b) => a.data.localeCompare(b.data))) {
    const noAtual = l.data >= de && l.data <= ate
    const noAnt = l.data >= deAnt && l.data <= ateAnt
    if (!noAtual && !noAnt) continue
    let c = camp.get(l.campanha_id)
    if (!c) {
      c = { id: l.campanha_id, nome: l.campanha_id, status: null, ultimo: '', tipo: null, inv: 0, res: 0, invAnt: 0, resAnt: 0, tipos: {} }
      camp.set(l.campanha_id, c)
    }
    if (l.campanha_nome) c.nome = l.campanha_nome
    if (noAtual) {
      c.inv += num(l.investimento)
      c.res += principalDaLinha(l)
      for (const [t, v] of Object.entries(l.resultados_tipo ?? {})) c.tipos[t] = (c.tipos[t] ?? 0) + v
      if (l.tipo_resultado) c.tipo = l.tipo_resultado
      if (l.data >= c.ultimo) { c.ultimo = l.data; c.status = l.status ?? c.status }
    } else {
      c.invAnt += num(l.investimento)
      c.resAnt += principalDaLinha(l)
    }
  }
  const campanhas: CampanhaResumo[] = [...camp.values()]
    .filter((c) => c.inv > 0 || c.res > 0 || Object.keys(c.tipos).length > 0)
    .map((c) => ({
      id: c.id, nome: c.nome, status: c.status, investimento: c.inv, resultados: c.res,
      cpr: c.res > 0 ? c.inv / c.res : null,
      investimentoAnterior: c.invAnt,
      cprAnterior: c.resAnt > 0 ? c.invAnt / c.resAnt : null,
      principal: c.res > 0 || (c.tipo != null && ehPrincipal(c.tipo)),
      tipoProprio: c.tipo,
      rotuloProprio: c.tipo ? rotuloTipo(c.tipo) : null,
      resultadoProprio: c.tipo ? c.tipos[c.tipo] ?? 0 : 0,
    }))
    .sort((a, b) => b.investimento - a.investimento || a.nome.localeCompare(b.nome))

  const somaTipos: Record<string, number> = {}
  for (const l of linhas) {
    if (l.data < de || l.data > ate) continue
    for (const [t, v] of Object.entries(l.resultados_tipo ?? {})) somaTipos[t] = (somaTipos[t] ?? 0) + v
  }
  const tipos = Object.entries(somaTipos)
    .map(([tipo, valor]) => ({ tipo, rotulo: rotuloTipo(tipo), valor, principal: ehPrincipal(tipo) }))
    .sort((a, b) => Number(b.principal) - Number(a.principal) || b.valor - a.valor)

  const rotulos = [...new Set(contas.map((c) => c.rotulo_resultado))]
  return {
    de, ate, deAnt, ateAnt,
    rotulo: rotulos.length === 1 ? rotulos[0] : 'resultados',
    contas, atual, anterior,
    variacaoCpr: variacao(atual.cpr, anterior.cpr),
    variacaoInvestimento: variacao(atual.investimento, anterior.investimento),
    porDia, campanhas, tipos,
  }
}

export type SituacaoConta = { conta: ContaAnuncio; nunca: boolean; velha: boolean; dias: number | null }

/** Velha: mais de 2 dias sem número novo (o normal é ter até ontem). */
export function situacaoConta(conta: ContaAnuncio, hoje: string): SituacaoConta {
  if (!conta.coletado_ate) return { conta, nunca: true, velha: true, dias: null }
  const dias = diasEntre(conta.coletado_ate, hoje)
  return { conta, nunca: false, velha: dias > 2, dias }
}

/** "leads" → "lead" (para "1 lead", "custo por lead"). */
export function singular(rotulo: string): string {
  return rotulo.endsWith('s') ? rotulo.slice(0, -1) : rotulo
}

/** Status de campanha do Meta em português. */
export function rotuloStatus(s: string | null): string | null {
  if (!s) return null
  return ({ ACTIVE: 'ativa', PAUSED: 'pausada', ARCHIVED: 'arquivada', DELETED: 'apagada', CAMPAIGN_PAUSED: 'pausada', ADSET_PAUSED: 'pausada' } as Record<string, string>)[s] ?? s.toLowerCase()
}

export function nomeConta(c: Pick<ContaAnuncio, 'nome' | 'conta_id'>): string {
  return c.nome || c.conta_id
}

export function criarMetricas(rest: Rest, agora: () => Date = () => new Date()) {
  const d = criarDados(rest, agora)
  const hoje = () => hojeSP(agora())

  async function contas(f: { todas?: boolean } = {}): Promise<ContaAnuncio[]> {
    const params: Record<string, string> = { select: CONTA_SELECT, order: 'nome' }
    if (!f.todas) params.ativo = 'eq.true'
    return rest.get<ContaAnuncio>('contas_anuncio', params)
  }

  async function conta(termo: string): Promise<ContaAnuncio> {
    const todas = await contas({ todas: true })
    const t = termo.trim()
    const exata = todas.find((c) => c.id === t || c.conta_id === t.replace(/^act_/, ''))
    if (exata) return exata
    const r = acharPorNome(todas.map((c) => ({ ...c, nome: nomeConta(c), slug: c.conta_id })), t, 'conta de anúncio')
    return 'ok' in r ? todas.find((c) => c.id === r.ok.id)! : falha(r.erro)
  }

  return {
    contas,
    conta,
    hoje,

    async gravar(i: { conta: string; de: string; ate: string; linhas: EntradaMetrica[] }) {
      const c = await conta(i.conta)
      for (const [k, v] of [['de', i.de], ['ate', i.ate]] as const) {
        if (!dataValida(v)) falha(`Data "${v ?? ''}" inválida em "${k}". Use AAAA-MM-DD.`)
      }
      if (i.de > i.ate) falha(`Período inválido: de ${i.de} até ${i.ate}.`)
      if (i.ate > hoje()) falha(`O período não pode passar de hoje (${hoje()}).`)
      if (diasEntre(i.de, i.ate) > 92) falha('Período longo demais (máximo 93 dias por vez).')
      if (!c.ativo) falha(`A conta ${nomeConta(c)} está desativada na Central.`)
      const linhas = prepararLinhas(c, i.linhas ?? [], i.de, i.ate)
      const r = await rest.rpc<{ linhas: number; investimento: number }>('gravar_metricas', {
        p_conta: c.id, p_de: i.de, p_ate: i.ate, p_linhas: linhas,
      })
      return {
        conta: c,
        linhas: Number(r.linhas),
        investimento: Number(r.investimento),
        campanhas: new Set(linhas.map((l) => l.campanha_id)).size,
        resultados: linhas.reduce((s, l) => s + l.resultados, 0),
      }
    },

    /** Resumo de um cliente (ou de uma conta); null se o cliente não tem conta ativa. */
    async resumo(f: { cliente?: string; projeto?: string; conta?: string; de?: string; ate?: string }): Promise<ResumoMetricas | null> {
      let alvo: ContaAnuncio[]
      if (f.conta) {
        alvo = [await conta(f.conta)]
      } else {
        const cad = await d.cadastro()
        const p = f.projeto ? cad.projeto(f.projeto) : undefined
        const cli = cad.cliente(f.cliente ?? falha('Cliente obrigatório.'), p)
        alvo = (await contas()).filter((c) => c.cliente_id === cli.id)
        if (!alvo.length) return null
      }
      const ate = f.ate ?? somarDias(hoje(), -1)
      const de = f.de ?? somarDias(ate, -6)
      if (!dataValida(de) || !dataValida(ate) || de > ate) falha(`Período inválido: de ${de} até ${ate}.`)
      const deAnt = somarDias(de, -(diasEntre(de, ate) + 1))
      const linhas = await rest.get<LinhaLida>('metricas_campanha', {
        select: 'conta_anuncio_id,data,campanha_id,campanha_nome,status,investimento,impressoes,cliques,resultados,tipo_resultado,resultados_tipo',
        conta_anuncio_id: `in.(${alvo.map((c) => c.id).join(',')})`,
        data: `gte.${deAnt}`,
        order: 'data',
      })
      return resumir(alvo, linhas.filter((l) => l.data <= ate), de, ate)
    },

    async situacao(): Promise<SituacaoConta[]> {
      return (await contas()).map((c) => situacaoConta(c, hoje()))
    },

    async salvarConta(id: string, m: { resultado_principal?: string[]; rotulo_resultado?: string; ativo?: boolean }) {
      const corpo: Record<string, unknown> = {}
      if (m.resultado_principal) {
        const tipos = [...new Set(m.resultado_principal.map(tipoCurto).filter(Boolean))]
        if (!tipos.length) falha('Escolha pelo menos um tipo de resultado como principal.')
        corpo.resultado_principal = tipos
      }
      if (m.rotulo_resultado != null) {
        const r = m.rotulo_resultado.trim()
        if (!r || r.length > 40) falha('O nome do resultado precisa ter de 1 a 40 caracteres.')
        corpo.rotulo_resultado = r
      }
      if (m.ativo != null) corpo.ativo = m.ativo
      const [c] = await rest.patch<ContaAnuncio>('contas_anuncio', { id: `eq.${id}` }, corpo)
      return c ?? falha('Conta de anúncio não encontrada.')
    },

    /** Tipos de resultado já vistos nas linhas da conta (para escolher o principal). */
    async tiposVistos(contaId: string): Promise<{ tipo: string; rotulo: string }[]> {
      const ls = await rest.get<{ resultados_tipo: Record<string, number> | null }>('metricas_campanha', {
        select: 'resultados_tipo', conta_anuncio_id: `eq.${contaId}`, data: `gte.${somarDias(hoje(), -90)}`,
      })
      const tipos = new Set<string>()
      for (const l of ls) for (const t of Object.keys(l.resultados_tipo ?? {})) tipos.add(t)
      return [...tipos].sort((a, b) => normalizar(rotuloTipo(a)).localeCompare(normalizar(rotuloTipo(b)))).map((tipo) => ({ tipo, rotulo: rotuloTipo(tipo) }))
    },
  }
}

export type Metricas = ReturnType<typeof criarMetricas>
