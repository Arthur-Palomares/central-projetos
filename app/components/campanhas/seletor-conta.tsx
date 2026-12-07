'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export type OpcaoConta = { id: string; nome: string; projeto: string; cor: string; cliente: string; href: string }

/** "Conta ▾": uma conta por vez, agrupadas por projeto. */
export function SeletorConta({ opcoes, atual }: { opcoes: OpcaoConta[]; atual: OpcaoConta }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const fora = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && ref.current) ref.current.open = false }
    document.addEventListener('click', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('click', fora); document.removeEventListener('keydown', esc) }
  }, [])
  const projetos = [...new Set(opcoes.map((o) => o.projeto))]
  return (
    <details ref={ref} className="relative">
      <summary className="list-none cursor-pointer cartao flex items-center gap-2.5 px-3 py-2 hover:bg-hover min-w-0 max-w-full" aria-label={`Conta de anúncio: ${atual.nome}. Trocar conta`}>
        <span className="size-2.5 rounded-full shrink-0" style={{ background: atual.cor }} aria-hidden />
        <span className="min-w-0">
          <span className="block text-[14px] font-semibold text-fg2 truncate">{atual.nome}</span>
          <span className="block text-[11.5px] text-mut truncate">{atual.projeto}{atual.cliente !== atual.projeto ? ` · ${atual.cliente}` : ''}</span>
        </span>
        <ChevronDown className="size-4 text-mut ml-1 shrink-0" aria-hidden />
      </summary>
      <div className="absolute z-30 left-0 mt-1 w-[min(320px,calc(100vw-2rem))] cartao shadow-xl py-1.5" role="menu">
        {projetos.map((p) => (
          <div key={p}>
            <p className="px-3 pt-1.5 pb-1 text-[10.5px] uppercase tracking-wide font-semibold text-mut">{p}</p>
            {opcoes.filter((o) => o.projeto === p).map((o) => (
              <Link key={o.id} href={o.href} role="menuitem" onClick={() => { if (ref.current) ref.current.open = false }}
                className={cn('flex items-center gap-2 px-3 min-h-10 text-[13.5px] hover:bg-hover', o.id === atual.id && 'text-fg2 font-semibold')}>
                <span className="size-2 rounded-full" style={{ background: o.cor }} aria-hidden />
                <span className="min-w-0 truncate">{o.nome}<span className="text-mut font-normal"> · {o.cliente}</span></span>
                {o.id === atual.id && <Check className="size-4 ml-auto text-pri" aria-hidden />}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </details>
  )
}
