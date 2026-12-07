import type { Metadata } from 'next'
import Link from 'next/link'
import { BarChart3 } from 'lucide-react'
import { fmtDataHoraSP, fmtDM, somarDias } from '@nucleo/datas.ts'
import { nomeConta, situacaoConta } from '@nucleo/metricas.ts'
import { numeroBR } from '@nucleo/regras.ts'
import { CartoesMetricas } from '@/components/campanhas/cartoes'
import { GraficoDia } from '@/components/campanhas/grafico'
import { TabelaCampanhas } from '@/components/campanhas/tabela'
import { dados, metricas } from '@/lib/sessao'
import { comParams } from '@/lib/url'

export const metadata: Metadata = { title: 'Campanhas' }

type Busca = { c?: string; d?: string }
const PERIODOS = [7, 14, 30] as const

export default async function Campanhas({ searchParams }: { searchParams: Promise<Busca> }) {
  const q = await searchParams
  const [m, d] = await Promise.all([metricas(), dados()])
  const [cad, contas] = await Promise.all([d.cadastro(), m.contas()])

  // Clientes com conta ativa, na ordem dos projetos.
  const ordemProj = new Map(cad.projetos.map((p, i) => [p.id, i]))
  const clientes = [...new Set(contas.map((c) => c.cliente_id))]
    .map((id) => cad.cli.get(id))
    .filter((c) => c != null)
    .sort((a, b) => (ordemProj.get(a.projeto_id) ?? 0) - (ordemProj.get(b.projeto_id) ?? 0) || a.nome.localeCompare(b.nome))

  if (!clientes.length) {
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

  const cli = clientes.find((c) => c.id === q.c) ?? clientes[0]
  const proj = cad.proj.get(cli.projeto_id)!
  const dias = PERIODOS.find((p) => String(p) === q.d) ?? 7
  const ate = somarDias(m.hoje(), -1)
  const resumo = await m.resumo({ cliente: cli.id, de: somarDias(ate, -(dias - 1)), ate })
  const varias = new Set(clientes.map((c) => c.projeto_id)).size > 1
  const contasCli = contas.filter((c) => c.cliente_id === cli.id)
  const coletadoEm = contasCli.map((c) => c.coletado_em).filter(Boolean).sort().pop()
  const sit = contasCli.map((c) => situacaoConta(c, m.hoje()))

  return (
    <div className="px-4 md:px-8 py-5 max-w-5xl">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto min-w-0">
          <h1 className="text-2xl font-bold text-fg2">Campanhas</h1>
          <p className="text-mut text-sm">
            {proj.nome}{cli.nome !== proj.nome ? ` · ${cli.nome}` : ''} · {contasCli.map((c) => `${c.plataforma === 'meta' ? 'Meta' : 'Google'} ${nomeConta(c)}`).join(' · ')}
          </p>
        </div>
        <nav aria-label="Período" className="flex gap-1.5">
          {PERIODOS.map((p) => (
            <Link key={p} href={comParams('/campanhas', q, { d: p === 7 ? null : String(p) })} className="chip" aria-current={p === dias ? 'page' : undefined}>
              {p} dias
            </Link>
          ))}
        </nav>
      </div>

      {clientes.length > 1 && (
        <nav aria-label="Cliente" className="flex gap-1.5 overflow-x-auto mt-4 pb-1">
          {clientes.map((c) => {
            const p = cad.proj.get(c.projeto_id)
            return (
              <Link key={c.id} href={comParams('/campanhas', q, { c: c.id })} className="chip" aria-current={c.id === cli.id ? 'page' : undefined}>
                <span className="size-2 rounded-full" style={{ background: p?.cor }} aria-hidden />
                {varias ? `${p?.nome} · ${c.nome}` : c.nome}
              </Link>
            )
          })}
        </nav>
      )}

      {sit.some((s) => s.velha) && (
        <p role="status" className="cartao border-acc/50 bg-acc-bg px-3.5 py-2.5 mt-4 text-[13px]">
          {sit.filter((s) => s.velha).map((s) => (s.nunca
            ? `${nomeConta(s.conta)} ainda não tem números: a rotina da manhã do Claude puxa do Meta.`
            : `${nomeConta(s.conta)} está sem números novos desde ${fmtDM(s.conta.coletado_ate!)}. Confira se a rotina da manhã rodou.`)).join(' ')}
        </p>
      )}

      {resumo && (
        <>
          <p className="text-[12.5px] text-mut mt-4">
            <span className="text-fg2 font-semibold">{fmtDM(resumo.de)} a {fmtDM(resumo.ate)}</span> comparado com {fmtDM(resumo.deAnt)} a {fmtDM(resumo.ateAnt)}
          </p>
          <CartoesMetricas r={resumo} className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-2" />

          <div className="mt-3">
            <GraficoDia dias={resumo.porDia} rotulo={resumo.rotulo} />
          </div>

          <h2 className="titulo-secao">Por campanha</h2>
          <TabelaCampanhas r={resumo} />

          {resumo.tipos.some((t) => !t.principal) && (
            <p className="text-[12.5px] text-mut mt-3">
              Outros resultados no período: {resumo.tipos.filter((t) => !t.principal).map((t) => `${numeroBR(t.valor)} ${t.rotulo}`).join(' · ')}.
              {' '}Só {resumo.rotulo} entram no custo. <Link href="/ajustes#contas-anuncio" className="text-pri">Mudar em Ajustes</Link>
            </p>
          )}
          <p className="text-[12px] text-mut mt-2">
            Números do Meta {contasCli[0]?.coletado_ate ? `até ${fmtDM(contasCli[0].coletado_ate)}` : ''}
            {coletadoEm ? `, atualizados em ${fmtDataHoraSP(coletadoEm)}` : ''}. Só leitura: a Central não mexe nos anúncios.
          </p>
        </>
      )}
    </div>
  )
}
