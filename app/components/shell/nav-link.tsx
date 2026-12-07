'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

export function ativo(caminho: string, href: string) {
  return href === '/' ? caminho === '/' : caminho === href || caminho.startsWith(`${href}/`)
}

export function NavLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  const caminho = usePathname()
  const on = ativo(caminho, href)
  return (
    <Link
      href={href}
      aria-current={on ? 'page' : undefined}
      className={cn(
        'flex items-center gap-2.5 px-2.5 min-h-9 rounded-md text-[13.5px] text-fg hover:bg-hover transition-colors',
        on && 'bg-hover text-fg2 font-semibold',
        className,
      )}
    >
      {children}
    </Link>
  )
}
