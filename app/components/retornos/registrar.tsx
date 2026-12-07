'use client'

import { useState, useTransition } from 'react'
import { Loader2, Plus } from 'lucide-react'
import { atalhosPrazo } from '@nucleo/datas.ts'
import type { TipoRetorno } from '@nucleo/tipos.ts'
import { criarRetorno } from '@/app/(app)/acoes'
import type { CadastroLeve } from '@/lib/cadastro'

export function RegistrarRetorno({ cadastro, hoje, tipo }: { cadastro: CadastroLeve; hoje: string; tipo: TipoRetorno }) {
  const [projeto, setProjeto] = useState(cadastro.projetos[0]?.id ?? '')
  const [prazo, setPrazo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const clientes = cadastro.clientes.filter((c) => c.projeto_id === projeto)
  const pessoas = cadastro.pessoas.filter((p) => !p.projeto_id || p.projeto_id === projeto)
  return (
    <form className="cartao p-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const form = e.currentTarget
        const f = new FormData(form)
        setErro(null)
        iniciar(async () => {
          const r = await criarRetorno({
            tipo, projeto, assunto: String(f.get('assunto') ?? ''), pessoa: String(f.get('pessoa') ?? '') || null,
            cliente: String(f.get('cliente') ?? '') || null, prazo: prazo || null,
          })
          if (!r.ok) setErro(r.erro)
          else { form.reset(); setPrazo('') }
        })
      }}>
      <h2 className="text-[13px] font-bold text-fg2">Registrar retorno</h2>
      <div>
        <label className="rotulo" htmlFor="rr-assunto">{tipo === 'prometido' ? 'O que você ficou de trazer' : 'O que perguntaram ou pediram'}</label>
        <input id="rr-assunto" name="assunto" className="campo" required maxLength={300} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="rotulo" htmlFor="rr-pessoa">{tipo === 'prometido' ? 'Para quem' : 'Quem está esperando'}</label>
          <input id="rr-pessoa" name="pessoa" list="rr-pessoas" className="campo" placeholder="Nome" />
          <datalist id="rr-pessoas">{pessoas.map((p) => <option key={p.id} value={p.nome} />)}</datalist>
        </div>
        <div>
          <label className="rotulo" htmlFor="rr-projeto">Projeto</label>
          <select id="rr-projeto" className="campo" value={projeto} onChange={(e) => setProjeto(e.target.value)}>
            {cadastro.projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="rr-cliente">Cliente</label>
          <select id="rr-cliente" name="cliente" className="campo" key={projeto} disabled={!clientes.length}>
            <option value="">Geral do projeto</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="rotulo" htmlFor="rr-prazo">Prazo</label>
        <div className="flex flex-wrap items-center gap-1.5">
          <input id="rr-prazo" type="date" className="campo num !w-auto" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
          {atalhosPrazo(hoje).slice(0, 3).map((a) => (
            <button key={a.rotulo} type="button" className="chip" aria-pressed={prazo === a.data} onClick={() => setPrazo(a.data)}>{a.rotulo}</button>
          ))}
        </div>
      </div>
      {erro && <p className="text-sm text-bad" role="alert">{erro}</p>}
      <button className="btn btn-pri" disabled={pendente}>
        {pendente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}Registrar
      </button>
    </form>
  )
}
