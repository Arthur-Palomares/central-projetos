import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Sparkles } from 'lucide-react'
import { rotuloPrazo } from '@nucleo/datas.ts'
import { linkClaude, perguntaProjeto } from '@nucleo/textos.ts'
import type { Tarefa } from '@nucleo/tipos.ts'
import { PainelConectado } from '@/components/tarefas/painel-conectado'
import { SecaoTarefas } from '@/components/tarefas/lista'
import { LinhaTarefa } from '@/components/tarefas/linha-tarefa'
import { NovaTarefa } from '@/components/tarefas/nova-tarefa'
import { Kpi } from '@/components/ui/kpi'
import { MetricasCompactas } from '@/components/campanhas/compacto'
import { leve } from '@/lib/cadastro'
import { dados, metricas } from '@/lib/sessao'
import { comParams } from '@/lib/url'

type Params = { slug: string }
type Busca = { c?: string; t?: string }

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params
  return { title: slug }
}

export default async function PaginaProjeto({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Busca> }) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const d = await dados()
  const v = await d.projeto(slug).catch(() => null)
  if (!v || v.projeto.slug !== slug) notFound()
  const { cadastro: cad, projeto: p, clientes, carga, abertas, concluidas, retornos } = v
  const hoje = d.hoje()
  const caminho = `/p/${p.slug}`
  const href = (id: string) => comParams(caminho, q, { t: id })
  const filtroCliente = q.c === 'geral' ? 'geral' : clientes.find((c) => c.id === q.c)?.id
  const filtrar = (ts: Tarefa[]) =>
    !filtroCliente ? ts : ts.filter((t) => (filtroCliente === 'geral' ? !t.cliente_id : t.cliente_id === filtroCliente))
  const lista = filtrar(abertas)
  const grupos = [
    ...clientes.map((c) => ({ id: c.id, nome: c.nome, tarefas: lista.filter((t) => t.cliente_id === c.id) })),
    { id: 'geral', nome: clientes.length ? 'Geral' : 'Tarefas abertas', tarefas: lista.filter((t) => !t.cliente_id) },
  ]
  const selecionada = q.t ? ([...abertas, ...concluidas].find((t) => t.id === q.t) ?? (await d.tarefa(q.t).catch(() => null))) : null

  const m = await metricas()
  const comConta = new Set((await m.contas().catch(() => [])).map((c) => c.cliente_id))
  const anuncios = (await Promise.all(
    clientes
      .filter((c) => comConta.has(c.id) && (!filtroCliente || filtroCliente === c.id))
      .map(async (c) => ({ clienteId: c.id, cliente: c.nome, r: await m.resumo({ cliente: c.id }).catch(() => null) })),
  )).filter((x): x is { clienteId: string; cliente: string; r: NonNullable<typeof x.r> } => x.r != null)

  const resumo = [
    `${carga?.abertas ?? abertas.length} abertas, ${carga?.atrasadas ?? 0} atrasadas, ${retornos.length} retornos pendentes.`,
    ...abertas.slice(0, 15).map((t) => `- ${t.titulo} (${rotuloPrazo(t.prazo, hoje).texto}${t.cliente_id ? `, ${cad.cli.get(t.cliente_id)?.nome}` : ''})`),
  ].join('\n')

  return (
    <div className="max-w-5xl">
      <div className="h-24 md:h-28" style={{ background: `linear-gradient(120deg, ${p.cor}, color-mix(in srgb, ${p.cor} 30%, var(--bg)))` }} />
      <div className="px-4 md:px-8">
        <span className="grid place-items-center size-14 -mt-7 rounded-xl text-white text-lg font-bold border-4 border-bg" style={{ background: p.cor }} aria-hidden>{p.sigla}</span>
        <div className="flex flex-wrap items-end gap-3 mt-2">
          <div className="basis-full sm:basis-auto mr-auto min-w-0">
            <h1 className="text-2xl font-bold text-fg2">{p.nome}</h1>
            {p.descricao && <p className="text-mut text-sm">{p.descricao}</p>}
          </div>
          <a className="btn" href={linkClaude(perguntaProjeto(p.nome, resumo))} target="_blank" rel="noopener noreferrer">
            <Sparkles className="size-4" aria-hidden />Perguntar ao Claude
          </a>
          <NovaTarefa cadastro={leve(cad)} hoje={hoje} projeto={p.id} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
          <Kpi rotulo="Abertas" valor={carga?.abertas ?? abertas.length} />
          <Kpi rotulo="Atrasadas" valor={carga?.atrasadas ?? 0} tom={carga?.atrasadas ? 'bad' : undefined} />
          <Kpi rotulo="Concluídas na semana" valor={v.concluidasSemana} tom={v.concluidasSemana ? 'ok' : undefined} />
          <Kpi rotulo="Retornos abertos" valor={retornos.length} tom={retornos.length ? 'acc' : undefined} href="/retornos" />
        </div>

        {clientes.length > 0 && (
          <nav aria-label="Filtrar por cliente" className="flex gap-1.5 overflow-x-auto mt-4 pb-1">
            <Link href={caminho} className="chip" aria-current={!filtroCliente ? 'page' : undefined}>Todos</Link>
            {clientes.map((c) => (
              <Link key={c.id} href={`${caminho}?c=${c.id}`} className="chip" aria-current={filtroCliente === c.id ? 'page' : undefined}>{c.nome}</Link>
            ))}
            <Link href={`${caminho}?c=geral`} className="chip" aria-current={filtroCliente === 'geral' ? 'page' : undefined}>Geral</Link>
          </nav>
        )}

        <MetricasCompactas itens={anuncios} />

        {lista.length === 0 && <p className="vazio mt-5">Nenhuma tarefa aberta{filtroCliente ? ' aqui' : ''}. Use “Nova tarefa”.</p>}
        {grupos.map((g) => (
          <SecaoTarefas key={g.id} titulo={g.nome} tarefas={g.tarefas} cadastro={cad} hoje={hoje} hrefTarefa={href} selecionada={q.t} comProjeto={false} />
        ))}

        {retornos.length > 0 && (
          <section>
            <h2 className="titulo-secao">Retornos pendentes<span className="contador">{retornos.length}</span></h2>
            <ul className="divide-y divide-line border-y border-line">
              {retornos.map((r) => (
                <li key={r.id} className="flex items-center gap-2 py-2.5 px-1 text-[13px]">
                  <span className={`tag ${r.tipo === 'prometido' ? 'bg-pri-bg text-pri' : 'bg-acc-bg text-acc'}`}>{r.tipo === 'prometido' ? 'Prometido' : 'Sem resposta'}</span>
                  <span className="truncate text-fg2">{r.assunto}</span>
                  <span className="ml-auto text-mut text-[12px] shrink-0">{cad.nomePessoa(r.pessoa_id) ?? ''}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {filtrar(concluidas).length > 0 && (
          <details className="mt-6 group">
            <summary className="btn btn-sm btn-ghost cursor-pointer list-none">Mostrar {filtrar(concluidas).length} concluídas (últimos 30 dias)</summary>
            <div className="mt-2">
              {filtrar(concluidas).map((t) => (
                <LinhaTarefa key={t.id} tarefa={t} hoje={hoje} href={href(t.id)}
                  info={{ cliente: t.cliente_id ? cad.cli.get(t.cliente_id)?.nome : null, pediu: cad.nomePessoa(t.pediu_id) }} />
              ))}
            </div>
          </details>
        )}
      </div>

      {selecionada && selecionada.projeto_id === p.id && (
        <PainelConectado tarefa={selecionada} projeto={p} clientes={cad.clientes} pediu={cad.nomePessoa(selecionada.pediu_id)}
          hoje={hoje} linkFechar={comParams(caminho, q, { t: null })} />
      )}
    </div>
  )
}
