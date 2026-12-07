import type { ResumoMetricas } from '@nucleo/metricas.ts'
import { rotuloStatus, singular } from '@nucleo/metricas.ts'
import { numeroBR } from '@nucleo/regras.ts'
import { cn } from '@/lib/utils'
import { qtd, reais } from './formato'

/** Tabela por campanha: também é a versão em tabela do gráfico. */
export function TabelaCampanhas({ r }: { r: ResumoMetricas }) {
  if (!r.campanhas.length) return <p className="text-[13px] text-mut">Nenhuma campanha gastou neste período.</p>
  const um = singular(r.rotulo)
  return (
    <>
    <ul className="sm:hidden cartao divide-y divide-line">
      {r.campanhas.map((c) => {
        const st = rotuloStatus(c.status)
        return (
          <li key={c.id} className="px-3 py-2.5 text-[13px]">
            <p className="text-fg2">
              {c.nome}
              {st && <span className={cn('tag ml-1.5 !py-0', c.status === 'ACTIVE' ? 'bg-ok-bg text-ok' : 'bg-hover text-mut')}>{st}</span>}
            </p>
            <p className="text-mut mt-0.5">
              <span className="num text-fg">{reais(c.investimento)}</span>
              {' · '}
              {c.principal ? <span className="num text-fg">{qtd(c.resultados, r.rotulo)}</span>
                : c.rotuloProprio ? <span><span className="num">{numeroBR(c.resultadoProprio)}</span> {c.rotuloProprio} (não conta como {um})</span>
                  : 'sem resultado'}
              {c.cpr != null && <>{' · '}<span className="num text-fg">{reais(c.cpr)}</span> por {um}</>}
              {c.cpr != null && c.cprAnterior != null && (
                <span className={cn('num', c.cpr <= c.cprAnterior ? 'text-ok' : 'text-bad')}> (antes {reais(c.cprAnterior)})</span>
              )}
            </p>
          </li>
        )
      })}
    </ul>
    <div className="hidden sm:block cartao overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wide text-mut border-b border-line">
            <th className="font-semibold px-3 py-2">Campanha</th>
            <th className="font-semibold px-3 py-2 text-right">Investimento</th>
            <th className="font-semibold px-3 py-2 text-right">Resultado</th>
            <th className="font-semibold px-3 py-2 text-right whitespace-nowrap">Custo por {um}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {r.campanhas.map((c) => {
            const st = rotuloStatus(c.status)
            return (
              <tr key={c.id} className="align-top">
                <td className="px-3 py-2 min-w-[220px]">
                  <span className="text-fg2">{c.nome}</span>
                  {st && <span className={cn('tag ml-1.5 !py-0', c.status === 'ACTIVE' ? 'bg-ok-bg text-ok' : 'bg-hover text-mut')}>{st}</span>}
                </td>
                <td className="px-3 py-2 text-right num whitespace-nowrap">{reais(c.investimento)}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  {c.principal ? (
                    <span className="num">{qtd(c.resultados, r.rotulo)}</span>
                  ) : c.rotuloProprio ? (
                    <span className="text-mut"><span className="num">{numeroBR(c.resultadoProprio)}</span> {c.rotuloProprio}
                      <span className="block text-[11px]">não conta como {um}</span></span>
                  ) : <span className="text-mut">sem resultado</span>}
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  {c.cpr != null ? <span className="num">{reais(c.cpr)}</span> : <span className="text-mut">—</span>}
                  {c.cpr != null && c.cprAnterior != null && (
                    <span className={cn('block text-[11px] num', c.cpr <= c.cprAnterior ? 'text-ok' : 'text-bad')}>antes {reais(c.cprAnterior)}</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
    </>
  )
}
