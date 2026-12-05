'use client'

import { useActionState } from 'react'
import { Mail, KeyRound, Loader2 } from 'lucide-react'
import { confirmarCodigo, enviarCodigo, type EstadoLogin } from './acoes'

export function FormLogin({ volta, erroLink }: { volta: string; erroLink: boolean }) {
  const [envio, enviar, enviando] = useActionState(enviarCodigo, { etapa: 'email', email: '' } as EstadoLogin)
  const [conf, confirmar, confirmando] = useActionState(confirmarCodigo, { etapa: 'codigo', email: '' } as EstadoLogin)
  const naEtapaCodigo = envio.etapa === 'codigo'
  const erro = naEtapaCodigo ? conf.erro : (envio.erro ?? (erroLink ? 'O link não funcionou (vencido ou aberto em outro navegador). Peça um código novo.' : undefined))

  return (
    <div className="cartao p-5">
      {!naEtapaCodigo ? (
        <form action={enviar} className="space-y-3">
          <input type="hidden" name="volta" value={volta} />
          <label className="rotulo" htmlFor="email">Seu e-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required
            defaultValue={envio.email} className="campo" placeholder="voce@exemplo.com" autoFocus />
          <button className="btn btn-pri w-full" disabled={enviando}>
            {enviando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Mail className="size-4" aria-hidden />}
            Receber código por e-mail
          </button>
        </form>
      ) : (
        <form action={confirmar} className="space-y-3">
          <input type="hidden" name="volta" value={volta} />
          <input type="hidden" name="email" value={envio.email} />
          <p className="text-sm text-mut" role="status">{envio.aviso}</p>
          <label className="rotulo" htmlFor="codigo">Código</label>
          <input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" required
            className="campo num tracking-[0.3em] text-center text-lg" placeholder="000000" maxLength={10} autoFocus />
          <button className="btn btn-pri w-full" disabled={confirmando}>
            {confirmando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />}
            Entrar
          </button>
          <p className="text-xs text-mut">No celular com o app instalado, prefira digitar o código: o link abre no navegador.</p>
        </form>
      )}
      {erro && <p className="mt-3 text-sm text-bad" role="alert">{erro}</p>}
    </div>
  )
}
