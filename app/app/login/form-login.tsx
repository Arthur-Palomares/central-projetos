'use client'

import { useActionState, useState } from 'react'
import { KeyRound, Loader2, LogIn, Mail } from 'lucide-react'
import { confirmarCodigo, entrarComSenha, enviarCodigo, type EstadoLogin, type EstadoSenha } from './acoes'

/** Plano B, para quando esquecer a senha: código de 6 dígitos no e-mail. */
function PorCodigo({ volta, erroLink, onVoltar }: { volta: string; erroLink: boolean; onVoltar: () => void }) {
  const [envio, enviar, enviando] = useActionState(enviarCodigo, { etapa: 'email', email: '' } as EstadoLogin)
  const [conf, confirmar, confirmando] = useActionState(confirmarCodigo, { etapa: 'codigo', email: '' } as EstadoLogin)
  const naEtapaCodigo = envio.etapa === 'codigo'
  const erro = naEtapaCodigo ? conf.erro : (envio.erro ?? (erroLink ? 'O link não funcionou (vencido ou aberto em outro navegador). Peça um código novo.' : undefined))
  return (
    <>
      {!naEtapaCodigo ? (
        <form action={enviar} className="space-y-3">
          <input type="hidden" name="volta" value={volta} />
          <label className="rotulo" htmlFor="email-codigo">Seu e-mail</label>
          <input id="email-codigo" name="email" type="email" autoComplete="email" inputMode="email" required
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
        </form>
      )}
      {erro && <p className="mt-3 text-sm text-bad" role="alert">{erro}</p>}
      <button type="button" className="mt-3 text-[13px] text-pri font-semibold min-h-11" onClick={onVoltar}>Voltar para e-mail e senha</button>
    </>
  )
}

export function FormLogin({ volta, erroLink }: { volta: string; erroLink: boolean }) {
  const [porCodigo, setPorCodigo] = useState(erroLink)
  const [estado, entrar, entrando] = useActionState(entrarComSenha, { email: '' } as EstadoSenha)

  return (
    <div className="cartao p-5">
      {porCodigo ? (
        <PorCodigo volta={volta} erroLink={erroLink} onVoltar={() => setPorCodigo(false)} />
      ) : (
        <>
          <form action={entrar} className="space-y-3">
            <input type="hidden" name="volta" value={volta} />
            <div>
              <label className="rotulo" htmlFor="email">E-mail</label>
              <input id="email" name="email" type="email" autoComplete="username" inputMode="email" required
                defaultValue={estado.email} className="campo" placeholder="voce@exemplo.com" autoFocus />
            </div>
            <div>
              <label className="rotulo" htmlFor="senha">Senha</label>
              <input id="senha" name="senha" type="password" autoComplete="current-password" required className="campo" />
            </div>
            <button className="btn btn-pri w-full" disabled={entrando}>
              {entrando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LogIn className="size-4" aria-hidden />}
              Entrar
            </button>
          </form>
          {estado.erro && <p className="mt-3 text-sm text-bad" role="alert">{estado.erro}</p>}
          <button type="button" className="mt-3 text-[13px] text-pri font-semibold min-h-11" onClick={() => setPorCodigo(true)}>
            Esqueci a senha: entrar com código no e-mail
          </button>
        </>
      )}
    </div>
  )
}
