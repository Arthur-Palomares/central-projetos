// Banco em memória que imita o pedaço do PostgREST usado pelo núcleo.
// Para testes e para o modo demonstração do app: entende filtros eq., neq., lt., lte.,
// gt., gte., in.(...), ilike.*x* e is.null, order=col[.asc|.desc][.nullsfirst|.nullslast],
// e as funções classificar_item_caixa (espelho da 0005) e gravar_metricas (0006).
import { randomUUID } from 'node:crypto'
import type { Rest } from './supabase-rest.ts'

type Linha = Record<string, unknown>

function casa(linha: Linha, coluna: string, expr: string): boolean {
  const v = linha[coluna]
  const i = expr.indexOf('.')
  const op = expr.slice(0, i)
  const alvo = expr.slice(i + 1)
  switch (op) {
    case 'eq': return String(v) === alvo
    case 'neq': return String(v) !== alvo
    case 'lt': return v != null && String(v) < alvo
    case 'lte': return v != null && String(v) <= alvo
    case 'gt': return v != null && String(v) > alvo
    case 'gte': return v != null && String(v) >= alvo
    case 'is': return alvo === 'null' ? v == null : v != null
    case 'in': return alvo.replace(/^\(|\)$/g, '').split(',').includes(String(v))
    case 'ilike': {
      const re = new RegExp(`^${alvo.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`, 'is')
      return v != null && re.test(String(v))
    }
    default: throw new Error(`filtro não suportado no teste: ${expr}`)
  }
}

const RESERVADOS = new Set(['select', 'order', 'limit', 'offset'])

function filtrar(linhas: Linha[], params: Record<string, string>): Linha[] {
  return linhas.filter((l) =>
    Object.entries(params).every(([k, v]) => RESERVADOS.has(k) || casa(l, k, v)),
  )
}

/** order=a.desc,b → ordena como o Postgres (nulos por último no asc, primeiro no desc). */
function ordenar(linhas: Linha[], order?: string): Linha[] {
  if (!order) return linhas
  const regras = order.split(',').map((p) => {
    const [col, ...mods] = p.split('.')
    const desc = mods.includes('desc')
    const nulosPrimeiro = mods.includes('nullsfirst') || (desc && !mods.includes('nullslast'))
    return { col, desc, nulosPrimeiro }
  })
  return [...linhas].sort((a, b) => {
    for (const r of regras) {
      const x = a[r.col]
      const y = b[r.col]
      if (x == null && y == null) continue
      if (x == null) return r.nulosPrimeiro ? -1 : 1
      if (y == null) return r.nulosPrimeiro ? 1 : -1
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
      if (c) return r.desc ? -c : c
    }
    return 0
  })
}

