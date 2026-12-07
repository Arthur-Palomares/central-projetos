'use client'

import { useMemo, useState, useTransition } from 'react'
import { Users } from 'lucide-react'
import { salvarConversaWhatsapp } from '@/app/(app)/acoes'
import type { CadastroLeve } from '@/lib/cadastro'

export type ConversaAjuste = {
  id: string
  nome: string
  grupo: boolean
  liberada: boolean
  projeto_id: string | null
  cliente_id: string | null
  pessoa_id: string | null
  avisar: boolean
  ultima: string | null
}

type Mudanca = Parameters<typeof salvarConversaWhatsapp>[1]

function Linha({ c, cadastro }: { c: ConversaAjuste; cadastro: CadastroLeve }) {
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const clientes = cadastro.clientes.filter((x) => x.projeto_id === c.projeto_id)
  const pessoas = cadastro.pessoas.filter((x) => !x.projeto_id || x.projeto_id === c.projeto_id)
  const salvar = (m: Mudanca) => {
    setErro(null)
    iniciar(async () => {
      const r = await salvarConversaWhatsapp(c.id, m)
      if (!r.ok) setErro(r.erro)
    })
  }
  const id = `wa-${c.id}`
  return (
    <li className="cartao p-3.5 space-y-3" aria-busy={pendente}>
      <div className="flex items-center gap-2 min-w-0">
        {c.grupo && <Users className="size-4 text-mut shrink-0" aria-label="Grupo" />}
        <span className="font-semibold text-fg2 min-w-0 break-words">{c.nome}</span>
        {c.liberada ? <span className="tag bg-ok-bg text-ok">entra na Central</span> : <span className="tag bg-hover text-mut">bloqueada</span>}
        {c.ultima && <span className="text-[12px] text-mut ml-auto shrink-0">{c.ultima}</span>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="rotulo" htmlFor={`${id}-proj`}>Projeto</label>
          <select id={`${id}-proj`} className="campo" value={c.projeto_id ?? ''} disabled={pendente}
            onChange={(e) => salvar({ projeto: e.target.value || null, liberada: e.target.value ? c.liberada : false })}>
            <option value="">Escolha…</option>
            {cadastro.projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor={`${id}-cli`}>Cliente</label>
          <select id={`${id}-cli`} className="campo" value={c.cliente_id ?? ''} disabled={pendente || !clientes.length}
            onChange={(e) => salvar({ cliente: e.target.value || null })}>
            <option value="">Geral do projeto</option>
            {clientes.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </div>
        {!c.grupo && (
          <div>
            <label className="rotulo" htmlFor={`${id}-pes`}>Pessoa</label>
            <select id={`${id}-pes`} className="campo" value={c.pessoa_id ?? ''} disabled={pendente || !c.projeto_id}
              onChange={(e) => salvar({ pessoa: e.target.value || null })}>
              <option value="">Ninguém</option>
              {pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
        <label className="flex items-center gap-2 min-h-11">
          <input type="checkbox" checked={c.liberada} disabled={pendente || (!c.liberada && !c.projeto_id)}
            onChange={(e) => salvar({ liberada: e.target.checked })} />
          Entra na Central
        </label>
        <label className="flex items-center gap-2 min-h-11">
          <input type="checkbox" checked={c.avisar} disabled={pendente} onChange={(e) => salvar({ avisar: e.target.checked })} />
          Avisar sem resposta (4 h)
        </label>
        {!c.liberada && !c.projeto_id && <span className="text-mut text-[12.5px]">Escolha o projeto para liberar.</span>}
      </div>
      {erro && <p role="alert" className="text-bad text-[12.5px]">{erro}</p>}
    </li>
  )
}

export function ConversasWhatsapp({ conversas, cadastro }: { conversas: ConversaAjuste[]; cadastro: CadastroLeve }) {
  const [busca, setBusca] = useState('')
  const [abertas, setAbertas] = useState(false)
  const liberadas = conversas.filter((c) => c.liberada)
  const outras = useMemo(() => {
    const t = busca.trim().toLowerCase()
    return conversas.filter((c) => !c.liberada && (!t || c.nome.toLowerCase().includes(t)))
  }, [conversas, busca])
  const nOutras = conversas.length - liberadas.length

  if (!conversas.length) {
    return <p className="text-mut text-[13px]">A ponte ainda não mandou a lista de conversas. Ela aparece aqui alguns minutos depois de você ler o QR.</p>
  }
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[13px] font-semibold text-fg2 mb-2">Liberadas ({liberadas.length})</h3>
        {liberadas.length
          ? <ul className="space-y-2">{liberadas.map((c) => <Linha key={c.id} c={c} cadastro={cadastro} />)}</ul>
          : <p className="text-mut text-[13px]">Nenhuma ainda. Escolha o projeto de uma conversa abaixo e marque &ldquo;Entra na Central&rdquo;.</p>}
      </div>
      <div>
        <button type="button" className="btn btn-sm" aria-expanded={abertas} onClick={() => setAbertas(!abertas)}>
          {abertas ? 'Esconder' : 'Mostrar'} as outras conversas ({nOutras})
        </button>
        {abertas && (
          <div className="mt-3 space-y-2">
            <label className="rotulo" htmlFor="wa-busca">Procurar conversa</label>
            <input id="wa-busca" className="campo" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome do contato ou do grupo" />
            <ul className="space-y-2">{outras.slice(0, 50).map((c) => <Linha key={c.id} c={c} cadastro={cadastro} />)}</ul>
            {outras.length > 50 && <p className="text-mut text-[12.5px]">Mostrando 50 de {outras.length}. Procure pelo nome.</p>}
          </div>
        )}
      </div>
    </div>
  )
}
