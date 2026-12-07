import type { Metadata } from 'next'
import { fmtCurta, hojeSP } from '@nucleo/datas.ts'
import { Captura } from '@/components/caixa/captura'
import { ItemDaCaixa } from '@/components/caixa/item'
import { leve } from '@/lib/cadastro'
import { dados } from '@/lib/sessao'

export const metadata: Metadata = { title: 'Caixa de entrada' }

export default async function Caixa() {
  const d = await dados()
  const { cadastro: cad, itens } = await d.caixa()
  const hoje = d.hoje()
  const c = leve(cad)
  return (
    <div className="px-4 md:px-8 py-5 max-w-3xl">
      <h1 className="text-2xl font-bold text-fg2">Caixa de entrada</h1>
      <p className="text-mut text-sm">Tudo que chega e ainda não virou tarefa. Capture rápido aqui e trie depois. O Claude também pode mandar coisas para cá.</p>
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
