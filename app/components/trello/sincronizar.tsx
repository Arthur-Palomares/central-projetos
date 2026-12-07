'use client'

import { useState, useTransition } from 'react'
import { RefreshCw } from 'lucide-react'
import { sincronizarTrelloAgora } from '@/app/(app)/acoes'
import { cn } from '@/lib/utils'

function descrever(r: { criadas: number; atualizadas: number; fechadas: number }) {
  const partes = [
    r.criadas && `${r.criadas} sugest${r.criadas === 1 ? 'ão nova' : 'ões novas'}`,
    r.atualizadas && `${r.atualizadas} atualizada${r.atualizadas === 1 ? '' : 's'}`,
    r.fechadas && `${r.fechadas} fechada${r.fechadas === 1 ? '' : 's'} no Trello`,
  ].filter(Boolean)
  return partes.length ? `Pronto: ${partes.join(', ')}.` : 'Pronto: nada novo no Trello.'
}

/** Botão "Sincronizar agora": a mesma sincronização do agendamento diário. */
export function SincronizarAgora({ desligado, className }: { desligado?: boolean; className?: string }) {
  const [pendente, iniciar] = useTransition()
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <button type="button" className="btn btn-sm" disabled={desligado || pendente}
        onClick={() => {
          setMsg(null)
          iniciar(async () => {
            const r = await sincronizarTrelloAgora()
            if (!r.ok) return setMsg({ tipo: 'erro', texto: r.erro })
            const v = r.valor!
            if (v.erro) return setMsg({ tipo: 'erro', texto: v.erro })
            setMsg({ tipo: 'ok', texto: [descrever(v), ...v.avisos].join(' ') })
          })
        }}>
        <RefreshCw className={cn('size-4', pendente && 'animate-spin')} aria-hidden />
        {pendente ? 'Sincronizando…' : 'Sincronizar agora'}
      </button>
      {msg && (
        <span role={msg.tipo === 'erro' ? 'alert' : 'status'} className={cn('text-[12.5px]', msg.tipo === 'erro' ? 'text-bad' : 'text-ok')}>
          {msg.texto}
        </span>
      )}
    </div>
  )
}
