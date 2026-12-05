import { Suspense } from 'react'
import { BarChart3, FileText, Inbox, LogOut, Reply, Settings, Sun } from 'lucide-react'
import { sair } from '@/app/login/acoes'
import { Sigla } from '@/components/ui/sigla'
import { Busca } from './busca'
import { NavLink } from './nav-link'
import { ThemeToggle } from './theme-toggle'

export type DadosNav = {
  projetos: { slug: string; nome: string; sigla: string; cor: string; abertas: number }[]
  caixa: number
  retornos: number
  demo: boolean
}

function Contador({ n, tom }: { n: number; tom: 'acc' | 'bad' | 'mut' }) {
  if (!n) return null
  const cls = tom === 'acc' ? 'bg-acc-bg text-acc' : tom === 'bad' ? 'bg-bad-bg text-bad' : 'text-mut'
  return <span className={`ml-auto num text-[11px] px-1.5 rounded ${cls}`}>{n}</span>
}

export function Sidebar({ nav }: { nav: DadosNav }) {
  return (
    <aside className="hidden md:flex flex-col w-[232px] shrink-0 h-dvh sticky top-0 bg-side border-r border-line px-2 py-3 gap-0.5">
      <div className="flex items-center gap-2 px-2 pb-3">
        <span className="grid place-items-center size-7 rounded-md bg-pri text-white text-sm font-bold">C</span>
        <span className="font-bold text-fg2">Central</span>
        {nav.demo && <span className="tag bg-acc-bg text-acc ml-1">demo</span>}
        <ThemeToggle className="icone-btn ml-auto !size-8" />
      </div>
      <Suspense><Busca className="mb-2 px-0.5" /></Suspense>
      <NavLink href="/"><Sun className="size-4 text-mut" aria-hidden />Hoje</NavLink>
      <NavLink href="/caixa"><Inbox className="size-4 text-mut" aria-hidden />Caixa de entrada<Contador n={nav.caixa} tom="acc" /></NavLink>
      <NavLink href="/retornos"><Reply className="size-4 text-mut" aria-hidden />Retornos<Contador n={nav.retornos} tom="bad" /></NavLink>
      <NavLink href="/relatorios"><FileText className="size-4 text-mut" aria-hidden />Relatórios</NavLink>
      <span className="flex items-center gap-2.5 px-2.5 min-h-9 text-[13.5px] text-mut2" title="Chega na etapa 3">
        <BarChart3 className="size-4" aria-hidden />Campanhas<span className="ml-auto text-[10.5px]">etapa 3</span>
      </span>
      <p className="text-[11px] font-semibold text-mut px-2.5 mt-4 mb-1">Projetos</p>
      {nav.projetos.map((p) => (
        <NavLink key={p.slug} href={`/p/${p.slug}`}>
          <Sigla sigla={p.sigla} cor={p.cor} />
          <span className="truncate">{p.nome}</span>
          <Contador n={p.abertas} tom="mut" />
        </NavLink>
      ))}
      <NavLink href="/ajustes" className="mt-auto"><Settings className="size-4 text-mut" aria-hidden />Ajustes</NavLink>
      <form action={sair}>
        <button className="flex items-center gap-2.5 px-2.5 min-h-9 w-full rounded-md text-[13px] text-mut hover:bg-hover hover:text-fg">
          <LogOut className="size-4" aria-hidden />Sair
        </button>
      </form>
    </aside>
  )
}
