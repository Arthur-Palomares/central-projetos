import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Renova a sessão do Supabase a cada pedido e manda para /login quem não entrou.
// Rotas públicas: /login, /auth/*, o Conector MCP (tem token próprio), o agendamento, a
// entrada da ponte do WhatsApp (token próprio) e os arquivos de instalação da ponte (sem segredo).
const PUBLICAS = [/^\/login/, /^\/auth\//, /^\/api\/mcp\//, /^\/api\/cron\//, /^\/api\/whatsapp\//, /^\/ponte\/(ponte\.py|instalar\.sh)$/, /^\/manifest\.webmanifest$/]

export async function proxy(request: NextRequest) {
  const caminho = request.nextUrl.pathname
  if (PUBLICAS.some((r) => r.test(caminho))) return NextResponse.next({ request })
  if (process.env.CENTRAL_DEMO === '1' && process.env.NODE_ENV !== 'production') return NextResponse.next({ request })

  let resposta = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !chave) return resposta // a página mostra o erro de configuração

  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value)
        resposta = NextResponse.next({ request })
        for (const { name, value, options } of lista) resposta.cookies.set(name, value, options)
      },
    },
  })
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) {
    const destino = request.nextUrl.clone()
    destino.pathname = '/login'
    destino.search = caminho !== '/' ? `?volta=${encodeURIComponent(caminho + request.nextUrl.search)}` : ''
    return NextResponse.redirect(destino)
  }
  return resposta
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icone|apple-touch-icon|.*\\.(?:png|svg|ico|webp)$).*)'],
}
