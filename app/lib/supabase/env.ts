// Variáveis públicas do Supabase (iguais no navegador e no servidor).

export function supabaseUrl(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!v) throw new Error('Falta NEXT_PUBLIC_SUPABASE_URL nas variáveis do app (veja app/.env.example).')
  return v
}

export function supabaseChavePublicavel(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!v) throw new Error('Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY nas variáveis do app (veja app/.env.example).')
  return v
}

/** Modo demonstração: dados de exemplo em memória, sem login. Nunca em produção. */
export function modoDemo(): boolean {
  return process.env.CENTRAL_DEMO === '1' && process.env.NODE_ENV !== 'production'
}
