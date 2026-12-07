import { fmtDM } from '@nucleo/datas.ts'
import { qtd, reais, reaisCurto } from './formato'

type Dia = { data: string; investimento: number; resultados: number }

/**
 * Investimento por dia: uma série, uma cor, barras finas com ponta arredondada.
 * Dica por barra (passar o mouse ou focar com o teclado). A tabela de campanhas
 * abaixo e o rótulo acessível servem de versão em texto.
 */
export function GraficoDia({ dias: porDia, rotulo }: { dias: Dia[]; rotulo: string }) {
  // Mais de 92 dias: uma barra por semana (a partir do primeiro dia do período).
  const semanal = porDia.length > 92
  const dias: (Dia & { fim: string })[] = []
  if (semanal) {
    for (let i = 0; i < porDia.length; i += 7) {
      const bloco = porDia.slice(i, i + 7)
      dias.push({ data: bloco[0].data, fim: bloco[bloco.length - 1].data,
        investimento: bloco.reduce((s, d) => s + d.investimento, 0), resultados: bloco.reduce((s, d) => s + d.resultados, 0) })
    }
  } else for (const d of porDia) dias.push({ ...d, fim: d.data })
  const quando = (d: Dia & { fim: string }) => (semanal ? `${fmtDM(d.data)} a ${fmtDM(d.fim)}` : fmtDM(d.data))
  const max = Math.max(1, ...dias.map((d) => d.investimento))
  const passo = dias.length <= 14 ? 1 : dias.length <= 31 ? 5 : dias.length <= 62 ? 10 : 15
  const total = dias.reduce((s, d) => s + d.investimento, 0)
  return (
    <figure className="cartao p-3.5">
      <figcaption className="flex items-baseline gap-2 mb-3">
        <span className="text-[13px] font-bold text-fg2">Investimento por {semanal ? 'semana' : 'dia'}</span>
        <span className="text-[11.5px] text-mut ml-auto num">máx. {reaisCurto(max)}</span>
      </figcaption>
      <div className="relative h-36">
        <div className="absolute inset-x-0 top-0 border-t border-dashed border-line" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 border-t border-line" aria-hidden />
        <ul className="relative flex items-end h-full gap-[2px]" aria-label={`Investimento por ${semanal ? 'semana' : 'dia'}, total ${reais(total)}`}>
          {dias.map((d) => {
            const h = d.investimento ? Math.max(3, (d.investimento / max) * 100) : 0
            const dica = `${quando(d)}: ${reais(d.investimento)} · ${qtd(d.resultados, rotulo)}`
            return (
              <li key={d.data} tabIndex={0} aria-label={dica}
                className="group relative flex-1 h-full flex items-end outline-none focus-visible:bg-hover rounded-sm">
                <span className="block w-full max-w-7 mx-auto rounded-t-[4px] bg-pri group-hover:opacity-80" style={{ height: `${h}%` }} />
                <span role="tooltip"
                  className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 z-10 hidden group-hover:block group-focus-visible:block whitespace-nowrap rounded-md border border-line bg-card px-2 py-1 text-[11.5px] text-fg shadow-lg">
                  <b className="text-fg2">{quando(d)}</b> · <span className="num">{reais(d.investimento)}</span> · {qtd(d.resultados, rotulo)}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="flex gap-[2px] mt-1" aria-hidden>
        {dias.map((d, i) => (
          <span key={d.data} className="flex-1 text-center num text-[10px] text-mut">
            {i % passo === 0 || i === dias.length - 1 ? (semanal || dias.length > 31 ? fmtDM(d.data) : d.data.slice(8, 10)) : ''}
          </span>
        ))}
      </div>
    </figure>
  )
}
