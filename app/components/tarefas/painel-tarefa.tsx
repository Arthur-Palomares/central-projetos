'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Check, ExternalLink, MessageSquareQuote, RotateCcw, Sparkles, Trash2, X } from 'lucide-react'
import { atalhosPrazo } from '@nucleo/datas.ts'
import type { MudancaTarefa } from '@nucleo/dados.ts'
import { linkClaude, perguntaTarefa } from '@nucleo/textos.ts'
import { ROTULO_ORIGEM, ROTULO_STATUS, STATUS, rotuloFechado, type Cliente, type Projeto, type Tarefa } from '@nucleo/tipos.ts'
import { Sigla } from '@/components/ui/sigla'
import { Prazo } from '@/components/ui/prazo'

type Res = { ok: true } | { ok: false; erro: string }

export type PropsPainel = {
  tarefa: Tarefa
  projeto: Projeto
  clientes: Cliente[]
  pediu: string | null
  hoje: string
  linkFechar: string
  onConcluir: (id: string) => void
  onReabrir?: (id: string) => void
  onSalvar: (id: string, m: MudancaTarefa) => Promise<Res | { ok: boolean; erro?: string }>
  onApagar: (id: string) => void
  ocupado?: boolean
  erro?: string | null
}

/** Detalhe da tarefa: status, prazo, cliente, título, descrição e origem. Salva campo a campo. */
export function PainelTarefa(p: PropsPainel) {
  const t = p.tarefa
  const [titulo, setTitulo] = useState(t.titulo)
  const [descricao, setDescricao] = useState(t.descricao ?? '')
  const [confirmarApagar, setConfirmarApagar] = useState(false)
  const doProjeto = p.clientes.filter((c) => c.projeto_id === p.projeto.id)
  const cliente = doProjeto.find((c) => c.id === t.cliente_id) ?? null
  const feita = t.status === 'concluida'
  const salvar = (m: MudancaTarefa) => p.onSalvar(t.id, m)
  const pergunta = perguntaTarefa(t, { projeto: p.projeto.nome, cliente: cliente?.nome, pediu: p.pediu })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 text-mut text-[12.5px]">
        <Sigla sigla={p.projeto.sigla} cor={p.projeto.cor} />
        <span className="truncate">{p.projeto.nome}{cliente ? ` › ${cliente.nome}` : ''}</span>
        <Link href={p.linkFechar} scroll={false} className="icone-btn ml-auto -mr-2" aria-label="Fechar">
          <X className="size-5" aria-hidden />
        </Link>
      </div>

      <label className="sr-only" htmlFor="pt-titulo">Título</label>
      <textarea id="pt-titulo" value={titulo} rows={1} maxLength={200}
        onChange={(e) => setTitulo(e.target.value)}
        onBlur={() => titulo.trim() && titulo.trim() !== t.titulo && salvar({ titulo })}
        className="w-full bg-transparent text-lg font-bold text-fg2 leading-snug resize-none outline-none rounded-md focus:bg-hover px-1 -mx-1 field-sizing-content" />

      <div className="flex flex-wrap gap-2">
        {feita ? (
          <button type="button" className="btn" onClick={() => p.onReabrir?.(t.id)} disabled={p.ocupado}>
            <RotateCcw className="size-4" aria-hidden />Reabrir
          </button>
        ) : (
          <button type="button" className="btn btn-pri" onClick={() => p.onConcluir(t.id)} disabled={p.ocupado}>
            <Check className="size-4" aria-hidden />Marcar como feita
          </button>
        )}
        <a className="btn" href={linkClaude(pergunta)} target="_blank" rel="noopener noreferrer">
          <Sparkles className="size-4" aria-hidden />Perguntar ao Claude
        </a>
      </div>
      {p.erro && <p className="text-sm text-bad" role="alert">{p.erro}</p>}

      <dl className="grid grid-cols-[96px_1fr] items-center gap-x-3 gap-y-3 text-[13px]">
        <dt><label htmlFor="pt-status" className="text-mut">Status</label></dt>
        <dd>
          <select id="pt-status" className="campo" value={t.status} disabled={p.ocupado}
            onChange={(e) => salvar({ status: e.target.value })}>
            {STATUS.map((s) => <option key={s} value={s}>{ROTULO_STATUS[s]}</option>)}
          </select>
        </dd>

        <dt className="self-start pt-2.5"><label htmlFor="pt-prazo" className="text-mut">Prazo</label></dt>
        <dd className="space-y-2">
          <div className="flex items-center gap-2">
            <input id="pt-prazo" type="date" className="campo num" value={t.prazo ?? ''} disabled={p.ocupado}
              onChange={(e) => salvar({ prazo: e.target.value || null })} />
            <Prazo prazo={t.prazo} hoje={p.hoje} concluida={feita} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {atalhosPrazo(p.hoje).map((a) => (
              <button key={a.rotulo} type="button" className="chip !min-h-8 text-[12px]" aria-pressed={t.prazo === a.data}
                onClick={() => salvar({ prazo: a.data })} disabled={p.ocupado}>{a.rotulo}</button>
            ))}
            {t.prazo && (
              <button type="button" className="chip !min-h-8 text-[12px]" onClick={() => salvar({ prazo: null })} disabled={p.ocupado}>Sem prazo</button>
            )}
          </div>
        </dd>

        <dt><label htmlFor="pt-cliente" className="text-mut">Cliente</label></dt>
        <dd>
          <select id="pt-cliente" className="campo" value={t.cliente_id ?? ''} disabled={p.ocupado}
            onChange={(e) => salvar({ cliente: e.target.value || 'geral' })}>
            <option value="">Geral do projeto</option>
            {doProjeto.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </dd>

        <dt className="text-mut">Pediu</dt>
        <dd>{p.pediu ?? '—'}</dd>

        <dt className="text-mut">Origem</dt>
        <dd className="flex flex-wrap items-center gap-2">
          {ROTULO_ORIGEM[t.origem ?? 'manual']}
          {t.origem === 'trello' && t.origem_url && (
            <a href={t.origem_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-pri font-semibold">
              Abrir no Trello<ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
          {t.status !== 'concluida' && rotuloFechado(t.origem_dados) && (
            <span className="tag bg-acc-bg text-acc first-letter:uppercase" title="O card foi fechado no Trello. Conclua aqui se já foi feito.">
              {rotuloFechado(t.origem_dados)}
            </span>
          )}
          {t.origem !== 'trello' && t.origem_url && (
            <a href={t.origem_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-pri font-semibold">
              Abrir origem<ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
        </dd>
      </dl>

      {t.mensagem_origem && (
        <figure className="border-l-[3px] border-ok bg-card rounded-r-lg px-3 py-2 text-[13px]">
          <figcaption className="flex items-center gap-1.5 text-[11.5px] text-mut mb-1">
            <MessageSquareQuote className="size-3.5" aria-hidden />Mensagem original{p.pediu ? ` · ${p.pediu}` : ''}
          </figcaption>
          <blockquote className="whitespace-pre-wrap">{t.mensagem_origem}</blockquote>
        </figure>
      )}

      <div>
        <label htmlFor="pt-desc" className="rotulo">Notas</label>
        <textarea id="pt-desc" className="campo" rows={4} value={descricao} placeholder="Detalhes, links, combinados…"
          onChange={(e) => setDescricao(e.target.value)}
          onBlur={() => descricao !== (t.descricao ?? '') && salvar({ descricao })} />
      </div>

      <div className="pt-2 border-t border-line">
        {confirmarApagar ? (
          <div className="flex items-center gap-2">
            <span className="text-sm">Apagar de vez?</span>
            <button type="button" className="btn btn-sm btn-perigo" onClick={() => p.onApagar(t.id)}>Apagar</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmarApagar(false)}>Cancelar</button>
          </div>
        ) : (
          <button type="button" className="btn btn-sm btn-ghost btn-perigo" onClick={() => setConfirmarApagar(true)}>
            <Trash2 className="size-4" aria-hidden />Apagar tarefa
          </button>
        )}
      </div>
    </div>
  )
}
