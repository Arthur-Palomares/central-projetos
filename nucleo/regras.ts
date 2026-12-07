// Validações e formatos compartilhados. Mensagens de erro em pt-BR, prontas para mostrar
// ao Arthur no app ou para o Claude repassar.

import { dataValida } from './datas.ts'
import { normalizar } from './nomes.ts'
import { ORIGENS, type Origem, type Status } from './tipos.ts'

export function falha(msg: string): never {
  throw new Error(msg)
}

export function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`
}

const APELIDOS_STATUS: Record<string, Status> = {
  a_fazer: 'a_fazer', 'a fazer': 'a_fazer', afazer: 'a_fazer', aberta: 'a_fazer',
  em_andamento: 'em_andamento', 'em andamento': 'em_andamento', fazendo: 'em_andamento', andamento: 'em_andamento',
  aguardando: 'aguardando', esperando: 'aguardando',
  concluida: 'concluida', concluido: 'concluida', feito: 'concluida', feita: 'concluida', pronta: 'concluida',
}

export function lerStatus(s: string): Status {
  const st = APELIDOS_STATUS[normalizar(s).replace(/-/g, '_')]
  return st ?? falha(`Status "${s}" inválido. Use: a_fazer, em_andamento (fazendo), aguardando ou concluida (feito).`)
}

export function lerPrazo(p: string): string {
  return dataValida(p.trim()) ? p.trim() : falha(`Prazo "${p}" inválido. Use AAAA-MM-DD (ex.: 2026-12-05).`)
}

export function lerTitulo(t: string | undefined | null, campo = 'Título', max = 200): string {
  const x = (t ?? '').trim()
  if (!x) falha(`${campo} obrigatório.`)
  if (x.length > max) falha(`${campo} tem ${x.length} caracteres; o máximo é ${max}.`)
  return x
}

export function lerOrigem(o: string | undefined, padrao: Origem = 'manual'): Origem {
  if (!o) return padrao
  const x = normalizar(o) as Origem
  return (ORIGENS as readonly string[]).includes(x) ? x : falha(`Origem "${o}" inválida. Use: ${ORIGENS.join(', ')}.`)
}

export function lerUrlHttps(u: string | undefined | null, campo = 'Link'): string {
  const x = (u ?? '').trim()
  if (!/^https:\/\/[^\s]+$/i.test(x)) falha(`${campo} precisa começar com https://`)
  return x
}

/** "R$ 1.250,50", "1250.5", "1.250" → 1250.5. Vazio → null. */
export function lerNumero(v: string | number | null | undefined, campo = 'Valor'): number | null {
  if (v == null) return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : falha(`${campo} inválido.`)
  let s = v.replace(/R\$|\s|%/gi, '').trim()
  if (!s) return null
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : falha(`${campo} "${v}" inválido. Use só números (ex.: 1250,50).`)
}

export function brl(n: number): string {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ')
}

export function numeroBR(n: number, casas = 0): string {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}
