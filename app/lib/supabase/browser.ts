'use client'
import { createBrowserClient } from '@supabase/ssr'

/** Cliente do Supabase no navegador (usado só para enviar PDFs ao Storage). */
export function supabaseNavegador() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)
}
