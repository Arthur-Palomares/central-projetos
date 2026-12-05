'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import type { MudancaTarefa } from '@nucleo/dados.ts'
import type { Cliente, Projeto, Tarefa } from '@nucleo/tipos.ts'
import { apagarTarefa, atualizarTarefa, concluirTarefa } from '@/app/(app)/acoes'
import { PainelTarefa } from './painel-tarefa'

/** Painel da tarefa ligado às server actions: gaveta à direita no desktop, folha de baixo no celular. */
export function PainelConectado(props: { tarefa: Tarefa; projeto: Projeto; clientes: Cliente[]; pediu: string | null; hoje: string; linkFechar: string }) {
  const router = useRouter()
  const [ocupado, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const fechar = () => router.push(props.linkFechar, { scroll: false })

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && router.push(props.linkFechar, { scroll: false })
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [router, props.linkFechar])

  function rodar(fn: () => Promise<{ ok: boolean; erro?: string }>, depois?: () => void) {
    setErro(null)
    return new Promise<{ ok: boolean; erro?: string }>((resolve) =>
      iniciar(async () => {
        const r = await fn()
        if (!r.ok) setErro(r.erro ?? 'Erro ao salvar.')
        else depois?.()
        resolve(r)
      }),
    )
  }

  return (
    <>
      <button type="button" aria-label="Fechar painel" onClick={fechar} className="fixed inset-0 z-40 bg-black/40 md:bg-black/20 cursor-default" />
      <section role="dialog" aria-modal="true" aria-label={`Tarefa: ${props.tarefa.titulo}`}
        className="fixed z-50 inset-x-0 bottom-0 max-h-[88dvh] rounded-t-2xl md:rounded-none md:inset-y-0 md:left-auto md:right-0 md:w-[420px] md:max-h-none bg-bg border-t md:border-t-0 md:border-l border-line overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl">
        <div className="md:hidden mx-auto mb-3 w-9 h-1 rounded bg-mut2" aria-hidden />
        <PainelTarefa key={props.tarefa.id + props.tarefa.titulo} {...props} ocupado={ocupado} erro={erro}
          onSalvar={(id, m: MudancaTarefa) => rodar(() => atualizarTarefa(id, m))}
          onConcluir={(id) => rodar(() => concluirTarefa(id, true), fechar)}
          onReabrir={(id) => rodar(() => concluirTarefa(id, false))}
          onApagar={(id) => rodar(() => apagarTarefa(id), fechar)} />
      </section>
    </>
  )
}
