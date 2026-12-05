import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseChavePublicavel, supabaseUrl } from './env'

/** Cliente do Supabase com a sessão do Arthur (cookies). Para auth e Storage. */
export async function supabaseServidor() {
  const loja = await cookies()
  return createServerClient(supabaseUrl(), supabaseChavePublicavel(), {
    cookies: {
      getAll: () => loja.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) loja.set(name, value, options)
        } catch {
          // Chamado de um Server Component: quem renova a sessão é o proxy.ts.
        }
      },
    },
  })
}
