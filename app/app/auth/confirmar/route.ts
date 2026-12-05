import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseServidor } from '@/lib/supabase/server'

// Destino do link do e-mail. Aceita os dois formatos do Supabase:
// ?code= (PKCE, mesmo navegador) e ?token_hash=&type= (qualquer navegador).
export async function GET(request: NextRequest) {
  const u = request.nextUrl
  const voltaBruta = u.searchParams.get('volta') ?? '/'
  const volta = voltaBruta.startsWith('/') && !voltaBruta.startsWith('//') ? voltaBruta : '/'
  const supabase = await supabaseServidor()

  const code = u.searchParams.get('code')
  const tokenHash = u.searchParams.get('token_hash')
  const tipo = u.searchParams.get('type') as EmailOtpType | null
  let ok = false
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error
  else if (tokenHash && tipo) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo })).error

  const destino = u.clone()
  destino.search = ''
  destino.pathname = ok ? volta.split('?')[0] : '/login'
  if (ok && volta.includes('?')) destino.search = volta.slice(volta.indexOf('?'))
  if (!ok) destino.searchParams.set('erro', 'link')
  return NextResponse.redirect(destino)
}
