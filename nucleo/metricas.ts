// Métricas de anúncios (etapas 3 e 3.1): gravar o que a rotina do Claude lê no Meta e
// resumir para o app, o Conector e o relatório. Regras num lugar só, com testes.
//
// Os números são guardados por anúncio e por dia (metricas_anuncio); conjunto, campanha e
// conta são somas. Cada anúncio mede um tipo de resultado (leads, visitas ao perfil,
// vídeo...). Somar tudo daria um número sem sentido; por isso cada conta tem um "resultado
// principal" (lista de tipos) e o custo por resultado usa só ele. Todos os tipos ficam em
// resultados_tipo e o principal é calculado na leitura: mudar o resultado principal em
// Ajustes vale também para o passado, sem regravar nada.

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
  conjunto_id: string
  conjunto_nome: string | null
  anuncio_id: string
  anuncio_nome: string | null
  status: string | null
  investimento: number
  impressoes: number | null
  cliques: number | null
  tipo_resultado: string | null
  resultados_tipo: Record<string, number>
}

/** Entrada da rotina: uma linha por anúncio e dia; resultados como { indicador do Meta: valor }. */
export type EntradaMetrica = {
  data?: string
  campanha_id?: string
  campanha_nome?: string | null
  conjunto_id?: string
  conjunto_nome?: string | null
  anuncio_id?: string
  anuncio_nome?: string | null
  status?: string | null
  investimento?: number | string | null
  impressoes?: number | string | null
  cliques?: number | string | null
  resultados?: Record<string, number | string | null> | null
  tipo_resultado?: string | null
}

export type Criativo = {
  id: string
  conta_anuncio_id: string
  anuncio_id: string
  criativo_id: string | null
  tipo: string | null
  titulo: string | null
  texto: string | null
  miniatura_url: string | null
  miniatura_path: string | null
  link_facebook: string | null
  link_instagram: string | null
  atualizado_em?: string
}

/** Entrada da rotina para os criativos: um item por anúncio. */
export type EntradaCriativo = {
  anuncio_id?: string
  criativo_id?: string | null
  tipo?: string | null
  titulo?: string | null
  texto?: string | null
  miniatura_url?: string | null
  link_facebook?: string | null
  link_instagram?: string | null
}

const CONTA_SELECT = 'id,projeto_id,cliente_id,plataforma,conta_id,nome,ativo,resultado_principal,rotulo_resultado,coletado_ate,coletado_em'
const LINHA_SELECT =
  'conta_anuncio_id,data,campanha_id,campanha_nome,conjunto_id,conjunto_nome,anuncio_id,anuncio_nome,status,investimento,impressoes,cliques,tipo_resultado,resultados_tipo'
const CRIATIVO_SELECT = 'id,conta_anuncio_id,anuncio_id,criativo_id,tipo,titulo,texto,miniatura_url,miniatura_path,link_facebook,link_instagram,atualizado_em'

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

const texto = (v: unknown) => (v == null ? '' : String(v).trim())

/** Valida e normaliza as linhas (anúncio + dia) de um período de uma conta. */
export function prepararLinhas(entrada: EntradaMetrica[], de: string, ate: string): LinhaMetrica[] {
  if (!Array.isArray(entrada)) falha('As linhas precisam vir numa lista.')
  const vistas = new Set<string>()
  return entrada.map((e, i) => {
    const onde = `Linha ${i + 1}`
    const data = texto(e.data)
    if (!dataValida(data)) falha(`${onde}: data "${e.data ?? ''}" inválida. Use AAAA-MM-DD.`)
    if (data < de || data > ate) falha(`${onde}: ${data} está fora do período (${de} a ${ate}).`)
    const campanha = texto(e.campanha_id)
    const conjunto = texto(e.conjunto_id)
    const anuncio = texto(e.anuncio_id)
    if (!campanha || !conjunto || !anuncio) falha(`${onde}: faltam campanha_id, conjunto_id ou anuncio_id.`)
    const chave = `${data}|${anuncio}`
    if (vistas.has(chave)) falha(`${onde}: anúncio ${anuncio} repetido no dia ${data}.`)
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
      campanha_nome: texto(e.campanha_nome) || null,
      conjunto_id: conjunto,
      conjunto_nome: texto(e.conjunto_nome) || null,
      anuncio_id: anuncio,
      anuncio_nome: texto(e.anuncio_nome) || null,
      status: texto(e.status) || null,
      investimento,
      impressoes: inteiro(e.impressoes, `${onde}: impressões`),
      cliques: inteiro(e.cliques, `${onde}: cliques`),
      tipo_resultado: e.tipo_resultado ? tipoCurto(e.tipo_resultado) : primeiro,
      resultados_tipo: tipos,
    }
  })
}

