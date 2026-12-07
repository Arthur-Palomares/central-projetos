'use client'

import { useState, useTransition } from 'react'
import { salvarContaAnuncio } from '@/app/(app)/acoes'

export type ContaAjuste = {
  id: string
  nome: string
  plataforma: string
  onde: string
  ativo: boolean
  principal: string[]
  rotulo: string
  coletado: string
  tipos: { tipo: string; rotulo: string }[]
}

function Conta({ c }: { c: ContaAjuste }) {
  const [principal, setPrincipal] = useState<string[]>(c.principal)
  const [rotulo, setRotulo] = useState(c.rotulo)
  const [erro, setErro] = useState<string | null>(null)
  const [salvo, setSalvo] = useState(false)
  const [pendente, iniciar] = useTransition()
  const mudou = rotulo.trim() !== c.rotulo || principal.slice().sort().join() !== c.principal.slice().sort().join()
  const salvar = (m: Parameters<typeof salvarContaAnuncio>[1]) => {
    setErro(null)
    setSalvo(false)
    iniciar(async () => {
      const r = await salvarContaAnuncio(c.id, m)
      if (!r.ok) setErro(r.erro)
      else setSalvo(true)
    })
  }
  const id = `ca-${c.id}`
  return (
    <li className="cartao p-3.5 space-y-3" aria-busy={pendente}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-fg2">{c.nome}</span>
        <span className="tag bg-hover text-mut">{c.plataforma}</span>
        {!c.ativo && <span className="tag bg-hover text-mut">desligada</span>}
        <span className="basis-full text-[12.5px] text-mut">{c.onde} · {c.coletado}</span>
      </div>

      <fieldset>
        <legend className="rotulo">Resultado principal (entra no custo por resultado)</legend>
        {c.tipos.length ? (
          <div className="flex flex-wrap gap-x-4">
            {c.tipos.map((t) => (
              <label key={t.tipo} className="flex items-center gap-2 min-h-11 text-[13px]">
                <input type="checkbox" checked={principal.includes(t.tipo)} disabled={pendente}
                  onChange={(e) => setPrincipal((p) => (e.target.checked ? [...p, t.tipo] : p.filter((x) => x !== t.tipo)))} />
                {t.rotulo}
              </label>
            ))}
          </div>
        ) : <p className="text-[12.5px] text-mut">Os tipos aparecem aqui depois da primeira coleta.</p>}
      </fieldset>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-48">
          <label className="rotulo" htmlFor={`${id}-rot`}>Nome do resultado</label>
          <input id={`${id}-rot`} className="campo" value={rotulo} maxLength={40} disabled={pendente}
            onChange={(e) => setRotulo(e.target.value)} placeholder="leads" />
        </div>
        <button type="button" className="btn btn-pri" disabled={pendente || !mudou || !principal.length}
          onClick={() => salvar({ resultado_principal: principal, rotulo_resultado: rotulo })}>
          Salvar
        </button>
        <label className="flex items-center gap-2 min-h-11 text-[13px] ml-auto">
          <input type="checkbox" checked={c.ativo} disabled={pendente} onChange={(e) => salvar({ ativo: e.target.checked })} />
          Puxar números desta conta
        </label>
      </div>
      {!principal.length && <p className="text-[12.5px] text-acc">Marque pelo menos um tipo.</p>}
      {erro && <p role="alert" className="text-bad text-[12.5px]">{erro}</p>}
      {salvo && !mudou && <p role="status" className="text-ok text-[12.5px]">Salvo. Vale também para os dias já gravados.</p>}
    </li>
  )
}

export function ContasAnuncio({ contas }: { contas: ContaAjuste[] }) {
  if (!contas.length) return <p className="text-[13px] text-mut">Nenhuma conta de anúncio cadastrada. Peça ao Claude para ligar uma.</p>
  return <ul className="space-y-2">{contas.map((c) => <Conta key={c.id} c={c} />)}</ul>
}
