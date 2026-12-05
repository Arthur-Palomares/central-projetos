// Banco em memória que imita o pedaço do PostgREST usado pelo núcleo.
// Só para testes: entende filtros eq., neq., lt., lte., gt., gte., in.(...) e is.null.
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
    default: throw new Error(`filtro não suportado no teste: ${expr}`)
  }
}

const RESERVADOS = new Set(['select', 'order', 'limit', 'offset'])

function filtrar(linhas: Linha[], params: Record<string, string>): Linha[] {
  return linhas.filter((l) =>
    Object.entries(params).every(([k, v]) => RESERVADOS.has(k) || casa(l, k, v)),
  )
}

export function criarRestMemoria(inicial: Record<string, Linha[]> = {}) {
  const tabelas: Record<string, Linha[]> = {}
  for (const [k, v] of Object.entries(inicial)) tabelas[k] = v.map((l) => ({ ...l }))
  const t = (nome: string) => (tabelas[nome] ??= [])
  const chamadas: { metodo: string; tabela: string; params?: unknown; corpo?: unknown }[] = []

  const rest: Rest = {
    async get(tabela, params = {}) {
      chamadas.push({ metodo: 'GET', tabela, params })
      return filtrar(t(tabela), params).map((l) => ({ ...l })) as never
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
  }
  return { rest, tabelas, chamadas }
}
