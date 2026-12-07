import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { fmtDM } from '@nucleo/datas.ts'
import { singular, type ResumoMetricas } from '@nucleo/metricas.ts'
import { numeroBR } from '@nucleo/regras.ts'
import { cn } from '@/lib/utils'
import { reais, variacao } from './formato'

/** Versão compacta dos cartões, para a página do projeto: um cartão por cliente com conta. */
export function MetricasCompactas({ itens }: { itens: { clienteId: string; cliente: string; r: ResumoMetricas }[] }) {
  if (!itens.length) return null
  return (
    <section>
      <h2 className="titulo-secao">Anúncios · últimos 7 dias</h2>
      <ul className="grid sm:grid-cols-2 gap-2">
        {itens.map(({ clienteId, cliente, r }) => {
          const v = variacao(r.variacaoCpr, true)
          return (
            <li key={clienteId}>
              <Link href={r.contas[0] ? `/campanhas?conta=${r.contas[0].id}` : '/campanhas'} className="cartao block px-3.5 py-3 hover:bg-hover">
                <div className="flex items-center gap-2 text-[13px]">
                  <span className="font-semibold text-fg2 truncate">{cliente}</span>
                  <span className="text-mut text-[11.5px] num">{fmtDM(r.de)} a {fmtDM(r.ate)}</span>
                  <ChevronRight className="size-4 text-mut ml-auto" aria-hidden />
                </div>
                <dl className="grid grid-cols-3 gap-2 mt-2">
                  <div><dt className="text-[10.5px] uppercase tracking-wide text-mut font-semibold">Investido</dt><dd className="num text-[15px] text-fg2">{reais(r.atual.investimento)}</dd></div>
                  <div><dt className="text-[10.5px] uppercase tracking-wide text-mut font-semibold">{r.rotulo}</dt><dd className="num text-[15px] text-fg2">{numeroBR(r.atual.resultados)}</dd></div>
                  <div>
                    <dt className="text-[10.5px] uppercase tracking-wide text-mut font-semibold">Por {singular(r.rotulo)}</dt>
                    <dd className="num text-[15px] text-fg2">{r.atual.cpr == null ? '—' : reais(r.atual.cpr)}</dd>
                  </div>
                </dl>
                {v && <p className={cn('text-[11.5px] mt-1', v.tom === 'ok' ? 'text-ok' : v.tom === 'bad' ? 'text-bad' : 'text-mut')}>Custo por {singular(r.rotulo)} {v.texto}</p>}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
