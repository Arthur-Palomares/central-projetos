// Agendamento diário da Vercel: uma consulta leve para o Supabase grátis não pausar
// por inatividade. A Vercel manda "Authorization: Bearer <CRON_SECRET>".

import { criarClienteRest } from '@nucleo/supabase-rest.ts'
import { restDemo } from '@/lib/demo'
import { segredoConfere } from '@/lib/segredo'
import { modoDemo, supabaseUrl } from '@/lib/supabase/env'

export const dynamic = 'force-dynamic'

export async function GET(req: Request): Promise<Response> {
  const recebido = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!segredoConfere(recebido, process.env.CRON_SECRET, 16)) return new Response('Not Found', { status: 404 })
  try {
    const rest = modoDemo() ? restDemo() : criarClienteRest({ url: supabaseUrl(), chave: process.env.SUPABASE_SECRET_KEY })
    const projetos = await rest.get('projetos', { select: 'id', limit: '1' })
    return Response.json({ ok: true, projetos: projetos.length })
  } catch (e) {
    return Response.json({ ok: false, erro: e instanceof Error ? e.message : 'falhou' }, { status: 500 })
  }
}
