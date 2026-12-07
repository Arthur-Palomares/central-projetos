'use client'

import { useState, useTransition } from 'react'
import { Check, ListPlus, RotateCcw } from 'lucide-react'
import type { Retorno } from '@nucleo/tipos.ts'
import { criarTarefa, resolverRetorno } from '@/app/(app)/acoes'
import { Copiar } from '@/components/ui/copiar'
import { Prazo } from '@/components/ui/prazo'
import { cn } from '@/lib/utils'

function iniciais(nome: string | null) {
  return (nome ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase()
}

export function ItemRetorno({ r, pessoa, projeto, cliente, desde, hoje, resposta }: {
  r: Retorno
  pessoa: string | null
  projeto: { id: string; nome: string; cor: string }
  cliente: string | null
  desde: string
  hoje: string
  resposta: string
}) {
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const resolvido = r.status === 'resolvido'
  const rodar = (fn: () => Promise<{ ok: boolean; erro?: string }>) => iniciar(async () => {
    setErro(null)
    const x = await fn()
    if (!x.ok) setErro(x.erro ?? 'Erro.')
  })
  return (
    <li className={cn('flex gap-3 py-3 px-1 border-b border-line', resolvido && 'opacity-60')}>
      <span className="grid place-items-center size-9 rounded-full text-white text-[12px] font-bold shrink-0" style={{ background: projeto.cor }} aria-hidden>{iniciais(pessoa)}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="text-fg2 font-medium flex-1 min-w-0">{r.assunto}</p>
          {r.prazo && !resolvido && <Prazo prazo={r.prazo} hoje={hoje} />}
        </div>
        <p className="text-[12px] text-mut">
          {r.tipo === 'prometido' ? `Você → ${pessoa ?? '—'}` : `${pessoa ?? '—'} → você`} · {projeto.nome}{cliente ? ` › ${cliente}` : ''} · desde {desde}
        </p>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {resolvido ? (
            <button type="button" className="btn btn-sm" disabled={pendente} onClick={() => rodar(() => resolverRetorno(r.id, false))}>
              <RotateCcw className="size-4" aria-hidden />Reabrir
            </button>
          ) : (
            <>
              <button type="button" className="btn btn-sm" disabled={pendente} onClick={() => rodar(() => resolverRetorno(r.id, true))}>
                <Check className="size-4" aria-hidden />Resolvido
              </button>
              <Copiar texto={resposta} rotulo="Copiar resposta pronta" titulo="Resposta pronta" />
              <button type="button" className="btn btn-sm btn-ghost" disabled={pendente}
                onClick={() => rodar(async () => {
                  const t = await criarTarefa({
                    titulo: `${r.tipo === 'prometido' ? 'Retornar' : 'Responder'}: ${r.assunto}`.slice(0, 200),
                    projeto: projeto.id, cliente: r.cliente_id, prazo: r.prazo, pediu: pessoa,
                  })
                  return t.ok ? resolverRetorno(r.id, true) : t
                })}>
                <ListPlus className="size-4" aria-hidden />Virar tarefa
              </button>
            </>
          )}
        </div>
        {erro && <p className="text-sm text-bad mt-1" role="alert">{erro}</p>}
      </div>
    </li>
  )
}
