'use client'

import { useState, useTransition } from 'react'
import { ExternalLink, ListPlus, Reply, Trash2 } from 'lucide-react'
import { ROTULO_ORIGEM, rotuloFechado, type ItemCaixa } from '@nucleo/tipos.ts'
import { classificarItem } from '@/app/(app)/acoes'
import { FormTarefa } from '@/components/tarefas/nova-tarefa'
import type { CadastroLeve } from '@/lib/cadastro'

/** Um item da caixa: virar tarefa (formulário já preenchido), virar retorno ou descartar. */
export function ItemDaCaixa({ item, cadastro, hoje, pessoa, quando }: { item: ItemCaixa; cadastro: CadastroLeve; hoje: string; pessoa: string | null; quando: string }) {
  const [modo, setModo] = useState<'nada' | 'tarefa' | 'retorno'>('nada')
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const p = cadastro.projetos.find((x) => x.id === item.projeto_id)
  const [projetoRet, setProjetoRet] = useState(item.projeto_id ?? cadastro.projetos[0]?.id ?? '')
  const primeira = item.texto.split('\n')[0].trim()
  const fechado = rotuloFechado(item.origem_dados)

  return (
    <li className="cartao p-3.5">
      <p className="whitespace-pre-wrap text-fg2 text-[14px]">{item.texto}</p>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-mut mt-1">
        <span>{[pessoa, p ? p.nome : 'sem projeto', ROTULO_ORIGEM[item.origem], quando].filter(Boolean).join(' · ')}</span>
        {item.origem_url && (
          <a href={item.origem_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-pri font-semibold">
            {item.origem === 'trello' ? 'Abrir no Trello' : 'Abrir origem'}<ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
        {fechado && <span className="tag bg-acc-bg text-acc first-letter:uppercase">{fechado}</span>}
      </p>

      {modo === 'nada' && (
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          <button type="button" className="btn btn-sm btn-pri" onClick={() => setModo('tarefa')}><ListPlus className="size-4" aria-hidden />Virar tarefa</button>
          <button type="button" className="btn btn-sm" onClick={() => setModo('retorno')}><Reply className="size-4" aria-hidden />Virar retorno</button>
          <button type="button" className="btn btn-sm btn-ghost" disabled={pendente}
            onClick={() => iniciar(async () => { const r = await classificarItem(item.id, 'descartar'); if (!r.ok) setErro(r.erro) })}>
            <Trash2 className="size-4" aria-hidden />Descartar
          </button>
        </div>
      )}

      {modo === 'tarefa' && (
        <div className="mt-3 pt-3 border-t border-line">
          <FormTarefa cadastro={cadastro} hoje={hoje} rotuloEnviar="Criar tarefa" onCancelar={() => setModo('nada')}
            iniciais={{ titulo: primeira.slice(0, 200), projeto: item.projeto_id ?? undefined, cliente: item.cliente_id, pediu: pessoa, prazo: item.origem_dados?.prazo ?? null }}
            onEnviar={(v) => classificarItem(item.id, 'tarefa', v)} />
        </div>
      )}

      {modo === 'retorno' && (
        <form className="mt-3 pt-3 border-t border-line space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            setErro(null)
            iniciar(async () => {
              const r = await classificarItem(item.id, 'retorno', {
                tipo: String(f.get('tipo')), assunto: String(f.get('assunto') ?? ''), projeto: projetoRet,
                pessoa: String(f.get('pessoa') ?? '') || null, prazo: String(f.get('prazo') ?? '') || null,
              })
              if (!r.ok) setErro(r.erro)
            })
          }}>
          <fieldset className="flex flex-wrap gap-3 text-[13px]">
            <legend className="rotulo">Tipo</legend>
            <label className="flex items-center gap-2 min-h-11"><input type="radio" name="tipo" value="sem_resposta" defaultChecked />Estão me esperando</label>
            <label className="flex items-center gap-2 min-h-11"><input type="radio" name="tipo" value="prometido" />Eu prometi</label>
          </fieldset>
          <div>
            <label className="rotulo" htmlFor={`ret-ass-${item.id}`}>Assunto</label>
            <input id={`ret-ass-${item.id}`} name="assunto" className="campo" defaultValue={primeira.slice(0, 300)} required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="rotulo" htmlFor={`ret-proj-${item.id}`}>Projeto</label>
              <select id={`ret-proj-${item.id}`} className="campo" value={projetoRet} onChange={(e) => setProjetoRet(e.target.value)}>
                {cadastro.projetos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
              </select>
            </div>
            <div>
              <label className="rotulo" htmlFor={`ret-pes-${item.id}`}>Pessoa</label>
              <input id={`ret-pes-${item.id}`} name="pessoa" className="campo" defaultValue={pessoa ?? ''} />
            </div>
            <div>
              <label className="rotulo" htmlFor={`ret-prazo-${item.id}`}>Prazo</label>
              <input id={`ret-prazo-${item.id}`} name="prazo" type="date" className="campo num" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn btn-ghost" onClick={() => setModo('nada')}>Cancelar</button>
            <button className="btn btn-pri" disabled={pendente}><Reply className="size-4" aria-hidden />Criar retorno</button>
          </div>
        </form>
      )}
      {erro && <p className="text-sm text-bad mt-2" role="alert">{erro}</p>}
    </li>
  )
}
