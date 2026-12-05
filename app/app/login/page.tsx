import type { Metadata } from 'next'
import { FormLogin } from './form-login'

export const metadata: Metadata = { title: 'Entrar' }

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams
  return (
    <main className="min-h-dvh grid place-items-center p-5">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-6">
          <span className="grid place-items-center size-10 rounded-lg bg-pri text-white font-bold">C</span>
          <div>
            <h1 className="text-xl font-bold text-fg2 leading-tight">Central</h1>
            <p className="text-sm text-mut">Demandas, retornos e relatórios dos 4 projetos.</p>
          </div>
        </div>
        <FormLogin volta={q.volta ?? '/'} erroLink={q.erro === 'link'} />
      </div>
    </main>
  )
}
