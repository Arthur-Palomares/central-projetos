import type { ResumoMetricas } from '@nucleo/metricas.ts'
import { singular } from '@nucleo/metricas.ts'
import { brl, numeroBR } from '@nucleo/regras.ts'

export const reais = (n: number) => brl(n)

/** "R$ 1,2 mil" para eixos e cartões compactos. */
export function reaisCurto(n: number): string {
  if (n >= 1000) return `R$ ${numeroBR(n / 1000, n >= 10000 ? 0 : 1)} mil`
  return `R$ ${numeroBR(n, 0)}`
}

export function qtd(n: number, rotulo: string): string {
  return `${numeroBR(n)} ${n === 1 ? singular(rotulo) : rotulo}`
}

/** "−12% vs. 23/11 a 29/11" e o tom: para custo, cair é bom; para investimento, neutro. */
export function variacao(v: number | null, menorEhMelhor: boolean): { texto: string; tom?: 'ok' | 'bad' } | null {
  if (v == null) return null
  if (Math.abs(v) < 0.5) return { texto: 'igual ao período anterior' }
  const seta = v < 0 ? '↓' : '↑'
  const tom = menorEhMelhor ? (v < 0 ? 'ok' : 'bad') : undefined
  return { texto: `${seta} ${numeroBR(Math.abs(v))}% vs. período anterior`, tom }
}

export function variacaoResultados(r: ResumoMetricas) {
  const a = r.atual.resultados
  const b = r.anterior.resultados
  if (!b) return null
  return variacao(((a - b) / b) * 100, false)
}
