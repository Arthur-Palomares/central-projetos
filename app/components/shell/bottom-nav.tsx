'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, FileText, FolderKanban, Inbox, Reply, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ativo } from './nav-link'

const ITENS = [
  { href: '/', rotulo: 'Hoje', Icone: Sun },
  { href: '/projetos', rotulo: 'Projetos', Icone: FolderKanban },
  { href: '/caixa', rotulo: 'Caixa', Icone: Inbox },
  { href: '/retornos', rotulo: 'Retornos', Icone: Reply },
  { href: '/campanhas', rotulo: 'Campanhas', Icone: BarChart3 },
  { href: '/relatorios', rotulo: 'Relatórios', Icone: FileText },
]

export function BottomNav({ contadores }: { contadores: { caixa: number; retornos: number } }) {
  const caminho = usePathname()
  return (
    <nav aria-label="Navegação principal"
      className="md:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-line bg-side pb-[env(safe-area-inset-bottom)]">
      {ITENS.map(({ href, rotulo, Icone }) => {
        const on = ativo(caminho, href) || (href === '/projetos' && caminho.startsWith('/p/'))
        const n = href === '/caixa' ? contadores.caixa : href === '/retornos' ? contadores.retornos : 0
        return (
          <Link key={href} href={href} aria-current={on ? 'page' : undefined}
            className={cn('relative flex flex-col items-center justify-center gap-0.5 min-h-14 text-[10.5px] text-mut', on && 'text-pri font-semibold')}>
            <Icone className="size-5" aria-hidden />
            {rotulo}
            {n > 0 && (
              <span className="absolute top-1.5 left-[calc(50%+6px)] min-w-4 h-4 px-1 rounded-full bg-acc text-[10px] leading-4 text-black font-semibold num">{n}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
