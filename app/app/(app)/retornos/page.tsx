import type { Metadata } from 'next'
import Link from 'next/link'
import { diasEntre, fmtDM, hojeSP } from '@nucleo/datas.ts'
import { respostaPronta } from '@nucleo/textos.ts'
import type { Retorno, TipoRetorno } from '@nucleo/tipos.ts'
import { ItemRetorno } from '@/components/retornos/item'
import { RegistrarRetorno } from '@/components/retornos/registrar'
import { Kpi } from '@/components/ui/kpi'
import { leve } from '@/lib/cadastro'
import { dados } from '@/lib/sessao'

export const metadata: Metadata = { title: 'Retornos' }

const ordenar = (rs: Retorno[]) =>
  rs.sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') || a.criado_em.localeCompare(b.criado_em))

export default async function Retornos({ searchParams }: { searchParams: Promise<{ aba?: string; resolvidos?: string }> }) {
  const q = await searchParams
  const aba: TipoRetorno = q.aba === 'sem_resposta' ? 'sem_resposta' : 'prometido'
  const d = await dados()
  const { cadastro: cad, retornos } = await d.retornos({ todos: true })
  const hoje = d.hoje()
  const abertos = ordenar(retornos.filter((r) => r.status === 'aberto'))
  const prometidos = abertos.filter((r) => r.tipo === 'prometido')
  const esperando = abertos.filter((r) => r.tipo === 'sem_resposta')
  const daAba = aba === 'prometido' ? prometidos : esperando
  const resolvidos = retornos
    .filter((r) => r.status === 'resolvido' && r.tipo === aba)
    .sort((a, b) => String(b.resolvido_em ?? '').localeCompare(String(a.resolvido_em ?? '')))
    .slice(0, 15)
  const maisAntigo = abertos.reduce((m, r) => Math.max(m, diasEntre(hojeSP(new Date(r.criado_em)), hoje)), 0)

  const item = (r: Retorno) => {
    const p = cad.proj.get(r.projeto_id)!
    const pessoa = cad.nomePessoa(r.pessoa_id)
    return (
      <ItemRetorno key={r.id} r={r} pessoa={pessoa} projeto={{ id: p.id, nome: p.nome, cor: p.cor }}
        cliente={r.cliente_id ? cad.cli.get(r.cliente_id)?.nome ?? null : null}
        desde={fmtDM(hojeSP(new Date(r.criado_em)))} hoje={hoje} resposta={respostaPronta(r, pessoa)} />
    )
  }

  return (
    <div className="px-4 md:px-8 py-5 max-w-4xl">
      <h1 className="text-2xl font-bold text-fg2">Retornos pendentes</h1>
      <p className="text-mut text-sm">O que você ficou de trazer e quem está esperando resposta sua.</p>

      <div className="grid grid-cols-3 gap-2 mt-4">
        <Kpi rotulo="Você prometeu" valor={prometidos.length} tom={prometidos.length ? 'acc' : undefined} />
        <Kpi rotulo="Sem resposta sua" valor={esperando.length} tom={esperando.length ? 'bad' : undefined} />
        <Kpi rotulo="Mais antigo" valor={`${maisAntigo}d`} />
      </div>

      <nav aria-label="Tipo de retorno" className="flex gap-1.5 mt-5">
        <Link href="/retornos" className="chip" aria-current={aba === 'prometido' ? 'page' : undefined}>
          Eu prometi <span className="num">{prometidos.length}</span>
        </Link>
        <Link href="/retornos?aba=sem_resposta" className="chip" aria-current={aba === 'sem_resposta' ? 'page' : undefined}>
          Estão me esperando <span className="num">{esperando.length}</span>
        </Link>
      </nav>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-x-8 gap-y-4 mt-2">
        <section>
          <h2 className="titulo-secao">Abertos<span className="contador">{daAba.length}</span></h2>
          {daAba.length ? <ul className="border-t border-line">{daAba.map(item)}</ul> : (
            <p className="vazio">{aba === 'prometido' ? 'Nenhuma promessa em aberto.' : 'Ninguém esperando resposta sua.'}</p>
          )}
          {resolvidos.length > 0 && (
            q.resolvidos ? (
              <>
                <h2 className="titulo-secao">Resolvidos recentes<span className="contador">{resolvidos.length}</span>
                  <Link className="btn btn-sm btn-ghost ml-auto" href={`/retornos${aba === 'sem_resposta' ? '?aba=sem_resposta' : ''}`}>Esconder</Link>
                </h2>
                <ul className="border-t border-line">{resolvidos.map(item)}</ul>
              </>
            ) : (
              <Link className="btn btn-sm btn-ghost mt-3" href={`/retornos?${aba === 'sem_resposta' ? 'aba=sem_resposta&' : ''}resolvidos=1`}>
                Ver resolvidos ({resolvidos.length})
              </Link>
            )
          )}
        </section>
        <aside className="lg:mt-[22px]">
          <RegistrarRetorno key={aba} cadastro={leve(cad)} hoje={hoje} tipo={aba} />
        </aside>
      </div>
    </div>
  )
}
