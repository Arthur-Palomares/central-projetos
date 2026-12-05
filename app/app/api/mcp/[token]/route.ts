// Conector da Central (servidor MCP) em /api/mcp/<token>.
// O token fica na URL porque os conectores do claude.ai não mandam cabeçalho próprio.
// Comparação em tempo constante; token errado, ausente ou não configurado = 404.
// O token nunca é registrado em log por este código.

import { createMcpHandler } from 'mcp-handler'
import { criarCentral } from '@nucleo/central.ts'
import { criarClienteRest } from '@nucleo/supabase-rest.ts'
import { restDemo } from '@/lib/demo'
import { INSTRUCOES, registrarFerramentas } from '@/lib/mcp/ferramentas'
import { tokenValido } from '@/lib/mcp/token'
import { trelloDoApp } from '@/lib/trello'
import { modoDemo, supabaseUrl } from '@/lib/supabase/env'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** A Central com a chave secreta (sem RLS): o Conector fala só com o Arthur, pelo token. */
function central() {
  if (modoDemo()) return criarCentral(restDemo())
  const chave = process.env.SUPABASE_SECRET_KEY
  if (!chave) throw new Error('Falta SUPABASE_SECRET_KEY nas variáveis do app.')
  return criarCentral(criarClienteRest({ url: supabaseUrl(), chave }))
}

const handler = createMcpHandler((server) => registrarFerramentas(server, central, { trello: trelloDoApp }), {
  serverInfo: { name: 'central', version: '1.0.0' },
  instructions: INSTRUCOES,
})

type Ctx = { params: Promise<{ token: string }> }

async function atender(req: Request, { params }: Ctx): Promise<Response> {
  const { token } = await params
  if (!tokenValido(token)) return new Response('Not Found', { status: 404 })
  return handler(req)
}

export { atender as DELETE, atender as GET, atender as POST }
