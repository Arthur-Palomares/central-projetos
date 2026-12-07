import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { dados, exigirSessao } from '@/lib/sessao'

export const metadata: Metadata = { title: 'Projetos' }

export default async function Projetos() {
  const s = await exigirSessao()
  const [cad, carga] = await Promise.all([
    (await dados()).cadastro(),
    s.rest.get<{ id: string; abertas: number; atrasadas: number }>('v_carga_projeto', { select: 'id,abertas,atrasadas' }),
  ])
  const porId = new Map(carga.map((c) => [c.id, c]))
  return (
    <div className="px-4 md:px-8 py-5 max-w-2xl">
      <h1 className="text-2xl font-bold text-fg2 mb-4">Projetos</h1>
      <ul className="divide-y divide-line border-y border-line">
        {cad.projetos.map((p) => {
          const c = porId.get(p.id)
          return (
            <li key={p.id}>
              <Link href={`/p/${p.slug}`} className="flex items-center gap-3 py-3 px-1 min-h-16 hover:bg-hover">
                <span className="grid place-items-center size-9 rounded-lg text-white text-xs font-bold shrink-0" style={{ background: p.cor }} aria-hidden>{p.sigla}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-fg2">{p.nome}</span>
                  <span className="block text-[12.5px] text-mut truncate">{p.descricao}</span>
                </span>
                <span className="text-right">
                  <span className="block num text-fg2">{c?.abertas ?? 0}</span>
                  {!!c?.atrasadas && <span className="block text-[11px] text-bad">{c.atrasadas} atrasada{c.atrasadas > 1 ? 's' : ''}</span>}
                </span>
                <ChevronRight className="size-4 text-mut" aria-hidden />
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
