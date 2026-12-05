import type { Metadata } from 'next'
import Link from 'next/link'
import { fmtCurta, hojeSP } from '@nucleo/datas.ts'
import { criarSincTrello, situacaoTrello } from '@nucleo/sinc-trello.ts'
import { Captura } from '@/components/caixa/captura'
import { ItemDaCaixa } from '@/components/caixa/item'
import { SincronizarAgora } from '@/components/trello/sincronizar'
import { textoSituacao } from '@/components/trello/situacao'
import { leve } from '@/lib/cadastro'
import { dados, exigirSessao } from '@/lib/sessao'
import { trelloConfigurado } from '@/lib/trello'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Caixa de entrada' }

export default async function Caixa() {
  const d = await dados()
  const sinc = criarSincTrello((await exigirSessao()).rest)
  const [{ cadastro: cad, itens }, quadros, ultima] = await Promise.all([d.caixa(), sinc.quadros(), sinc.ultima()])
  const trello = situacaoTrello(ultima, quadros.some((q) => q.ativo))
  const hoje = d.hoje()
  const c = leve(cad)
  return (
    <div className="px-4 md:px-8 py-5 max-w-3xl">
      <h1 className="text-2xl font-bold text-fg2">Caixa de entrada</h1>
      <p className="text-mut text-sm">Tudo que chega e ainda não virou tarefa. Capture rápido aqui e trie depois. O Claude também pode mandar coisas para cá.</p>
      {trello && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3 text-[12.5px]">
          <span className={cn(trello.tom === 'erro' ? 'text-bad' : trello.tom === 'aviso' ? 'text-acc' : 'text-mut')}>
            <b className="font-semibold">Trello:</b> {textoSituacao(trello)}
            {trello.tom === 'erro' && <> <Link href="/ajustes" className="text-pri font-semibold">Ver em Ajustes</Link></>}
          </span>
          <SincronizarAgora desligado={!trelloConfigurado()} />
        </div>
      )}
      <div className="mt-4"><Captura cadastro={c} /></div>
      <h2 className="titulo-secao">Para triar<span className="contador">{itens.length}</span></h2>
      {itens.length ? (
        <ul className="space-y-2.5">
          {itens.map((i) => (
            <ItemDaCaixa key={i.id} item={i} cadastro={c} hoje={hoje} pessoa={cad.nomePessoa(i.pessoa_id)}
              quando={fmtCurta(hojeSP(new Date(i.criado_em)))} />
          ))}
        </ul>
      ) : <p className="vazio">Caixa vazia. Tudo triado.</p>}
    </div>
  )
}
