'use client'

import { useState, useTransition } from 'react'
import { ExternalLink, Plus, Trash2 } from 'lucide-react'
import type { QuadroConfig } from '@nucleo/tipos.ts'
import { quadrosDoTrello, removerQuadroTrello, salvarQuadroTrello } from '@/app/(app)/acoes'
import type { CadastroLeve } from '@/lib/cadastro'

type Salvar = Parameters<typeof salvarQuadroTrello>[0]

function Linha({ q, cadastro }: { q: QuadroConfig; cadastro: CadastroLeve }) {
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const clientes = cadastro.clientes.filter((c) => c.projeto_id === q.projeto_id)
  const salvar = (m: Partial<Salvar>) => {
    setErro(null)
    iniciar(async () => {
      const r = await salvarQuadroTrello({
        quadro_id: q.quadro_id, nome: q.nome, url: q.url, projeto: q.projeto_id, cliente: q.cliente_id, so_meus: q.so_meus, ativo: q.ativo, ...m,
      })
      if (!r.ok) setErro(r.erro)
    })
  }
  const id = `tq-${q.id}`
  return (
    <li className="cartao p-3.5 space-y-3" aria-busy={pendente}>
      <div className="flex items-center gap-2">
        <span className="font-semibold text-fg2 truncate">{q.nome}</span>
        {!q.ativo && <span className="tag bg-hover text-mut">pausado</span>}
        {q.url && (
          <a href={q.url} target="_blank" rel="noopener noreferrer" className="icone-btn ml-auto" aria-label={`Abrir ${q.nome} no Trello`}>
            <ExternalLink className="size-4" aria-hidden />
          </a>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="rotulo" htmlFor={`${id}-proj`}>Projeto</label>
          <select id={`${id}-proj`} className="campo" value={q.projeto_id} disabled={pendente}
            onChange={(e) => salvar({ projeto: e.target.value, cliente: null })}>
            {cadastro.projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor={`${id}-cli`}>Cliente</label>
          <select id={`${id}-cli`} className="campo" value={q.cliente_id ?? ''} disabled={pendente || !clientes.length}
            onChange={(e) => salvar({ cliente: e.target.value || null })}>
            <option value="">Geral do projeto</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
        <label className="flex items-center gap-2 min-h-11">
          <input type="checkbox" checked={q.so_meus} disabled={pendente} onChange={(e) => salvar({ so_meus: e.target.checked })} />
          Só cards atribuídos a mim
        </label>
        <label className="flex items-center gap-2 min-h-11">
          <input type="checkbox" checked={q.ativo} disabled={pendente} onChange={(e) => salvar({ ativo: e.target.checked })} />
          Sincronizar este quadro
        </label>
        <button type="button" className={confirmar ? 'btn btn-sm btn-perigo ml-auto' : 'btn btn-sm btn-ghost ml-auto'} disabled={pendente}
          onClick={() => {
            if (!confirmar) return setConfirmar(true)
            iniciar(async () => { const r = await removerQuadroTrello(q.id); if (!r.ok) setErro(r.erro) })
          }}
          onBlur={() => setConfirmar(false)}>
          <Trash2 className="size-4" aria-hidden />{confirmar ? 'Confirmar remoção' : 'Remover'}
        </button>
      </div>
      {erro && <p role="alert" className="text-bad text-[12.5px]">{erro}</p>}
    </li>
  )
}

function Adicionar({ cadastro, ja }: { cadastro: CadastroLeve; ja: Set<string> }) {
  const [aberto, setAberto] = useState(false)
  const [opcoes, setOpcoes] = useState<{ id: string; nome: string; url: string }[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const padrao = cadastro.projetos.find((p) => p.slug === 'iquattro')?.id ?? cadastro.projetos[0]?.id ?? ''
  const [quadro, setQuadro] = useState('')
  const [projeto, setProjeto] = useState(padrao)
  const [soMeus, setSoMeus] = useState(true)
  const livres = (opcoes ?? []).filter((o) => !ja.has(o.id))

  if (!aberto) {
    return (
      <button type="button" className="btn btn-sm" onClick={() => {
        setAberto(true)
        setErro(null)
        iniciar(async () => {
          const r = await quadrosDoTrello()
          if (!r.ok) return setErro(r.erro)
          setOpcoes(r.valor!)
          setQuadro(r.valor!.find((o) => !ja.has(o.id))?.id ?? '')
        })
      }}>
        <Plus className="size-4" aria-hidden />Adicionar quadro
      </button>
    )
  }
  return (
    <form className="cartao p-3.5 space-y-3" aria-busy={pendente}
      onSubmit={(e) => {
        e.preventDefault()
        const o = livres.find((x) => x.id === quadro)
        if (!o) return setErro('Escolha um quadro.')
        setErro(null)
        iniciar(async () => {
          const r = await salvarQuadroTrello({ quadro_id: o.id, nome: o.nome, url: o.url, projeto, so_meus: soMeus })
          if (!r.ok) return setErro(r.erro)
          setAberto(false)
          setOpcoes(null)
        })
      }}>
      <h3 className="font-semibold text-fg2 text-[14px]">Adicionar quadro do Trello</h3>
      {opcoes === null && !erro && <p className="text-mut text-[13px]" role="status">Lendo seus quadros no Trello…</p>}
      {opcoes && !livres.length && <p className="text-mut text-[13px]">Todos os quadros que você enxerga no Trello já estão aqui.</p>}
      {!!livres.length && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="rotulo" htmlFor="tq-novo">Quadro</label>
              <select id="tq-novo" className="campo" value={quadro} onChange={(e) => setQuadro(e.target.value)}>
                {livres.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
              </select>
            </div>
            <div>
              <label className="rotulo" htmlFor="tq-novo-proj">Projeto</label>
              <select id="tq-novo-proj" className="campo" value={projeto} onChange={(e) => setProjeto(e.target.value)}>
                {cadastro.projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 min-h-11 text-[13px]">
            <input type="checkbox" checked={soMeus} onChange={(e) => setSoMeus(e.target.checked)} />
            Só cards atribuídos a mim
          </label>
        </>
      )}
      {erro && <p role="alert" className="text-bad text-[12.5px]">{erro}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-sm btn-pri" disabled={pendente || !livres.length}>Adicionar</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setAberto(false); setOpcoes(null); setErro(null) }}>Cancelar</button>
      </div>
    </form>
  )
}

/** Quadros do Trello que entram na Central (Ajustes → Trello). */
export function QuadrosTrello({ quadros, cadastro, configurado }: { quadros: QuadroConfig[]; cadastro: CadastroLeve; configurado: boolean }) {
  const ja = new Set(quadros.map((q) => q.quadro_id))
  return (
    <div className="space-y-2.5">
      {quadros.length ? (
        <ul className="space-y-2.5">{quadros.map((q) => <Linha key={q.id} q={q} cadastro={cadastro} />)}</ul>
      ) : <p className="vazio">Nenhum quadro escolhido ainda.</p>}
      {configurado && <Adicionar cadastro={cadastro} ja={ja} />}
    </div>
  )
}
