import type { ResumoMetricas } from '@nucleo/metricas.ts'
import { singular } from '@nucleo/metricas.ts'
import { Kpi } from '@/components/ui/kpi'
import { numeroBR } from '@nucleo/regras.ts'
import { reais, variacao, variacaoResultados } from './formato'

/** Os 4 cartões de Campanhas: investimento, resultado principal, custo por resultado, cliques. */
export function CartoesMetricas({ r, className, comparar = true }: { r: ResumoMetricas; className?: string; comparar?: boolean }) {
  if (!comparar) {
    return (
      <div className={className ?? 'grid grid-cols-2 lg:grid-cols-4 gap-2'}>
        <Kpi rotulo="Investimento" valor={reais(r.atual.investimento)} />
        <Kpi rotulo={r.rotulo} valor={numeroBR(r.atual.resultados)} />
        <Kpi rotulo={`Custo por ${singular(r.rotulo)}`} valor={r.atual.cpr == null ? '—' : reais(r.atual.cpr)} />
        <Kpi rotulo="Cliques" valor={r.atual.cliques.toLocaleString('pt-BR')}
          detalhe={r.atual.impressoes ? `${r.atual.impressoes.toLocaleString('pt-BR')} impressões` : undefined} />
      </div>
    )
  }
  const vInv = variacao(r.variacaoInvestimento, false)
  const vRes = variacaoResultados(r)
  const vCpr = variacao(r.variacaoCpr, true)
  const rot = r.rotulo
  const semBase = !r.anterior.investimento && !r.anterior.resultados
  const base = (t: string) => (semBase ? 'sem números no período anterior' : t)
  return (
    <div className={className ?? 'grid grid-cols-2 lg:grid-cols-4 gap-2'}>
      <Kpi rotulo="Investimento" valor={reais(r.atual.investimento)} detalhe={vInv?.texto ?? base(`antes ${reais(r.anterior.investimento)}`)} />
      <Kpi rotulo={rot} valor={numeroBR(r.atual.resultados)} detalhe={vRes?.texto ?? base(`antes ${numeroBR(r.anterior.resultados)}`)} />
      <Kpi rotulo={`Custo por ${singular(rot)}`} valor={r.atual.cpr == null ? '—' : reais(r.atual.cpr)}
        detalhe={vCpr?.texto ?? (r.anterior.cpr != null ? `antes ${reais(r.anterior.cpr)}` : base('sem custo no período anterior'))} detalheTom={vCpr?.tom} />
      <Kpi rotulo="Cliques" valor={r.atual.cliques.toLocaleString('pt-BR')}
        detalhe={r.atual.impressoes ? `${r.atual.impressoes.toLocaleString('pt-BR')} impressões` : undefined} />
    </div>
  )
}
