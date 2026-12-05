'use client'

import { useRef, useState, useTransition } from 'react'
import { Loader2, Plus, X } from 'lucide-react'
import { atalhosPrazo } from '@nucleo/datas.ts'
import { criarTarefa } from '@/app/(app)/acoes'
import type { CadastroLeve } from '@/lib/cadastro'
import { cn } from '@/lib/utils'

export type ValoresNovaTarefa = { titulo?: string; projeto?: string; cliente?: string | null; prazo?: string | null; pediu?: string | null; descricao?: string | null }

/** Formulário de nova tarefa (usado no diálogo e na caixa de entrada). */
export function FormTarefa({ cadastro, hoje, iniciais, onEnviar, rotuloEnviar = 'Criar tarefa', onCancelar }: {
  cadastro: CadastroLeve
  hoje: string
  iniciais?: ValoresNovaTarefa
  onEnviar: (v: Required<Pick<ValoresNovaTarefa, 'titulo' | 'projeto'>> & ValoresNovaTarefa) => Promise<{ ok: boolean; erro?: string }>
  rotuloEnviar?: string
  onCancelar?: () => void
}) {
  const [projeto, setProjeto] = useState(iniciais?.projeto ?? cadastro.projetos[0]?.id ?? '')
  const [prazo, setPrazo] = useState(iniciais?.prazo ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const clientes = cadastro.clientes.filter((c) => c.projeto_id === projeto)
  const pessoas = cadastro.pessoas.filter((p) => !p.projeto_id || p.projeto_id === projeto)

  return (
    <form className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        const v = {
          titulo: String(f.get('titulo') ?? ''),
          projeto,
          cliente: String(f.get('cliente') ?? '') || null,
          prazo: prazo || null,
          pediu: String(f.get('pediu') ?? '') || null,
          descricao: String(f.get('descricao') ?? '') || null,
        }
        setErro(null)
        iniciar(async () => {
          const r = await onEnviar(v)
          if (!r.ok) setErro(r.erro ?? 'Não deu para salvar.')
        })
      }}>
      <div>
        <label className="rotulo" htmlFor="nt-titulo">O que precisa ser feito</label>
        <input id="nt-titulo" name="titulo" required maxLength={200} defaultValue={iniciais?.titulo} className="campo" autoFocus
          placeholder="Ex.: Revisar orçamento do site" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="rotulo" htmlFor="nt-projeto">Projeto</label>
          <select id="nt-projeto" className="campo" value={projeto} onChange={(e) => setProjeto(e.target.value)}>
            {cadastro.projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="nt-cliente">Cliente</label>
          <select id="nt-cliente" name="cliente" className="campo" key={projeto}
            defaultValue={iniciais?.projeto === projeto ? iniciais?.cliente ?? '' : ''} disabled={!clientes.length}>
            <option value="">Geral do projeto</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="rotulo" htmlFor="nt-prazo">Prazo</label>
        <div className="flex flex-wrap items-center gap-1.5">
          <input id="nt-prazo" type="date" className="campo num !w-auto" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
          {atalhosPrazo(hoje).map((a) => (
            <button key={a.rotulo} type="button" className="chip" aria-pressed={prazo === a.data} onClick={() => setPrazo(a.data)}>{a.rotulo}</button>
          ))}
          {prazo && <button type="button" className="chip" onClick={() => setPrazo('')}>Sem prazo</button>}
        </div>
      </div>
      <div>
        <label className="rotulo" htmlFor="nt-pediu">Quem pediu</label>
        <input id="nt-pediu" name="pediu" list="nt-pessoas" className="campo" defaultValue={iniciais?.pediu ?? ''} placeholder="Nome (opcional)" />
        <datalist id="nt-pessoas">{pessoas.map((p) => <option key={p.id} value={p.nome} />)}</datalist>
      </div>
      <div>
        <label className="rotulo" htmlFor="nt-desc">Notas</label>
        <textarea id="nt-desc" name="descricao" className="campo" rows={3} defaultValue={iniciais?.descricao ?? ''} />
      </div>
      {erro && <p className="text-sm text-bad" role="alert">{erro}</p>}
      <div className="flex gap-2 justify-end">
        {onCancelar && <button type="button" className="btn btn-ghost" onClick={onCancelar}>Cancelar</button>}
        <button className="btn btn-pri" disabled={pendente}>
          {pendente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}{rotuloEnviar}
        </button>
      </div>
    </form>
  )
}

/** Botão "Nova tarefa" que abre o diálogo. */
export function NovaTarefa({ cadastro, hoje, projeto, className, compacto }: { cadastro: CadastroLeve; hoje: string; projeto?: string; className?: string; compacto?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [aberto, setAberto] = useState(false)
  const abrir = () => { setAberto(true); ref.current?.showModal() }
  const fechar = () => { ref.current?.close(); setAberto(false) }
  return (
    <>
      <button type="button" className={cn('btn btn-pri', className)} onClick={abrir}>
        <Plus className="size-4" aria-hidden />{compacto ? <span className="sr-only sm:not-sr-only">Nova tarefa</span> : 'Nova tarefa'}
      </button>
      <dialog ref={ref} onClose={() => setAberto(false)} aria-labelledby="nt-titulo-dialogo"
        className="m-0 mt-auto sm:m-auto w-full sm:max-w-lg max-w-none rounded-t-2xl sm:rounded-xl bg-bg text-fg border border-line p-0 backdrop:bg-black/50">
        <div className="p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center mb-3">
            <h2 id="nt-titulo-dialogo" className="text-base font-bold text-fg2">Nova tarefa</h2>
            <button type="button" className="icone-btn ml-auto -mr-2" onClick={fechar} aria-label="Fechar"><X className="size-5" aria-hidden /></button>
          </div>
          {aberto && (
            <FormTarefa cadastro={cadastro} hoje={hoje} iniciais={{ projeto }} onCancelar={fechar}
              onEnviar={async (v) => {
                const r = await criarTarefa(v)
                if (r.ok) fechar()
                return r
              }} />
          )}
        </div>
      </dialog>
    </>
  )
}
