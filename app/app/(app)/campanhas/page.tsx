import type { Metadata } from 'next'
import Link from 'next/link'
import { after } from 'next/server'
import { BarChart3 } from 'lucide-react'
import { fmtDataHoraSP, fmtDM } from '@nucleo/datas.ts'
import { nomeConta, situacaoConta, type NoMetrica } from '@nucleo/metricas.ts'
import { copiarMiniaturas } from '@nucleo/miniaturas.ts'
import { numeroBR } from '@nucleo/regras.ts'
import { ArvoreCampanhas } from '@/components/campanhas/arvore'
import { CartoesMetricas } from '@/components/campanhas/cartoes'
import { GraficoDia } from '@/components/campanhas/grafico'
import { atalhosPeriodo, lerPeriodo } from '@/components/campanhas/periodo'
import { SeletorConta } from '@/components/campanhas/seletor-conta'
import { SeletorPeriodo } from '@/components/campanhas/seletor-periodo'
import { armazemSessao, criativosTela } from '@/lib/criativos'
import { modoDemo } from '@/lib/supabase/env'
import { dados, metricas } from '@/lib/sessao'
import { comParams } from '@/lib/url'

export const metadata: Metadata = { title: 'Campanhas' }

type Busca = { conta?: string; de?: string; ate?: string; cmp?: string }

const anuncios = (cs: NoMetrica[]) => cs.flatMap((c) => c.filhos.flatMap((cj) => cj.filhos.map((a) => a.id)))

export default async function Campanhas({ searchParams }: { searchParams: Promise<Busca> }) {
  const q = await searchParams
  const [m, d] = await Promise.all([metricas(), dados()])
  const [cad, contas] = await Promise.all([d.cadastro(), m.contas()])

  if (!contas.length) {
    return (
      <div className="px-4 md:px-8 py-5 max-w-5xl">
        <h1 className="text-2xl font-bold text-fg2">Campanhas</h1>
        <div className="cartao p-5 mt-4 text-sm text-mut flex gap-3 items-start">
          <BarChart3 className="size-5 shrink-0" aria-hidden />
          <p>Nenhuma conta de anúncio ativa ainda. Quando uma conta for ligada (em Ajustes → Contas de anúncio), os números do Meta aparecem aqui, puxados pela rotina da manhã do Claude.</p>
        </div>
      </div>
    )
  }

  // Contas na ordem dos projetos; uma por vez na tela.
  const ordemProj = new Map(cad.projetos.map((p, i) => [p.id, i]))
  const ordenadas = [...contas].sort((a, b) => (ordemProj.get(a.projeto_id) ?? 0) - (ordemProj.get(b.projeto_id) ?? 0) || nomeConta(a).localeCompare(nomeConta(b)))
  const conta = ordenadas.find((c) => c.id === q.conta) ?? ordenadas[0]
  const hoje = m.hoje()
  const per = lerPeriodo(q, hoje)
  const manter = { de: per.atalho === '7' ? undefined : per.de, ate: per.atalho === '7' ? undefined : per.ate, cmp: per.comparar ? undefined : '0' }
  const opcoes = ordenadas.map((c) => {
    const p = cad.proj.get(c.projeto_id)
    return {
      id: c.id, nome: `${c.plataforma === 'meta' ? 'Meta' : 'Google'} · ${nomeConta(c)}`,
      projeto: p?.nome ?? '—', cor: p?.cor ?? 'var(--color-mut)', cliente: cad.cli.get(c.cliente_id)?.nome ?? '—',
      href: comParams('/campanhas', manter, { conta: c.id }),
    }
  })
  const atual = opcoes.find((o) => o.id === conta.id)!

  const resumo = await m.resumo({ conta: conta.id, de: per.de, ate: per.ate })
  const ids = resumo ? anuncios(resumo.campanhas) : []
  const lista = ids.length ? await m.criativos(conta.id, ids) : []
  const demo = modoDemo()
  const criativos = await criativosTela(lista, demo)
  // Miniaturas do Meta expiram em dias: guarda uma cópia depois de responder.
  if (!demo && lista.some((c) => !c.miniatura_path && c.miniatura_url)) {
    after(async () => {
      try {
        await copiarMiniaturas(m, await armazemSessao(), lista.filter((c) => !c.miniatura_path && c.miniatura_url))
      } catch { /* tenta de novo na próxima visita ou no agendamento diário */ }
    })
  }
  const sit = situacaoConta(conta, hoje)
  const hrefCom = Object.fromEntries(Object.entries({ conta: conta.id, ...manter }).filter(([, v]) => v != null)) as Record<string, string>

  return (
    <div className="px-4 md:px-8 py-5 max-w-5xl">
      <div className="flex flex-wrap items-start gap-3">
        <SeletorConta opcoes={opcoes} atual={atual} />
        <h1 className="sr-only">Campanhas</h1>
      </div>

      <div className="mt-3">
        <SeletorPeriodo atalhos={atalhosPeriodo(hoje)} de={per.de} ate={per.ate} atalho={per.atalho} comparar={per.comparar}
          hrefCom={hrefCom} max={hoje} />
      </div>

      {per.aviso && <p role="status" className="cartao border-acc/50 bg-acc-bg px-3.5 py-2.5 mt-3 text-[13px]">{per.aviso}</p>}

      {sit.velha && (
        <p role="status" className="cartao border-acc/50 bg-acc-bg px-3.5 py-2.5 mt-3 text-[13px]">
          {sit.nunca
            ? `${nomeConta(conta)} ainda não tem números: a rotina da manhã do Claude puxa do Meta.`
            : `${nomeConta(conta)} está sem números novos desde ${fmtDM(conta.coletado_ate!)}. Confira se a rotina da manhã rodou.`}
        </p>
      )}

      {resumo && (
        <>
          <p className="text-[12.5px] text-mut mt-4">
            <span className="text-fg2 font-semibold">{fmtDM(resumo.de)} a {fmtDM(resumo.ate)}</span>
            {per.comparar && <> comparado com {fmtDM(resumo.deAnt)} a {fmtDM(resumo.ateAnt)}</>}
          </p>
          <CartoesMetricas r={resumo} comparar={per.comparar} className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-2" />

          <div className="mt-3">
            <GraficoDia dias={resumo.porDia} rotulo={resumo.rotulo} />
          </div>

          <h2 className="titulo-secao">Campanhas, conjuntos e anúncios</h2>
          <ArvoreCampanhas campanhas={resumo.campanhas} rotulo={resumo.rotulo} comparar={per.comparar} criativos={criativos} />

          {resumo.tipos.some((t) => !t.principal) && (
            <p className="text-[12.5px] text-mut mt-3">
              Outros resultados no período: {resumo.tipos.filter((t) => !t.principal).map((t) => `${numeroBR(t.valor)} ${t.rotulo}`).join(' · ')}.
              {' '}Só {resumo.rotulo} entram no custo. <Link href="/ajustes#contas-anuncio" className="text-pri">Mudar em Ajustes</Link>
            </p>
          )}
          <p className="text-[12px] text-mut mt-2">
            Números do Meta {conta.coletado_ate ? `até ${fmtDM(conta.coletado_ate)}` : ''}
            {conta.coletado_em ? `, atualizados em ${fmtDataHoraSP(conta.coletado_em)}` : ''}. Só leitura: a Central não mexe nos anúncios.
          </p>
        </>
      )}
    </div>
  )
}
