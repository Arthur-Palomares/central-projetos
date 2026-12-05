'use client'

import { useRef, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Copia um texto; se o navegador bloquear, abre o texto selecionado para copiar na mão. */
export function Copiar({ texto, rotulo = 'Copiar', className, titulo }: { texto: string; rotulo?: string; className?: string; titulo?: string }) {
  const [ok, setOk] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setOk(true)
      setTimeout(() => setOk(false), 1800)
    } catch {
      ref.current?.showModal()
      setTimeout(() => ref.current?.querySelector('textarea')?.select(), 30)
    }
  }
  return (
    <>
      <button type="button" className={cn('btn btn-sm', className)} onClick={copiar}>
        {ok ? <Check className="size-4 text-ok" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {ok ? 'Copiado' : rotulo}
      </button>
      <dialog ref={ref} className="m-auto w-[min(92vw,520px)] rounded-xl bg-bg text-fg border border-line p-4 backdrop:bg-black/50">
        <div className="flex items-center mb-2">
          <h2 className="font-bold text-fg2">{titulo ?? 'Copiar texto'}</h2>
          <button type="button" className="icone-btn ml-auto -mr-2" onClick={() => ref.current?.close()} aria-label="Fechar"><X className="size-5" aria-hidden /></button>
        </div>
        <p className="text-sm text-mut mb-2">Selecione tudo e copie.</p>
        <textarea readOnly className="campo" rows={10} value={texto} />
      </dialog>
    </>
  )
}
