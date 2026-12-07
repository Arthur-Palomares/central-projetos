'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Plus } from 'lucide-react'
import { abrirOuCriarRelatorio } from '@/app/(app)/acoes'

/** Cria (ou abre, se já existe) o relatório da semana de um projeto ou cliente. */
export function NovoRelatorio({ alvos, semanas }: { alvos: { valor: string; rotulo: string }[]; semanas: { valor: string; rotulo: string }[] }) {
  const router = useRouter()
  const [alvo, setAlvo] = useState(alvos[0]?.valor ?? '')
  const [semana, setSemana] = useState(semanas[0]?.valor ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()

  return (
    <form className="cartao p-3.5 space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const [projeto, cliente] = alvo.split('|')
        setErro(null)
        iniciar(async () => {
          const r = await abrirOuCriarRelatorio({ projeto, cliente: cliente || null, semana })
          if (r.ok && r.valor) router.push(`/relatorios?r=${r.valor}`)
          else if (!r.ok) setErro(r.erro)
        })
      }}>
      <h2 className="text-[13px] font-bold text-fg2">Relatório da semana</h2>
      <div>
        <label className="rotulo" htmlFor="nr-alvo">Para</label>
        <select id="nr-alvo" className="campo" value={alvo} onChange={(e) => setAlvo(e.target.value)}>
          {alvos.map((a) => <option key={a.valor} value={a.valor}>{a.rotulo}</option>)}
        </select>
      </div>
      <div>
        <label className="rotulo" htmlFor="nr-semana">Semana</label>
        <select id="nr-semana" className="campo" value={semana} onChange={(e) => setSemana(e.target.value)}>
          {semanas.map((s) => <option key={s.valor} value={s.valor}>{s.rotulo}</option>)}
        </select>
      </div>
      <button className="btn btn-pri w-full" disabled={pendente || !alvo}><Plus className="size-4" aria-hidden />Criar ou abrir</button>
      <p className="text-[12px] text-mut">Se a semana anterior tiver relatório, o “próxima semana” dela vira o “o que fizemos” deste.</p>
      {erro && <p className="text-sm text-bad" role="alert">{erro}</p>}
    </form>
  )
}
