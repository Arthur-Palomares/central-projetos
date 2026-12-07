import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { criarDados } from '@nucleo/dados.ts'
import { criarMetricas } from '@nucleo/metricas.ts'
import { criarClienteRest, type Rest } from '@nucleo/supabase-rest.ts'
import { restDemo } from './demo'
import { modoDemo, supabaseChavePublicavel, supabaseUrl } from './supabase/env'
import { supabaseServidor } from './supabase/server'

export type Sessao = { demo: boolean; userId: string; email: string | null; rest: Rest }

/**
 * Sessão do pedido atual: quem é e um cliente REST que fala com o Supabase
 * como o Arthur (chave publicável + token da sessão), sob a RLS.
 */
export const sessao = cache(async (): Promise<Sessao | null> => {
  if (modoDemo()) return { demo: true, userId: 'demo', email: 'demo@central', rest: restDemo() }
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) return null
  const { data: s } = await supabase.auth.getSession()
  if (!s.session?.access_token) return null
  return {
    demo: false,
    userId: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    rest: criarClienteRest({ url: supabaseUrl(), chave: supabaseChavePublicavel(), token: s.session.access_token }),
  }
})

export async function exigirSessao(): Promise<Sessao> {
  return (await sessao()) ?? redirect('/login')
}

/** Operações da Central (nucleo/dados) em nome do Arthur. */
export async function dados() {
  return criarDados((await exigirSessao()).rest)
}

/** Métricas de anúncio (etapa 3) em nome do Arthur. */
export async function metricas() {
  return criarMetricas((await exigirSessao()).rest)
}

/** O login só vê dados se for o dono cadastrado em config_central (RLS). */
export const ehDono = cache(async (): Promise<boolean> => {
  const s = await exigirSessao()
  const linhas = await s.rest.get('config_central', { select: 'id' })
  return linhas.length > 0
})
