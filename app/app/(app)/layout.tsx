import { Suspense } from 'react'
import Link from 'next/link'
import { Settings } from 'lucide-react'
import { BottomNav } from '@/components/shell/bottom-nav'
import { Busca } from '@/components/shell/busca'
import { Sidebar, type DadosNav } from '@/components/shell/sidebar'
import { ThemeToggle } from '@/components/shell/theme-toggle'
import { sair } from '@/app/login/acoes'
import { dados, ehDono, exigirSessao } from '@/lib/sessao'

async function carregarNav(): Promise<DadosNav> {
  const s = await exigirSessao()
  const d = await dados()
  const [cad, carga, caixa] = await Promise.all([
    d.cadastro(),
    s.rest.get<{ id: string; abertas: number; retornos_abertos: number }>('v_carga_projeto', { select: 'id,abertas,retornos_abertos' }),
    s.rest.get('caixa_entrada', { select: 'id', status: 'eq.nova' }),
  ])
  const porId = new Map(carga.map((c) => [c.id, c]))
  return {
    projetos: cad.projetos.map((p) => ({ slug: p.slug, nome: p.nome, sigla: p.sigla, cor: p.cor, abertas: porId.get(p.id)?.abertas ?? 0 })),
    caixa: caixa.length,
    retornos: carga.reduce((t, c) => t + c.retornos_abertos, 0),
    demo: s.demo,
  }
}

function AguardandoLiberacao({ userId, email }: { userId: string; email: string | null }) {
  return (
    <main className="min-h-dvh grid place-items-center p-5">
      <div className="cartao p-5 max-w-md space-y-3">
        <h1 className="text-lg font-bold text-fg2">Login feito, falta liberar</h1>
        <p className="text-sm">
          Você entrou como <b>{email ?? 'sem e-mail'}</b>, mas este usuário ainda não é o dono da Central.
          Peça ao Claude para cadastrar este login como dono.
        </p>
        <p className="text-xs text-mut">Identificador do login: <code className="num select-all">{userId}</code></p>
        <form action={sair}><button className="btn">Sair</button></form>
      </div>
    </main>
  )
}

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const s = await exigirSessao()
  if (!(await ehDono())) return <AguardandoLiberacao userId={s.userId} email={s.email} />
  const nav = await carregarNav()
  return (
    <div className="flex min-h-dvh">
      <Sidebar nav={nav} />
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="md:hidden sticky top-0 z-20 flex items-center gap-1 px-3 h-14 bg-bg/95 backdrop-blur border-b border-line pt-[env(safe-area-inset-top)]">
          <span className="grid place-items-center size-7 rounded-md bg-pri text-white text-sm font-bold">C</span>
          <Suspense><Busca className="flex-1 mx-2" /></Suspense>
          <ThemeToggle />
          <Link href="/ajustes" className="icone-btn" aria-label="Ajustes"><Settings className="size-5" aria-hidden /></Link>
        </header>
        <main className="flex-1 min-w-0 pb-24 md:pb-10">{children}</main>
      </div>
      <BottomNav contadores={{ caixa: nav.caixa, retornos: nav.retornos }} />
    </div>
  )
}
