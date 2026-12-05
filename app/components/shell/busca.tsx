'use client'

import { Search } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'

export function Busca({ className }: { className?: string }) {
  const router = useRouter()
  const q = useSearchParams().get('q') ?? ''
  return (
    <form role="search" className={className}
      onSubmit={(e) => {
        e.preventDefault()
        const v = String(new FormData(e.currentTarget).get('q') ?? '').trim()
        if (v) router.push(`/busca?q=${encodeURIComponent(v)}`)
      }}>
      <label className="flex items-center gap-2 border border-line rounded-md px-2.5 min-h-9 text-mut focus-within:border-pri">
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="sr-only">Buscar</span>
        <input name="q" defaultValue={q} key={q} placeholder="Buscar tarefa, retorno…" className="bg-transparent outline-none text-sm text-fg w-full min-w-0 placeholder:text-mut2" />
      </label>
    </form>
  )
}
