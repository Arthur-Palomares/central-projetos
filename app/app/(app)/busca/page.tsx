import type { Metadata } from 'next'
import Link from 'next/link'
import { StatusTag } from '@/components/ui/status'
import { Prazo } from '@/components/ui/prazo'
import { dados } from '@/lib/sessao'

export const metadata: Metadata = { title: 'Busca' }

export default async function PaginaBusca({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams
  const d = await dados()
  const r = await d.buscar(q)
  const cad = r.cadastro
  const hoje = d.hoje()
  const total = r.tarefas.length + r.retornos.length + r.itens.length
  return (
    <div className="px-4 md:px-8 py-5 max-w-3xl">
      <h1 className="text-2xl font-bold text-fg2">Busca</h1>
      <p className="text-mut text-sm">{r.termo.length < 2 ? 'Digite pelo menos 2 letras.' : `${total} resultado${total === 1 ? '' : 's'} para “${r.termo}”.`}</p>

      {r.tarefas.length > 0 && (
        <section>
          <h2 className="titulo-secao">Tarefas<span className="contador">{r.tarefas.length}</span></h2>
          <ul className="divide-y divide-line border-y border-line">
            {r.tarefas.map((t) => {
              const p = cad.proj.get(t.projeto_id)
              return (
                <li key={t.id}>
                  <Link href={`/p/${p?.slug}?t=${t.id}`} className="flex items-center gap-2 py-2.5 px-1 min-h-12 hover:bg-hover">
                    <span className="size-2 rounded-full shrink-0" style={{ background: p?.cor }} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-fg2">{t.titulo}</span>
                      <span className="block text-[12px] text-mut truncate">{cad.alvo(t)}</span>
                    </span>
                    <StatusTag status={t.status} />
                    <Prazo prazo={t.prazo} hoje={hoje} concluida={t.status === 'concluida'} className="w-16 text-right" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {r.retornos.length > 0 && (
        <section>
          <h2 className="titulo-secao">Retornos<span className="contador">{r.retornos.length}</span></h2>
          <ul className="divide-y divide-line border-y border-line">
            {r.retornos.map((x) => (
              <li key={x.id}><Link href="/retornos" className="block py-2.5 px-1 hover:bg-hover">
                <span className="block text-fg2">{x.assunto}</span>
                <span className="block text-[12px] text-mut">{cad.alvo(x)} · {x.status === 'aberto' ? 'aberto' : 'resolvido'}</span>
              </Link></li>
            ))}
          </ul>
        </section>
      )}
      {r.itens.length > 0 && (
        <section>
          <h2 className="titulo-secao">Caixa de entrada<span className="contador">{r.itens.length}</span></h2>
          <ul className="divide-y divide-line border-y border-line">
            {r.itens.map((x) => (
              <li key={x.id}><Link href="/caixa" className="block py-2.5 px-1 hover:bg-hover truncate">{x.texto}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