export function criarRestMemoria(inicial: Record<string, Linha[]> = {}) {
  const tabelas: Record<string, Linha[]> = {}
  for (const [k, v] of Object.entries(inicial)) tabelas[k] = v.map((l) => ({ ...l }))
  const t = (nome: string) => (tabelas[nome] ??= [])
  const chamadas: { metodo: string; tabela: string; params?: unknown; corpo?: unknown }[] = []

  const rest: Rest = {
    async get(tabela, params = {}) {
      chamadas.push({ metodo: 'GET', tabela, params })
      const linhas = ordenar(filtrar(t(tabela), params), params.order)
      const lim = params.limit ? Number(params.limit) : undefined
      return linhas.slice(Number(params.offset ?? 0), lim ? Number(params.offset ?? 0) + lim : undefined).map((l) => ({ ...l })) as never
    },
    async post(tabela, corpo) {
      chamadas.push({ metodo: 'POST', tabela, corpo })
      const linha = { id: randomUUID(), criado_em: new Date().toISOString(), ...(corpo as Linha) }
      t(tabela).push(linha)
      return { ...linha } as never
    },
    async patch(tabela, filtros, corpo) {
      chamadas.push({ metodo: 'PATCH', tabela, params: filtros, corpo })
      const alvo = filtrar(t(tabela), filtros)
      for (const l of alvo) Object.assign(l, corpo)
      return alvo.map((l) => ({ ...l })) as never
    },
    async delete(tabela, filtros) {
      chamadas.push({ metodo: 'DELETE', tabela, params: filtros })
      const alvo = new Set(filtrar(t(tabela), filtros))
      tabelas[tabela] = t(tabela).filter((l) => !alvo.has(l))
      return alvo.size
    },
    async rpc(fn, args) {
      chamadas.push({ metodo: 'RPC', tabela: fn, corpo: args })
      if (fn === 'gravar_metricas') return gravarMetricas(args as { p_conta: string; p_de: string; p_ate: string; p_linhas: Linha[] }) as never
      if (fn !== 'classificar_item_caixa') throw new Error(`rpc não suportada no teste: ${fn}`)
      return classificar(args as { p_item: string; p_destino: string; p_dados: Linha }) as never
    },
  }

  /** Espelho em JS de public.classificar_item_caixa (supabase/migrations/0005). */
  function classificar({ p_item, p_destino, p_dados }: { p_item: string; p_destino: string; p_dados: Linha }) {
    const item = t('caixa_entrada').find((l) => l.id === p_item)
    if (!item) throw new Error('Item da caixa de entrada não encontrado.')
    if (item.status !== 'nova') throw new Error(`Este item já foi classificado (${item.status}).`)
    const agora = new Date().toISOString()
    if (p_destino === 'tarefa') {
      const nova = {
        id: randomUUID(), criado_em: agora, status: 'a_fazer', ...p_dados,
        origem: item.origem, origem_ref: item.origem_ref ?? null, origem_url: item.origem_url ?? null, mensagem_origem: item.texto,
        origem_dados: item.origem_dados ?? null,
      }
      t('tarefas').push(nova)
      Object.assign(item, { status: 'aceita', tarefa_id: nova.id, decidido_em: agora })
      return { destino: 'tarefa', id: nova.id }
    }
    if (p_destino === 'retorno') {
      const novo = { id: randomUUID(), criado_em: agora, tipo: 'sem_resposta', status: 'aberto', ...p_dados }
      t('retornos').push(novo)
      Object.assign(item, { status: 'aceita', retorno_id: novo.id, decidido_em: agora })
      return { destino: 'retorno', id: novo.id }
    }
    if (p_destino === 'descartar') {
      Object.assign(item, { status: 'descartada', decidido_em: agora })
      return { destino: 'descartar', id: p_item }
    }
    throw new Error('Destino inválido: use tarefa, retorno ou descartar.')
  }
  /** Espelho em JS de public.gravar_metricas (supabase/migrations/0006). */
  function gravarMetricas({ p_conta, p_de, p_ate, p_linhas }: { p_conta: string; p_de: string; p_ate: string; p_linhas: Linha[] }) {
    const conta = t('contas_anuncio').find((c) => c.id === p_conta)
    if (!conta) throw new Error('Conta de anúncio não encontrada.')
    if (!conta.ativo) throw new Error(`A conta ${conta.nome ?? conta.conta_id} está desativada na Central.`)
    tabelas.metricas_campanha = t('metricas_campanha').filter(
      (l) => !(l.conta_anuncio_id === p_conta && String(l.data) >= p_de && String(l.data) <= p_ate),
    )
    let investimento = 0
    for (const l of p_linhas ?? []) {
      if (String(l.data) < p_de || String(l.data) > p_ate) throw new Error(`Linha fora do período (${p_de} a ${p_ate}): ${l.data}.`)
      t('metricas_campanha').push({
        id: randomUUID(), conta_anuncio_id: p_conta, projeto_id: conta.projeto_id, cliente_id: conta.cliente_id,
        resultados_tipo: {}, ...l,
      })
      investimento += Number(l.investimento ?? 0)
    }
    const ate = conta.coletado_ate && String(conta.coletado_ate) > p_ate ? conta.coletado_ate : p_ate
    Object.assign(conta, { coletado_ate: ate, coletado_em: new Date().toISOString() })
    t('sincronizacoes').push({
      id: randomUUID(), fonte: 'meta', inicio: new Date().toISOString(), fim: new Date().toISOString(),
      criadas: (p_linhas ?? []).length, atualizadas: 0, erro: null,
      detalhe: { conta: conta.conta_id, de: p_de, ate: p_ate, investimento },
    })
    return { linhas: (p_linhas ?? []).length, investimento, de: p_de, ate: p_ate }
  }
  return { rest, tabelas, chamadas }
}
