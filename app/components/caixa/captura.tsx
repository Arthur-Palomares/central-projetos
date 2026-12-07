'use client'

import { useState, useTransition } from 'react'
import { Inbox, ListPlus, Loader2, Reply } from 'lucide-react'
import { ORIGENS, ROTULO_ORIGEM } from '@nucleo/tipos.ts'
import { capturar, classificarItem } from '@/app/(app)/acoes'
import type { CadastroLeve } from '@/lib/cadastro'
import { Ditado } from './ditado'

/** Captura rápida: digite ou dite; manda para a caixa, ou já vira tarefa/retorno. */
export function Captura({ cadastro }: { cadastro: CadastroLeve }) {
  const [texto, setTexto] = useState('')
  const [projeto, setProjeto] = useState('')
  const [pessoa, setPessoa] = useState('')
  const [origem, setOrigem] = useState('whatsapp')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const pessoas = cadastro.pessoas.filter((p) => !projeto || p.projeto_id === projeto)

  function enviar(destino: 'caixa' | 'tarefa' | 'retorno') {
    setErro(null)
    setAviso(null)
    if (destino !== 'caixa' && !projeto) { setErro('Escolha o projeto para já virar tarefa ou retorno.'); return }
    iniciar(async () => {
      const r = await capturar({ texto, projeto: projeto || null, pessoa: pessoa || null, origem })
      if (!r.ok) { setErro(r.erro); return }
      if (destino !== 'caixa' && r.valor) {
        const c = await classificarItem(r.valor, destino)
        if (!c.ok) { setErro(`Ficou na caixa: ${c.erro}`); setTexto(''); return }
      }
      setTexto('')
      setAviso(destino === 'caixa' ? 'Mandado para a caixa.' : destino === 'tarefa' ? 'Virou tarefa.' : 'Virou retorno.')
    })
  }

  return (
    <form className="cartao p-4 space-y-3" onSubmit={(e) => { e.preventDefault(); enviar('caixa') }}>
      <h2 className="text-[13px] font-bold text-fg2">Captura rápida</h2>
      <label className="sr-only" htmlFor="cx-texto">Texto</label>
      <textarea id="cx-texto" className="campo" rows={3} value={texto} required maxLength={5000}
        onChange={(e) => setTexto(e.target.value)} placeholder="Cole a mensagem do WhatsApp, escreva ou dite a demanda…" />
      <Ditado onTexto={(t) => { setTexto((x) => (x ? `${x} ${t}` : t)); setOrigem('audio') }} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="rotulo" htmlFor="cx-projeto">Projeto</label>
          <select id="cx-projeto" className="campo" value={projeto} onChange={(e) => setProjeto(e.target.value)}>
            <option value="">Sem projeto (decido depois)</option>
            {cadastro.projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="cx-pessoa">Quem pediu</label>
          <input id="cx-pessoa" className="campo" list="cx-pessoas" value={pessoa} onChange={(e) => setPessoa(e.target.value)} placeholder="Nome" disabled={!projeto} />
          <datalist id="cx-pessoas">{pessoas.map((p) => <option key={p.id} value={p.nome} />)}</datalist>
        </div>
        <div>
          <label className="rotulo" htmlFor="cx-origem">Origem</label>
          <select id="cx-origem" className="campo" value={origem} onChange={(e) => setOrigem(e.target.value)}>
            {ORIGENS.filter((o) => o !== 'claude').map((o) => <option key={o} value={o}>{ROTULO_ORIGEM[o]}</option>)}
          </select>
        </div>
      </div>
      {erro && <p className="text-sm text-bad" role="alert">{erro}</p>}
      {aviso && <p className="text-sm text-ok" role="status">{aviso}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-pri" disabled={pendente || !texto.trim()}>
          {pendente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Inbox className="size-4" aria-hidden />}Mandar para a caixa
        </button>
        <button type="button" className="btn" disabled={pendente || !texto.trim()} onClick={() => enviar('tarefa')}>
          <ListPlus className="size-4" aria-hidden />Já virar tarefa
        </button>
        <button type="button" className="btn" disabled={pendente || !texto.trim()} onClick={() => enviar('retorno')}>
          <Reply className="size-4" aria-hidden />É um retorno que devo
        </button>
      </div>
    </form>
  )
}
