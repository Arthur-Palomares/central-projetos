import type { Metadata } from 'next'
import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import { diasEntre, fmtLonga, horaSP } from '@nucleo/datas.ts'
import { criarSincTrello, situacaoTrello } from '@nucleo/sinc-trello.ts'
import { linkClaude } from '@nucleo/textos.ts'
import { PainelConectado } from '@/components/tarefas/painel-conectado'
import { SecaoTarefas } from '@/components/tarefas/lista'
import { NovaTarefa } from '@/components/tarefas/nova-tarefa'
import { Kpi } from '@/components/ui/kpi'
import { Sigla } from '@/components/ui/sigla'
import { leve } from '@/lib/cadastro'
import { AvisoTrello } from '@/components/trello/situacao'
import { AvisoAnuncios } from '@/components/campanhas/aviso'
import { AvisoWhatsapp } from '@/components/whatsapp/aviso'
import { criarWhatsapp } from '@nucleo/whatsapp.ts'
import { dados, exigirSessao, metricas } from '@/lib/sessao'
import { comParams } from '@/lib/url'

export const metadata: Metadata = { title: 'Hoje' }

type Busca = { p?: string; t?: string }

export default async function Hoje({ searchParams }: { searchParams: Promise<Busca> }) {
  const q = await searchParams
  const d = await dados()
  const sinc = criarSincTrello((await exigirSessao()).rest)
  const m = await metricas()
  const [painel, quadros, ultima, anuncios, ponte] = await Promise.all([
    d.painel(), sinc.quadros().catch(() => []), sinc.ultima().catch(() => null), m.situacao().catch(() => []),
    criarWhatsapp((await exigirSessao()).rest).situacao().catch(() => null),
  ])
  const trello = situacaoTrello(ultima, quadros.some((q) => q.ativo))
  const { cadastro: cad, hoje, carga } = painel
  const filtro = q.p ? cad.projetos.find((p) => p.slug === q.p) : undefined
  const so = <T extends { projeto_id: string }>(xs: T[]) => (filtro ? xs.filter((x) => x.projeto_id === filtro.id) : xs)
  const href = (id: string) => comParams('/', q, { t: id })
  const selecionada = q.t ? (painel.abertas.find((t) => t.id === q.t) ?? (await d.tarefa(q.t).catch(() => null))) : null

  const soma = (k: 'abertas' | 'atrasadas' | 'vencem_hoje') => so(carga.map((c) => ({ ...c, projeto_id: c.id }))).reduce((s, c) => s + c[k], 0)
  const hora = horaSP()
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'
  const maxCarga = Math.max(1, ...carga.map((c) => c.abertas))
  const maxFeitas = Math.max(1, ...painel.concluidasPorDia.map((x) => x.total))
  const antigos = [...painel.retornos].sort((a, b) => a.criado_em.localeCompare(b.criado_em)).slice(0, 3)

  const pergunta = [
    `Minha Central hoje (${fmtLonga(hoje)}):`,
    ...carga.map((c) => `- ${c.nome}: ${c.abertas} abertas, ${c.atrasadas} atrasadas, ${c.vencem_hoje} para hoje`),
    painel.atrasadas.length ? `Atrasadas: ${painel.atrasadas.map((t) => t.titulo).join('; ')}` : '',
    painel.deHoje.length ? `Para hoje: ${painel.deHoje.map((t) => t.titulo).join('; ')}` : '',
    '',
    'Monte minha ordem de prioridade para hoje, curta e direta.',
  ].filter((l, i, a) => l || a[i - 1]).join('\n')

  return (
    <div className="px-4 md:px-8 py-5 max-w-6xl">
      <div className="flex flex-wrap items-end gap-3">
        <div className="basis-full sm:basis-auto mr-auto">
          <h1 className="text-2xl font-bold text-fg2">{saudacao}</h1>
          <p className="text-mut text-sm first-letter:uppercase">{fmtLonga(hoje)}</p>
        </div>
        <a className="btn" href={linkClaude(pergunta)} target="_blank" rel="noopener noreferrer">
          <Sparkles className="size-4" aria-hidden />Perguntar ao Claude
        </a>
        <NovaTarefa cadastro={leve(cad)} hoje={hoje} projeto={filtro?.id} />
      </div>

      <AvisoTrello s={trello} />
      <AvisoAnuncios situacoes={anuncios} />
      <AvisoWhatsapp s={ponte} />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mt-5">
        <Kpi rotulo="Abertas" valor={soma('abertas')} />
        <Kpi rotulo="Vencem hoje" valor={soma('vencem_hoje')} tom={soma('vencem_hoje') ? 'acc' : undefined} />
        <Kpi rotulo="Atrasadas" valor={soma('atrasadas')} tom={soma('atrasadas') ? 'bad' : undefined} />
        <Kpi rotulo="Concluídas na semana" valor={painel.concluidasSemana} tom={painel.concluidasSemana ? 'ok' : undefined} />
        <Kpi className="col-span-2 sm:col-span-1" rotulo="Na caixa" valor={painel.naCaixa} tom={painel.naCaixa ? 'acc' : undefined} href="/caixa" detalhe={painel.naCaixa ? 'para triar' : 'tudo triado'} />
      </div>

      <nav aria-label="Filtrar por projeto" className="flex gap-1.5 overflow-x-auto mt-4 pb-1 -mx-4 px-4 md:mx-0 md:px-0">
        <Link href="/" className="chip" aria-current={!filtro ? 'page' : undefined}>Todos</Link>
        {cad.projetos.map((p) => (
          <Link key={p.id} href={`/?p=${p.slug}`} className="chip" aria-current={filtro?.id === p.id ? 'page' : undefined}>
            <span className="size-2 rounded-full" style={{ background: p.cor }} aria-hidden />{p.nome}
          </Link>
        ))}
      </nav>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-x-8">
        <div className="min-w-0">
          <SecaoTarefas titulo="Atrasadas" tarefas={so(painel.atrasadas)} cadastro={cad} hoje={hoje} hrefTarefa={href} selecionada={q.t} />
          <SecaoTarefas titulo="Hoje" tarefas={so(painel.deHoje)} cadastro={cad} hoje={hoje} hrefTarefa={href} selecionada={q.t}
            vazio={so(painel.atrasadas).length ? 'Nada para hoje além das atrasadas.' : 'Nada atrasado nem para hoje.'} />
          <SecaoTarefas titulo="Próximos 7 dias" tarefas={so(painel.proximos7)} cadastro={cad} hoje={hoje} hrefTarefa={href} selecionada={q.t} vazio="Nenhum prazo na semana." />
          <SecaoTarefas titulo="Sem prazo" tarefas={so(painel.semPrazo)} cadastro={cad} hoje={hoje} hrefTarefa={href} selecionada={q.t} />
          <SecaoTarefas titulo="Mais para frente" tarefas={so(painel.depois)} cadastro={cad} hoje={hoje} hrefTarefa={href} selecionada={q.t} />
        </div>

        <aside className="space-y-3 mt-6 lg:mt-[22px]">
          <section className="cartao p-3.5">
            <h2 className="text-[13px] font-bold text-fg2 mb-2.5">Carga por projeto</h2>
            <ul className="space-y-2">
              {carga.map((c) => {
                const p = cad.proj.get(c.id)
                return (
                  <li key={c.id}>
                    <Link href={`/p/${c.slug}`} className="grid grid-cols-[88px_1fr_28px] items-center gap-2 text-[12.5px] hover:text-fg2">
                      <span className="flex items-center gap-1.5 truncate">{p && <Sigla sigla={p.sigla} cor={p.cor} className="!size-4 !text-[8px]" />}{c.nome}</span>
                      <span className="h-2 rounded-full bg-hover overflow-hidden" aria-hidden>
                        <span className="block h-full rounded-full" style={{ width: `${(c.abertas / maxCarga) * 100}%`, background: p?.cor }} />
                      </span>
                      <span className="num text-right">{c.abertas}</span>
                    </Link>
                    {(c.atrasadas > 0 || c.vencem_hoje > 0) && (
                      <p className="text-[11px] text-mut pl-[96px]">
                        {c.atrasadas > 0 && <span className="text-bad">{c.atrasadas} atrasada{c.atrasadas > 1 ? 's' : ''}</span>}
                        {c.atrasadas > 0 && c.vencem_hoje > 0 && ' · '}
                        {c.vencem_hoje > 0 && <span className="text-acc">{c.vencem_hoje} hoje</span>}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="cartao p-3.5">
            <h2 className="text-[13px] font-bold text-fg2 mb-2.5">Concluídas nos últimos 7 dias</h2>
            <div className="grid grid-cols-7 gap-1.5 items-end h-20" role="img"
              aria-label={painel.concluidasPorDia.map((x) => `${x.data.slice(8, 10)}/${x.data.slice(5, 7)}: ${x.total}`).join(', ')}>
              {painel.concluidasPorDia.map((x) => (
                <div key={x.data} className="flex flex-col items-center justify-end h-full gap-1">
                  {x.total > 0 && <span className="num text-[10.5px] text-mut">{x.total}</span>}
                  <span className="w-full rounded-t bg-pri" style={{ height: `${Math.max(x.total ? 8 : 2, (x.total / maxFeitas) * 56)}px`, opacity: x.total ? 1 : 0.25 }} />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5 mt-1">
              {painel.concluidasPorDia.map((x) => <span key={x.data} className="num text-center text-[10px] text-mut">{x.data.slice(8, 10)}</span>)}
            </div>
          </section>

          <section className="cartao p-3.5">
            <h2 className="text-[13px] font-bold text-fg2 mb-1.5">Retornos mais antigos</h2>
            {antigos.length ? (
              <ul className="divide-y divide-line">
                {antigos.map((r) => (
                  <li key={r.id} className="py-2">
                    <p className="text-[13px] text-fg2 truncate">{r.assunto}</p>
                    <p className="text-[11.5px] text-mut">
                      {r.tipo === 'prometido' ? 'Você prometeu' : 'Esperando você'} · {cad.nomePessoa(r.pessoa_id) ?? '—'} · há {Math.max(0, diasEntre(r.criado_em.slice(0, 10), hoje))}d
                    </p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[13px] text-mut">Nenhum retorno pendente.</p>}
            <Link href="/retornos" className="btn btn-sm mt-2">Ver retornos</Link>
          </section>
        </aside>
      </div>

      {selecionada && cad.proj.get(selecionada.projeto_id) && (
        <PainelConectado tarefa={selecionada} projeto={cad.proj.get(selecionada.projeto_id)!} clientes={cad.clientes}
          pediu={cad.nomePessoa(selecionada.pediu_id)} hoje={hoje} linkFechar={comParams('/', q, { t: null })} />
      )}
    </div>
  )
}
