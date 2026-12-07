import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { fmtDM, hojeSP, segundaDaSemana, somarDias } from '@nucleo/datas.ts'
import { itensDe, linkClaude, numerosRelatorio, textoRelatorio } from '@nucleo/textos.ts'
import type { Anexo, Relatorio } from '@nucleo/tipos.ts'
import { AnexosRelatorio } from '@/components/relatorios/anexos'
import { BarraRelatorio, ExcluirRelatorio } from '@/components/relatorios/barra'
import { EditorRelatorio } from '@/components/relatorios/editor'
import { NovoRelatorio } from '@/components/relatorios/novo'
import { dados, exigirSessao } from '@/lib/sessao'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Relatórios' }

const periodo = (semana: string) => `${fmtDM(semana)} a ${fmtDM(somarDias(semana, 6))}`

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const q = await searchParams
  const [s, d] = await Promise.all([exigirSessao(), dados()])
  const { cadastro: cad, relatorios } = await d.relatorios()
  const sel = q.r ? await d.relatorio({ id: q.r }).catch(() => null) : null
  const hoje = d.hoje()

  const nomeAlvo = (r: Pick<Relatorio, 'projeto_id' | 'cliente_id'>) =>
    (r.cliente_id ? cad.cli.get(r.cliente_id)?.nome : cad.proj.get(r.projeto_id)?.nome) ?? 'Relatório'
  const alvos = cad.projetos.flatMap((p) => {
    const cs = cad.clientes.filter((c) => c.projeto_id === p.id)
    return cs.length ? cs.map((c) => ({ valor: `${p.id}|${c.id}`, rotulo: `${p.nome} · ${c.nome}` })) : [{ valor: `${p.id}|`, rotulo: p.nome }]
  })
  const esta = segundaDaSemana(hoje)
  const semanas = [
    { valor: esta, rotulo: `Esta semana (${periodo(esta)})` },
    { valor: somarDias(esta, -7), rotulo: `Semana passada (${periodo(somarDias(esta, -7))})` },
  ]
  const porSemana = new Map<string, typeof relatorios>()
  for (const r of relatorios) porSemana.set(r.semana, [...(porSemana.get(r.semana) ?? []), r])

  return (
    <div className="px-4 md:px-8 py-5 max-w-6xl">
      <div className={cn(sel && 'hidden lg:block')}>
        <h1 className="text-2xl font-bold text-fg2">Relatórios</h1>
        <p className="text-mut text-sm">Uma página por cliente por semana: o que foi feito e o plano da próxima. Copie e mande no WhatsApp.</p>
      </div>

      <div className="grid lg:grid-cols-[300px_minmax(0,1fr)] gap-x-8 gap-y-4 mt-4">
        <aside className={cn('space-y-4', sel && 'hidden lg:block')}>
          <NovoRelatorio alvos={alvos} semanas={semanas} />
          <nav aria-label="Relatórios por semana">
            {relatorios.length === 0 && <p className="vazio">Nenhum relatório ainda.</p>}
            {[...porSemana].map(([semana, rs]) => (
              <div key={semana}>
                <h2 className="titulo-secao">Semana {periodo(semana)}</h2>
                <ul className="space-y-1">
                  {rs.map((r) => (
                    <li key={r.id}>
                      <Link href={`/relatorios?r=${r.id}`} aria-current={sel?.relatorio.id === r.id ? 'page' : undefined}
                        className="block rounded-lg px-3 py-2 min-h-11 hover:bg-hover aria-[current=page]:bg-hover aria-[current=page]:ring-1 aria-[current=page]:ring-line">
                        <span className="block text-[13.5px] text-fg2 truncate">{nomeAlvo(r)}</span>
                        <span className="block text-[12px] text-mut">
                          {r.status === 'enviado' ? <span className="text-ok">Enviado{r.enviado_em ? ` ${fmtDM(hojeSP(new Date(r.enviado_em)))}` : ''}</span> : 'Rascunho'}
                          {r.cliente_id && ` · ${cad.proj.get(r.projeto_id)?.nome}`}
                          {r.anexos > 0 && ` · ${r.anexos} anexo${r.anexos > 1 ? 's' : ''}`}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          {q.r && !sel && <p className="vazio">Relatório não encontrado. Ele pode ter sido excluído.</p>}
          {!q.r && <p className="vazio hidden lg:block">Escolha um relatório ou crie o desta semana.</p>}
          {sel && <Detalhe sel={sel} alvo={nomeAlvo(sel.relatorio)} projeto={cad.proj.get(sel.relatorio.projeto_id)?.nome ?? ''} demo={s.demo} />}
        </div>
      </div>
    </div>
  )
}

function Detalhe({ sel, alvo, projeto, demo }: { sel: { relatorio: Relatorio; anexos: Anexo[] }; alvo: string; projeto: string; demo: boolean }) {
  const r = sel.relatorio
  const n = numerosRelatorio(r)
  const texto = textoRelatorio(r, alvo)
  const feito = itensDe(r.feito)
  const prox = itensDe(r.proxima)
  const enviado = r.status === 'enviado'
  const v = r.variacao_pct

  return (
    <div className="space-y-5">
      <div>
        <Link href="/relatorios" className="btn btn-sm btn-ghost -ml-2 mb-1 lg:hidden"><ArrowLeft className="size-4" aria-hidden />Relatórios</Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold text-fg2">{alvo}</h1>
          <span className={cn('tag', enviado ? 'bg-ok-bg text-ok' : 'bg-hover text-mut')}>{enviado ? 'Enviado' : 'Rascunho'}</span>
        </div>
        <p className="text-[13px] text-mut">{r.cliente_id ? `${projeto} · ` : ''}Semana {periodo(r.semana)}</p>
      </div>

      <BarraRelatorio id={r.id} enviado={enviado} texto={texto}
        linkClaude={linkClaude(`Resume este relatório semanal de ${alvo} em até 5 linhas, pronto pra eu mandar no WhatsApp:\n\n${texto}`)} />

      <EditorRelatorio key={r.id} rel={r} />

      <section aria-labelledby="previa">
        <h2 id="previa" className="titulo-secao">Prévia</h2>
        <div className="cartao p-4 space-y-3">
          <div>
            <p className="text-[12px] text-mut">Relatório semanal · {periodo(r.semana)}</p>
            <p className="text-lg font-bold text-fg2">{alvo}</p>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[['Investimento', n.investimento], ['Resultados', n.resultados], ['Custo por resultado', n.custo]].map(([k, val]) => (
              <div key={k} className="rounded-lg bg-hover px-3 py-2">
                <dt className="text-[11.5px] text-mut">{k}</dt>
                <dd className="num text-[15px] text-fg2">{val}</dd>
              </div>
            ))}
          </dl>
          {v != null && (
            <p className={cn('text-[12.5px]', v < 0 ? 'text-ok' : v > 0 ? 'text-bad' : 'text-mut')}>
              Custo por resultado {v < 0 ? 'caiu' : v > 0 ? 'subiu' : 'ficou igual'} {v !== 0 && `${Math.abs(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`} vs. semana anterior.
            </p>
          )}
          <Itens titulo="O que fizemos" itens={feito} />
          <Itens titulo="Próxima semana" itens={prox} />
          {r.atencao?.trim() && (
            <div>
              <h3 className="text-[13px] font-bold text-acc">Ponto de atenção</h3>
              <p className="text-[13.5px] text-fg2 whitespace-pre-wrap">{r.atencao.trim()}</p>
            </div>
          )}
        </div>
      </section>

      <AnexosRelatorio relId={r.id} anexos={sel.anexos} demo={demo} />

      <div className="pt-2 border-t border-line"><ExcluirRelatorio id={r.id} /></div>
    </div>
  )
}

function Itens({ titulo, itens }: { titulo: string; itens: string[] }) {
  return (
    <div>
      <h3 className="text-[13px] font-bold text-fg2">{titulo}</h3>
      {itens.length ? (
        <ul className="list-disc pl-5 text-[13.5px] text-fg2 space-y-0.5">{itens.map((x, i) => <li key={i}>{x}</li>)}</ul>
      ) : <p className="text-[13px] text-mut">—</p>}
    </div>
  )
}
