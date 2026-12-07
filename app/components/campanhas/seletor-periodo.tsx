'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarRange } from 'lucide-react'
import type { Atalho } from './periodo'

/** Atalhos, período personalizado e a chave de comparação. Tudo vai na URL. */
export function SeletorPeriodo({ atalhos, de, ate, atalho, comparar, hrefCom, max }: {
  atalhos: Atalho[]
  de: string
  ate: string
  atalho: string | null
  comparar: boolean
  /** Monta o link mudando de/ate/cmp e mantendo o resto. */
  hrefCom: Record<string, string>
  max: string
}) {
  const router = useRouter()
  const [aberto, setAberto] = useState(atalho == null)
  const [ini, setIni] = useState(de)
  const [fim, setFim] = useState(ate)
  const [cmp, setCmp] = useState(comparar)
  const link = (m: Record<string, string | null>) => {
    const u = new URLSearchParams(hrefCom)
    for (const [k, v] of Object.entries(m)) {
      if (v == null) u.delete(k)
      else u.set(k, v)
    }
    const s = u.toString()
    return s ? `/campanhas?${s}` : '/campanhas'
  }
  const invalido = !ini || !fim || ini > fim || fim > max
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <nav aria-label="Período" className="flex flex-wrap gap-1.5">
          {atalhos.map((a) => (
            <Link key={a.chave} href={link({ de: a.de, ate: a.ate })} className="chip" aria-current={a.chave === atalho ? 'page' : undefined}
              onClick={() => setAberto(false)}>
              {a.rotulo}
            </Link>
          ))}
          <button type="button" className="chip" aria-pressed={aberto || atalho == null} aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
            <CalendarRange className="size-4" aria-hidden />Personalizado
          </button>
        </nav>
        <label className="flex items-center gap-2 min-h-9 px-1 text-[13px] ml-auto cursor-pointer">
          <input type="checkbox" checked={cmp} onChange={(e) => { setCmp(e.target.checked); router.push(link({ cmp: e.target.checked ? null : '0' })) }} />
          Comparar com o período anterior
        </label>
      </div>
      {aberto && (
        <form className="cartao flex flex-wrap items-end gap-3 p-3"
          onSubmit={(e) => { e.preventDefault(); if (!invalido) router.push(link({ de: ini, ate: fim })) }}>
          <div>
            <label className="rotulo" htmlFor="per-de">De</label>
            <input id="per-de" type="date" className="campo" value={ini} max={max} onChange={(e) => setIni(e.target.value)} />
          </div>
          <div>
            <label className="rotulo" htmlFor="per-ate">Até</label>
            <input id="per-ate" type="date" className="campo" value={fim} max={max} onChange={(e) => setFim(e.target.value)} />
          </div>
          <button className="btn btn-pri" disabled={invalido}>Aplicar</button>
          {invalido && <p className="text-[12.5px] text-acc basis-full">O início precisa ser antes do fim, e o fim no máximo hoje.</p>}
        </form>
      )}
    </div>
  )
}