/** Link do Meta → https. Aceita "/reel/123/", o id do post ("pagina_post") ou uma URL. */
export function linkMeta(v: string | null | undefined, dominio: 'facebook' | 'instagram'): string | null {
  const s = texto(v)
  if (!s) return null
  if (/^https:\/\//.test(s)) return s
  if (/^http:\/\//.test(s)) return s.replace(/^http:/, 'https:')
  const base = dominio === 'facebook' ? 'https://www.facebook.com' : 'https://www.instagram.com'
  if (s.startsWith('/')) return base + s
  if (dominio === 'facebook' && /^\d+_\d+$/.test(s)) return `${base}/${s}`
  falha(`Link do ${dominio === 'facebook' ? 'Facebook' : 'Instagram'} inválido: "${s}".`)
}

export function prepararCriativos(entrada: EntradaCriativo[]): EntradaCriativo[] {
  if (!Array.isArray(entrada)) falha('Os criativos precisam vir numa lista.')
  const vistos = new Set<string>()
  return entrada.map((e, i) => {
    const anuncio = texto(e.anuncio_id)
    if (!anuncio) falha(`Criativo ${i + 1}: falta anuncio_id.`)
    if (vistos.has(anuncio)) falha(`Criativo ${i + 1}: anúncio ${anuncio} repetido.`)
    vistos.add(anuncio)
    const mini = texto(e.miniatura_url)
    if (mini && !/^https:\/\//.test(mini)) falha(`Criativo ${i + 1}: a miniatura precisa ser um link https.`)
    return {
      anuncio_id: anuncio,
      criativo_id: texto(e.criativo_id) || null,
      tipo: texto(e.tipo).toUpperCase() || null,
      titulo: texto(e.titulo) || null,
      texto: texto(e.texto) || null,
      miniatura_url: mini || null,
      link_facebook: linkMeta(e.link_facebook, 'facebook'),
      link_instagram: linkMeta(e.link_instagram, 'instagram'),
    }
  })
}

export type LinhaLida = {
  data: string
  campanha_id: string
  campanha_nome?: string | null
  conjunto_id?: string | null
  conjunto_nome?: string | null
  anuncio_id?: string | null
  anuncio_nome?: string | null
  status?: string | null
  investimento: number | string
  impressoes?: number | string | null
  cliques?: number | string | null
  tipo_resultado?: string | null
  resultados_tipo?: Record<string, number> | null
  conta_anuncio_id?: string
}

export type Totais = { investimento: number; resultados: number; cpr: number | null; impressoes: number; cliques: number }
export type Nivel = 'campanha' | 'conjunto' | 'anuncio'
export type NoMetrica = {
  nivel: Nivel
  id: string
  nome: string
  status: string | null
  investimento: number
  resultados: number
  cpr: number | null
  impressoes: number
  cliques: number
  investimentoAnterior: number
  resultadosAnterior: number
  cprAnterior: number | null
  principal: boolean
  tipoProprio: string | null
  rotuloProprio: string | null
  resultadoProprio: number
  filhos: NoMetrica[]
}
/** Campanha no topo da árvore (filhos: conjuntos; netos: anúncios). */
export type CampanhaResumo = NoMetrica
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

type Acum = {
  id: string; nome: string; status: string | null; ultimo: string; tipo: string | null
  inv: number; res: number; imp: number; cli: number; invAnt: number; resAnt: number; tipos: Record<string, number>
  pai: string; avo: string; nomePai: string; nomeAvo: string
}

const ATIVO = 'ACTIVE'

/** Resume o período [de, ate] contra o período anterior do mesmo tamanho, em árvore. */
export function resumir(contas: ContaAnuncio[], linhas: LinhaLida[], de: string, ate: string): ResumoMetricas {
  const dias = diasEntre(de, ate) + 1
  const deAnt = somarDias(de, -dias)
  const ateAnt = somarDias(de, -1)
  const porId = new Map(contas.map((c) => [c.id, c]))
  const principalDaLinha = (l: LinhaLida) => {
    const c = (l.conta_anuncio_id && porId.get(l.conta_anuncio_id)) || contas[0]
    return c ? principalDe(l.resultados_tipo ?? {}, c.resultado_principal) : 0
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

  const porDiaMapa = new Map<string, { investimento: number; resultados: number }>()
  for (const l of linhas) {
    if (l.data < de || l.data > ate) continue
    const x = porDiaMapa.get(l.data) ?? { investimento: 0, resultados: 0 }
    x.investimento += num(l.investimento)
    x.resultados += principalDaLinha(l)
    porDiaMapa.set(l.data, x)
  }
  const porDia = Array.from({ length: dias }, (_, i) => {
    const data = somarDias(de, i)
    return { data, ...(porDiaMapa.get(data) ?? { investimento: 0, resultados: 0 }) }
  })

  // 1) anúncios
  const ads = new Map<string, Acum>()
  for (const l of [...linhas].sort((a, b) => a.data.localeCompare(b.data))) {
    const noAtual = l.data >= de && l.data <= ate
    const noAnt = l.data >= deAnt && l.data <= ateAnt
    if (!noAtual && !noAnt) continue
    const conj = l.conjunto_id || l.campanha_id
    const id = l.anuncio_id || conj
    let a = ads.get(id)
    if (!a) {
      a = { id, nome: id, status: null, ultimo: '', tipo: null, inv: 0, res: 0, imp: 0, cli: 0, invAnt: 0, resAnt: 0, tipos: {},
        pai: conj, avo: l.campanha_id, nomePai: conj, nomeAvo: l.campanha_id }
      ads.set(id, a)
    }
    if (l.anuncio_nome) a.nome = l.anuncio_nome
    if (l.conjunto_nome) a.nomePai = l.conjunto_nome
    if (l.campanha_nome) a.nomeAvo = l.campanha_nome
    if (l.data >= a.ultimo) { a.ultimo = l.data; a.status = l.status ?? a.status }
    if (noAtual) {
      a.inv += num(l.investimento)
      a.res += principalDaLinha(l)
      a.imp += num(l.impressoes)
      a.cli += num(l.cliques)
      for (const [t, v] of Object.entries(l.resultados_tipo ?? {})) a.tipos[t] = (a.tipos[t] ?? 0) + v
      if (l.tipo_resultado) a.tipo = l.tipo_resultado
    } else {
      a.invAnt += num(l.investimento)
      a.resAnt += principalDaLinha(l)
    }
  }

  const vale = (a: Acum) => a.inv > 0 || a.res > 0 || Object.keys(a.tipos).length > 0
  const virarNo = (nivel: Nivel, a: Acum, filhos: NoMetrica[]): NoMetrica => ({
    nivel, id: a.id, nome: a.nome, status: a.status,
    investimento: a.inv, resultados: a.res, cpr: a.res > 0 ? a.inv / a.res : null,
    impressoes: a.imp, cliques: a.cli,
    investimentoAnterior: a.invAnt, resultadosAnterior: a.resAnt, cprAnterior: a.resAnt > 0 ? a.invAnt / a.resAnt : null,
    principal: a.res > 0 || (a.tipo != null && ehPrincipal(a.tipo)),
    tipoProprio: a.tipo,
    rotuloProprio: a.tipo ? rotuloTipo(a.tipo) : null,
    resultadoProprio: a.tipo ? a.tipos[a.tipo] ?? 0 : 0,
    filhos: filhos.sort((x, y) => y.investimento - x.investimento || x.nome.localeCompare(y.nome)),
  })
  /** Soma filhos num pai: o tipo é o do filho que mais gastou; ativo se algum filho está ativo. */
  const somar = (id: string, nome: string, fs: Acum[]): Acum => {
    const maior = [...fs].sort((x, y) => y.inv - x.inv)[0]
    const tipos: Record<string, number> = {}
    for (const f of fs) for (const [t, v] of Object.entries(f.tipos)) tipos[t] = (tipos[t] ?? 0) + v
    const s = (k: 'inv' | 'res' | 'imp' | 'cli' | 'invAnt' | 'resAnt') => fs.reduce((t, f) => t + f[k], 0)
    const status = fs.some((f) => f.status === ATIVO) ? ATIVO : fs.find((f) => f.status)?.status ? 'PAUSED' : null
    return { id, nome, status, ultimo: '', tipo: maior?.tipo ?? null, inv: s('inv'), res: s('res'), imp: s('imp'), cli: s('cli'),
      invAnt: s('invAnt'), resAnt: s('resAnt'), tipos, pai: '', avo: '', nomePai: '', nomeAvo: '' }
  }

  // 2) conjuntos e 3) campanhas
  const anunciosVale = [...ads.values()].filter(vale)
  const grupos = <K extends 'pai' | 'avo'>(xs: Acum[], k: K) => {
    const m = new Map<string, Acum[]>()
    for (const x of xs) m.set(x[k], [...(m.get(x[k]) ?? []), x])
    return m
  }
  const campanhas: CampanhaResumo[] = []
  for (const [campId, adsCamp] of grupos(anunciosVale, 'avo')) {
    const conjuntos: NoMetrica[] = []
    const acConj: Acum[] = []
    for (const [conjId, adsConj] of grupos(adsCamp, 'pai')) {
      const ac = somar(conjId, adsConj[adsConj.length - 1].nomePai, adsConj)
      acConj.push(ac)
      conjuntos.push(virarNo('conjunto', ac, adsConj.map((a) => virarNo('anuncio', a, []))))
    }
    campanhas.push(virarNo('campanha', somar(campId, adsCamp[adsCamp.length - 1].nomeAvo, acConj), conjuntos))
  }
  campanhas.sort((a, b) => b.investimento - a.investimento || a.nome.localeCompare(b.nome))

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

/** Lê todas as linhas, de 1000 em 1000 (o Supabase devolve no máximo 1000 por vez). */
async function lerTudo<T>(rest: Rest, tabela: string, params: Record<string, string>): Promise<T[]> {
  const todas: T[] = []
  for (let offset = 0; ; offset += 1000) {
    const pag = await rest.get<T>(tabela, { ...params, limit: '1000', offset: String(offset) })
    todas.push(...pag)
    if (pag.length < 1000) return todas
  }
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

  function validarPeriodo(de: string, ate: string, maxDias: number) {
    for (const [k, v] of [['de', de], ['ate', ate]] as const) {
      if (!dataValida(v)) falha(`Data "${v ?? ''}" inválida em "${k}". Use AAAA-MM-DD.`)
    }
    if (de > ate) falha(`Período inválido: de ${de} até ${ate}.`)
    if (ate > hoje()) falha(`O período não pode passar de hoje (${hoje()}).`)
    if (diasEntre(de, ate) > maxDias - 1) falha(`Período longo demais (máximo ${maxDias} dias por vez).`)
  }

  return {
    contas,
    conta,
    hoje,

    async gravar(i: { conta: string; de: string; ate: string; linhas: EntradaMetrica[] }) {
      const c = await conta(i.conta)
      validarPeriodo(i.de, i.ate, 93)
      if (!c.ativo) falha(`A conta ${nomeConta(c)} está desativada na Central.`)
      const linhas = prepararLinhas(i.linhas ?? [], i.de, i.ate)
      const r = await rest.rpc<{ linhas: number; investimento: number }>('gravar_metricas', {
        p_conta: c.id, p_de: i.de, p_ate: i.ate, p_linhas: linhas,
      })
      return {
        conta: c,
        linhas: Number(r.linhas),
        investimento: Number(r.investimento),
        campanhas: new Set(linhas.map((l) => l.campanha_id)).size,
        anuncios: new Set(linhas.map((l) => l.anuncio_id)).size,
        resultados: linhas.reduce((s, l) => s + principalDe(l.resultados_tipo, c.resultado_principal), 0),
      }
    },

    async gravarCriativos(i: { conta: string; itens: EntradaCriativo[] }) {
      const c = await conta(i.conta)
      const itens = prepararCriativos(i.itens ?? [])
      const r = await rest.rpc<{ criativos: number }>('gravar_criativos', { p_conta: c.id, p_itens: itens })
      return { conta: c, criativos: Number(r.criativos) }
    },

    /** Criativos de uma conta (opcionalmente só alguns anúncios). */
    async criativos(contaId: string, anuncios?: string[]): Promise<Criativo[]> {
      const params: Record<string, string> = { select: CRIATIVO_SELECT, conta_anuncio_id: `eq.${contaId}` }
      if (anuncios) {
        if (!anuncios.length) return []
        params.anuncio_id = `in.(${anuncios.map((a) => `"${a}"`).join(',')})`
      }
      return lerTudo<Criativo>(rest, 'criativos', params)
    },

    /** Criativos com link de miniatura do Meta e ainda sem cópia guardada. */
    async semCopia(): Promise<Criativo[]> {
      return rest.get<Criativo>('criativos', { select: CRIATIVO_SELECT, miniatura_path: 'is.null', miniatura_url: 'not.is.null', limit: '200' })
    },

    async marcarCopia(id: string, caminho: string) {
      await rest.patch('criativos', { id: `eq.${id}` }, { miniatura_path: caminho })
    },

    /**
     * Resumo de uma conta (ou de todas as contas ativas de um cliente) num período.
     * Sem período: os últimos 7 dias até ontem. null se o cliente não tem conta ativa.
     */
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
      if (diasEntre(de, ate) > 400) falha('Período longo demais (máximo 400 dias).')
      const deAnt = somarDias(de, -(diasEntre(de, ate) + 1))
      const linhas = await lerTudo<LinhaLida>(rest, 'metricas_anuncio', {
        select: LINHA_SELECT,
        conta_anuncio_id: `in.(${alvo.map((c) => c.id).join(',')})`,
        and: `(data.gte.${deAnt},data.lte.${ate})`,
        order: 'data,anuncio_id',
      })
      return resumir(alvo, linhas, de, ate)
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
      const ls = await lerTudo<{ resultados_tipo: Record<string, number> | null }>(rest, 'metricas_anuncio', {
        select: 'resultados_tipo', conta_anuncio_id: `eq.${contaId}`, data: `gte.${somarDias(hoje(), -90)}`,
      })
      const tipos = new Set<string>()
      for (const l of ls) for (const t of Object.keys(l.resultados_tipo ?? {})) tipos.add(t)
      return [...tipos].sort((a, b) => normalizar(rotuloTipo(a)).localeCompare(normalizar(rotuloTipo(b)))).map((tipo) => ({ tipo, rotulo: rotuloTipo(tipo) }))
    },
  }
}

export type Metricas = ReturnType<typeof criarMetricas>
