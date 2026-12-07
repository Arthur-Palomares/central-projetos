'use client'

import { useRef, useState } from 'react'
import { ChevronRight, ExternalLink, Image as ImageIcon, Play, X } from 'lucide-react'
import type { NoMetrica } from '@nucleo/metricas.ts'
import { rotuloStatus, singular } from '@nucleo/metricas.ts'
import { numeroBR } from '@nucleo/regras.ts'
import type { CriativoTela } from '@/lib/criativos-tipos'
import { cn } from '@/lib/utils'
import { qtd, reais } from './formato'

const NIVEL = { campanha: 'campanha', conjunto: 'conjunto', anuncio: 'anúncio' } as const
const RECUO = { campanha: 'pl-2', conjunto: 'pl-7', anuncio: 'pl-12' } as const

/**
 * Campanha → conjuntos → anúncios. Cada linha abre a de baixo.
 * É também a versão em texto do gráfico.
 */
export function ArvoreCampanhas({ campanhas, rotulo, comparar, criativos }: {
  campanhas: NoMetrica[]
  rotulo: string
  comparar: boolean
  criativos: Record<string, CriativoTela>
}) {
  const [abertos, setAbertos] = useState<Set<string>>(() => new Set(campanhas.length === 1 ? [campanhas[0].id] : []))
  const [painel, setPainel] = useState<{ no: NoMetrica; c: CriativoTela } | null>(null)
  const dlg = useRef<HTMLDialogElement>(null)
  const um = singular(rotulo)
  if (!campanhas.length) return <p className="text-[13px] text-mut">Nenhuma campanha gastou neste período.</p>

  const alternar = (id: string) => setAbertos((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  const abrirCriativo = (no: NoMetrica, c: CriativoTela) => { setPainel({ no, c }); dlg.current?.showModal() }

  const linha = (no: NoMetrica): React.ReactNode => {
    const chave = `${no.nivel}:${no.id}`
    const aberto = abertos.has(chave)
    const temFilhos = no.filhos.length > 0
    const st = rotuloStatus(no.status)
    const cr = no.nivel === 'anuncio' ? criativos[no.id] : undefined
    return (
      <li key={chave}>
        <div className={cn('grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_7.5rem_8.5rem_8.5rem] items-center gap-x-3 py-2 pr-3 text-[13px] border-t border-line',
          RECUO[no.nivel], no.nivel === 'campanha' && 'bg-card', no.nivel !== 'campanha' && 'bg-bg/40')}>
          <div className="flex items-center gap-2 min-w-0">
            {temFilhos ? (
              <button type="button" onClick={() => alternar(chave)} aria-expanded={aberto} aria-label={`${aberto ? 'Fechar' : 'Abrir'} ${NIVEL[no.nivel]} ${no.nome}`}
                className="size-8 -my-1 grid place-items-center rounded-md hover:bg-hover shrink-0">
                <ChevronRight className={cn('size-4 text-mut transition-transform', aberto && 'rotate-90')} aria-hidden />
              </button>
            ) : no.nivel === 'anuncio' ? (
              <Miniatura c={cr} nome={no.nome} onAbrir={cr ? () => abrirCriativo(no, cr) : undefined} />
            ) : <span className="size-8 shrink-0" />}
            <div className="min-w-0">
              {no.nivel === 'anuncio' && cr ? (
                <button type="button" onClick={() => abrirCriativo(no, cr)} className="text-left text-fg2 hover:text-pri hover:underline break-words">{no.nome}</button>
              ) : temFilhos ? (
                <button type="button" onClick={() => alternar(chave)} tabIndex={-1} className={cn('text-left break-words', no.nivel === 'campanha' ? 'text-fg2 font-semibold' : 'text-fg2')}>{no.nome}</button>
              ) : <span className="text-fg2 break-words">{no.nome}</span>}
              <span className="text-[11px] text-mut ml-1.5 whitespace-nowrap">
                {no.nivel !== 'campanha' && NIVEL[no.nivel]}
                {temFilhos && no.nivel === 'campanha' && `${no.filhos.length} ${no.filhos.length === 1 ? 'conjunto' : 'conjuntos'}`}
                {temFilhos && no.nivel === 'conjunto' && ` · ${no.filhos.length} ${no.filhos.length === 1 ? 'anúncio' : 'anúncios'}`}
              </span>
              {st && <span className={cn('tag ml-1.5 !py-0', no.status === 'ACTIVE' ? 'bg-ok-bg text-ok' : 'bg-hover text-mut')}>{st}</span>}
            </div>
          </div>
          {/* Celular: valores numa linha só, abaixo do nome. */}
          <p className="sm:hidden text-mut mt-0.5 pl-10">
            <span className="num text-fg">{reais(no.investimento)}</span>{' · '}
            <Resultado no={no} rotulo={rotulo} um={um} curto />
            {no.cpr != null && <>{' · '}<span className="num text-fg">{reais(no.cpr)}</span> por {um}</>}
            {comparar && no.cpr != null && no.cprAnterior != null && (
              <span className={cn('num', no.cpr <= no.cprAnterior ? 'text-ok' : 'text-bad')}> (antes {reais(no.cprAnterior)})</span>
            )}
          </p>
          <div className="hidden sm:block text-right num whitespace-nowrap">
            {reais(no.investimento)}
            {comparar && <span className="block text-[11px] text-mut">antes {reais(no.investimentoAnterior)}</span>}
          </div>
          <div className="hidden sm:block text-right whitespace-nowrap"><Resultado no={no} rotulo={rotulo} um={um} /></div>
          <div className="hidden sm:block text-right whitespace-nowrap">
            {no.cpr != null ? <span className="num">{reais(no.cpr)}</span> : <span className="text-mut">—</span>}
            {comparar && no.cpr != null && no.cprAnterior != null && (
              <span className={cn('block text-[11px] num', no.cpr <= no.cprAnterior ? 'text-ok' : 'text-bad')}>antes {reais(no.cprAnterior)}</span>
            )}
          </div>
        </div>
        {temFilhos && aberto && <ul>{no.filhos.map(linha)}</ul>}
      </li>
    )
  }

  return (
    <>
      <div className="cartao overflow-hidden">
        <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_7.5rem_8.5rem_8.5rem] gap-x-3 pl-2 pr-3 py-2 text-[11px] uppercase tracking-wide text-mut font-semibold" aria-hidden>
          <span className="pl-10">Campanha · conjunto · anúncio</span>
          <span className="text-right">Investimento</span>
          <span className="text-right">Resultado</span>
          <span className="text-right">Custo por {um}</span>
        </div>
        <ul aria-label="Campanhas, conjuntos e anúncios" className="-mt-px">{campanhas.map(linha)}</ul>
      </div>
      <dialog ref={dlg} onClose={() => setPainel(null)} aria-labelledby="painel-titulo"
        className="m-auto w-[min(440px,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] rounded-xl border border-line bg-card text-fg p-0 shadow-2xl backdrop:bg-black/50">
        {painel && <PainelCriativo no={painel.no} c={painel.c} rotulo={rotulo} um={um} fechar={() => dlg.current?.close()} />}
      </dialog>
    </>
  )
}

function Resultado({ no, rotulo, um, curto }: { no: NoMetrica; rotulo: string; um: string; curto?: boolean }) {
  if (no.principal) return <span className="num text-fg">{qtd(no.resultados, rotulo)}</span>
  if (no.rotuloProprio) {
    return curto
      ? <span><span className="num">{numeroBR(no.resultadoProprio)}</span> {no.rotuloProprio} (não conta como {um})</span>
      : <span className="text-mut"><span className="num">{numeroBR(no.resultadoProprio)}</span> {no.rotuloProprio}<span className="block text-[11px]">não conta como {um}</span></span>
  }
  return <span className="text-mut">sem resultado</span>
}

function Miniatura({ c, nome, onAbrir }: { c?: CriativoTela; nome: string; onAbrir?: () => void }) {
  const caixa = 'relative size-10 -my-1 shrink-0 rounded-md overflow-hidden border border-line bg-hover grid place-items-center'
  if (!c?.src) {
    return onAbrir
      ? <button type="button" onClick={onAbrir} className={caixa} aria-label={`Ver criativo de ${nome}`}><ImageIcon className="size-4 text-mut" aria-hidden /></button>
      : <span className={caixa} aria-hidden><ImageIcon className="size-4 text-mut" /></span>
  }
  return (
    <button type="button" onClick={onAbrir} className={cn(caixa, 'hover:ring-2 hover:ring-pri')} aria-label={`Ver criativo de ${nome}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={c.src} alt="" className="size-full object-cover" loading="lazy" />
      {ehVideo(c) && <span className="absolute inset-0 grid place-items-center bg-black/25"><Play className="size-3.5 text-white fill-white" aria-hidden /></span>}
    </button>
  )
}

function PainelCriativo({ no, c, rotulo, um, fechar }: { no: NoMetrica; c: CriativoTela; rotulo: string; um: string; fechar: () => void }) {
  const principal = c.instagram ?? c.facebook
  return (
    <div className="flex flex-col max-h-[calc(100dvh-2rem)]">
      <div className="flex items-start gap-2 px-4 pt-3.5 pb-2">
        <div className="min-w-0 mr-auto">
          <p className="text-[11px] uppercase tracking-wide text-mut font-semibold">{ehVideo(c) ? 'Anúncio em vídeo' : 'Anúncio'}</p>
          <h2 id="painel-titulo" className="text-[15px] font-bold text-fg2 break-words">{no.nome}</h2>
        </div>
        <button type="button" onClick={fechar} className="size-9 grid place-items-center rounded-md hover:bg-hover shrink-0" aria-label="Fechar">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="overflow-y-auto px-4 pb-4 space-y-3">
        {c.src ? (
          <a href={principal ?? undefined} target="_blank" rel="noreferrer" className="relative block rounded-lg overflow-hidden border border-line bg-hover"
            aria-label={principal ? `Abrir o anúncio no ${c.instagram ? 'Instagram' : 'Facebook'}` : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.src} alt={`Prévia do criativo de ${no.nome}`} className="w-full max-h-[50dvh] object-contain" />
            {ehVideo(c) && principal && (
              <span className="absolute inset-0 grid place-items-center">
                <span className="size-14 rounded-full bg-black/55 grid place-items-center"><Play className="size-6 text-white fill-white ml-0.5" aria-hidden /></span>
              </span>
            )}
          </a>
        ) : <p className="text-[13px] text-mut">Sem prévia guardada para este anúncio.</p>}
        <p className="text-[13px] text-mut">
          <span className="num text-fg">{reais(no.investimento)}</span>{' · '}
          {no.principal ? <span className="num text-fg">{qtd(no.resultados, rotulo)}</span> : 'sem resultado'}
          {no.cpr != null && <>{' · '}<span className="num text-fg">{reais(no.cpr)}</span> por {um}</>}
        </p>
        {c.titulo && <p className="text-[13.5px] font-semibold text-fg2 break-words">{c.titulo}</p>}
        {c.texto && <p className="text-[13px] whitespace-pre-line break-words">{c.texto}</p>}
        <div className="flex flex-wrap gap-2 pt-1">
          {c.instagram && <a href={c.instagram} target="_blank" rel="noreferrer" className="btn btn-pri"><ExternalLink className="size-4" aria-hidden />Ver no Instagram</a>}
          {c.facebook && <a href={c.facebook} target="_blank" rel="noreferrer" className={cn('btn', !c.instagram && 'btn-pri')}><ExternalLink className="size-4" aria-hidden />Ver no Facebook</a>}
        </div>
        {ehVideo(c) && <p className="text-[11.5px] text-mut">O vídeo completo abre no {c.instagram ? 'Instagram' : 'Facebook'}: o Meta não libera o arquivo para a Central.</p>}
      </div>
    </div>
  )
}

const ehVideo = (c: CriativoTela) => (c.tipo ?? '').toUpperCase() === 'VIDEO'
