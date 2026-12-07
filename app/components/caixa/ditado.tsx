'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Mic, Square } from 'lucide-react'
import { cn } from '@/lib/utils'

type Reconhecimento = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

function construtor(): (new () => Reconhecimento) | undefined {
  const w = window as unknown as Record<string, (new () => Reconhecimento) | undefined>
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

function criar(): Reconhecimento | null {
  const C = construtor()
  return C ? new C() : null
}

const nada = () => () => {}

/** Botão de ditado (Web Speech API, pt-BR). Vai mandando o texto reconhecido para onTexto. */
export function Ditado({ onTexto, className }: { onTexto: (texto: string) => void; className?: string }) {
  const suporta = useSyncExternalStore(nada, () => !!construtor(), () => false)
  const [ouvindo, setOuvindo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const rec = useRef<Reconhecimento | null>(null)

  useEffect(() => () => rec.current?.stop(), [])

  function alternar() {
    if (ouvindo) { rec.current?.stop(); return }
    const r = criar()
    if (!r) return
    r.lang = 'pt-BR'
    r.continuous = true
    r.interimResults = false
    r.onresult = (e) => {
      let t = ''
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript
      if (t.trim()) onTexto(t.trim())
    }
    r.onerror = (e) => setErro(e.error === 'not-allowed' ? 'Libere o microfone para ditar.' : 'O ditado parou. Toque de novo.')
    r.onend = () => setOuvindo(false)
    rec.current = r
    setErro(null)
    r.start()
    setOuvindo(true)
  }

  if (!suporta) return null
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={alternar} aria-pressed={ouvindo}
        className={cn('btn', ouvindo && 'border-bad text-bad', className)} aria-label={ouvindo ? 'Parar ditado' : 'Ditar'}>
        {ouvindo ? <Square className="size-4 fill-current" aria-hidden /> : <Mic className="size-4" aria-hidden />}
        {ouvindo ? 'Parar' : 'Ditar'}
      </button>
      {ouvindo && <span className="text-[12px] text-bad" role="status">ouvindo…</span>}
      {erro && <span className="text-[12px] text-bad" role="alert">{erro}</span>}
    </span>
  )
}
