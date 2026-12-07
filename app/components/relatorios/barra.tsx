'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { RotateCcw, Send, Share2, Sparkles, Trash2 } from 'lucide-react'
import { apagarRelatorio, marcarEnviado } from '@/app/(app)/acoes'
import { Copiar } from '@/components/ui/copiar'

/** Ações do relatório: copiar o texto do WhatsApp, compartilhar, marcar enviado e excluir. */
export function BarraRelatorio({ id, enviado, texto, linkClaude }: { id: string; enviado: boolean; texto: string; linkClaude: string }) {
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const rodar = (fn: () => Promise<{ ok: true } | { ok: false; erro: string }>) => {
    setErro(null)
    iniciar(async () => {
      const r = await fn()
      if (!r.ok) setErro(r.erro)
    })
  }

  async function compartilhar() {
    if (navigator.share) {
      try { await navigator.share({ text: texto }); return } catch (e) { if ((e as Error)?.name === 'AbortError') return }
    }
    try { await navigator.clipboard.writeText(texto) } catch { /* o botão Copiar tem o plano B */ }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        <Copiar texto={texto} rotulo="Copiar texto" titulo="Texto do relatório" className="btn-pri" />
        <button type="button" className="btn btn-sm" onClick={compartilhar}><Share2 className="size-4" aria-hidden />Compartilhar</button>
        <button type="button" className="btn btn-sm" disabled={pendente} onClick={() => rodar(() => marcarEnviado(id, !enviado))}>
          {enviado ? <><RotateCcw className="size-4" aria-hidden />Voltar a rascunho</> : <><Send className="size-4" aria-hidden />Marcar enviado</>}
        </button>
        <a className="btn btn-sm btn-ghost" href={linkClaude} target="_blank" rel="noopener noreferrer"><Sparkles className="size-4" aria-hidden />Resumir com o Claude</a>
      </div>
      {erro && <p className="text-sm text-bad mt-2" role="alert">{erro}</p>}
    </div>
  )
}

/** Excluir com confirmação (dois toques). */
export function ExcluirRelatorio({ id }: { id: string }) {
  const router = useRouter()
  const [confirmar, setConfirmar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-sm btn-perigo" disabled={pendente}
        onClick={() => {
          if (!confirmar) { setConfirmar(true); return }
          iniciar(async () => {
            const r = await apagarRelatorio(id)
            if (r.ok) router.push('/relatorios')
            else { setErro(r.erro); setConfirmar(false) }
          })
        }}>
        <Trash2 className="size-4" aria-hidden />{confirmar ? 'Confirmar exclusão' : 'Excluir relatório'}
      </button>
      {confirmar && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmar(false)}>Cancelar</button>}
      {confirmar && <span className="text-[12px] text-mut">Apaga o relatório e os anexos.</span>}
      {erro && <p className="text-sm text-bad" role="alert">{erro}</p>}
    </div>
  )
}
