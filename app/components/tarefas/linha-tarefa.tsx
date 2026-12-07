'use client'

import Link from 'next/link'
import { useOptimistic, useTransition } from 'react'
import { Check } from 'lucide-react'
import { ROTULO_ORIGEM, type Tarefa } from '@nucleo/tipos.ts'
import { concluirTarefa } from '@/app/(app)/acoes'
import { Prazo } from '@/components/ui/prazo'
import { StatusTag } from '@/components/ui/status'
import { cn } from '@/lib/utils'

export type InfoLinha = {
  projeto?: { nome: string; sigla: string; cor: string }
  cliente?: string | null
  pediu?: string | null
}

/** Uma tarefa na lista: caixinha para concluir, título (abre o painel), status, quem pediu e prazo. */
export function LinhaTarefa({ tarefa: t, info, hoje, href, selecionada }: { tarefa: Tarefa; info: InfoLinha; hoje: string; href: string; selecionada?: boolean }) {
  const [pendente, iniciar] = useTransition()
  const [feita, setFeita] = useOptimistic(t.status === 'concluida')
  const sub = [info.projeto?.nome, info.cliente].filter(Boolean).join(' · ')
  return (
    <div className={cn('group flex items-center gap-2.5 border-b border-line px-1 min-h-12 hover:bg-hover rounded-sm', selecionada && 'bg-hover', feita && 'opacity-60')}>
      <button type="button" aria-label={feita ? `Reabrir: ${t.titulo}` : `Concluir: ${t.titulo}`} disabled={pendente}
        onClick={() => iniciar(async () => { setFeita(!feita); await concluirTarefa(t.id, !feita) })}
        className="grid place-items-center size-11 -my-1 shrink-0 cursor-pointer">
        <span className={cn('grid place-items-center size-[18px] rounded-[5px] border-[1.5px] border-mut2 transition-colors', feita && 'bg-ok border-ok text-black')}>
          {feita && <Check className="size-3" strokeWidth={3} aria-hidden />}
        </span>
      </button>
      {info.projeto && <span aria-hidden className="size-2 rounded-full shrink-0" style={{ background: info.projeto.cor }} />}
      <Link href={href} scroll={false} className="flex-1 min-w-0 py-2">
        <span className={cn('block truncate text-fg2 font-medium', feita && 'line-through')}>{t.titulo}</span>
        <span className="flex items-center gap-1.5 text-[12px] text-mut md:hidden">
          <span className="truncate">{sub || (info.pediu ?? '')}</span>
          <Prazo prazo={t.prazo} hoje={hoje} concluida={feita} className="ml-auto" />
        </span>
      </Link>
      {sub && <span className="hidden lg:block text-[12px] text-mut truncate max-w-40">{sub}</span>}
      <StatusTag status={feita ? 'concluida' : t.status} className="hidden md:inline-flex" />
      <span className="hidden md:block text-[12px] text-mut w-28 truncate" title={ROTULO_ORIGEM[t.origem ?? 'manual']}>
        {info.pediu ?? ROTULO_ORIGEM[t.origem ?? 'manual']}
      </span>
      <Prazo prazo={t.prazo} hoje={hoje} concluida={feita} className="hidden md:block w-16 text-right pr-1" />
    </div>
  )
}
