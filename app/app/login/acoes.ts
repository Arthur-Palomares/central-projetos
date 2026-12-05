'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'

export type EstadoLogin = { etapa: 'email' | 'codigo'; email: string; erro?: string; aviso?: string }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function origem() {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? 'https'
  return `${proto}://${host}`
}

function voltaSegura(v: FormDataEntryValue | null): string {
  const s = typeof v === 'string' ? v : ''
  return s.startsWith('/') && !s.startsWith('//') ? s : '/'
}

/** Passo 1: manda o e-mail com o código (e o link) de acesso. */
export async function enviarCodigo(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  if (!EMAIL.test(email)) return { etapa: 'email', email, erro: 'Digite um e-mail válido.' }
  const supabase = await supabaseServidor()
  const volta = voltaSegura(form.get('volta'))
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${await origem()}/auth/confirmar?volta=${encodeURIComponent(volta)}` },
  })
  if (error) {
    const msg = /rate|seconds/i.test(error.message)
      ? 'Muitos pedidos seguidos. Espere um minuto e tente de novo.'
      : /signups not allowed|not allowed/i.test(error.message)
        ? 'Este e-mail não tem acesso à Central.'
        : `Não deu para enviar: ${error.message}`
    return { etapa: 'email', email, erro: msg }
  }
  return { etapa: 'codigo', email, aviso: `Enviamos um e-mail para ${email}. Digite o código ou toque no link.` }
}

/** Passo 2: confere o código digitado (funciona também no app instalado no celular). */
export async function confirmarCodigo(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const token = String(form.get('codigo') ?? '').replace(/\D/g, '')
  if (token.length < 6) return { etapa: 'codigo', email, erro: 'O código tem 6 dígitos ou mais.' }
  const supabase = await supabaseServidor()
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
  if (error) return { etapa: 'codigo', email, erro: 'Código errado ou vencido. Peça um novo.' }
  redirect(voltaSegura(form.get('volta')))
}

export async function sair() {
  const supabase = await supabaseServidor()
  await supabase.auth.signOut()
  redirect('/login')
}
