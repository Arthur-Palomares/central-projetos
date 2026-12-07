// Agendamento diário da Vercel (o plano grátis permite 1 execução por dia):
//   1. uma consulta leve, para o Supabase grátis não pausar por inatividade;
//   2. a sincronização do Trello, quando TRELLO_API_KEY e TRELLO_TOKEN estão configurados;
//   3. a cópia das miniaturas dos criativos que ainda não têm cópia (o link do Meta expira).
// A Vercel manda "Authorization: Bearer <CRON_SECRET>". Segredo errado ou ausente = 404.
// Erro do Trello não derruba o agendamento: fica registrado em `sincronizacoes`, e o app avisa.

import { criarMetricas } from '@nucleo/metricas.ts'
import { copiarMiniaturas } from '@nucleo/miniaturas.ts'
import { criarSincTrello } from '@nucleo/sinc-trello.ts'
import { armazemServico } from '@/lib/criativos'
import { criarClienteRest } from '@nucleo/supabase-rest.ts'
import { restDemo } from '@/lib/demo'
import { segredoConfere } from '@/lib/segredo'
import { modoDemo, supabaseUrl } from '@/lib/supabase/env'
import { trelloDoApp } from '@/lib/trello'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(req: Request): Promise<Response> {
  const recebido = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!segredoConfere(recebido, process.env.CRON_SECRET, 16)) return new Response('Not Found', { status: 404 })
  try {
    const rest = modoDemo() ? restDemo() : criarClienteRest({ url: supabaseUrl(), chave: process.env.SUPABASE_SECRET_KEY })
    const projetos = await rest.get('projetos', { select: 'id', limit: '1' })
    const trello = trelloDoApp()
    let resultadoTrello: Record<string, unknown> | string = 'não configurado'
    if (trello) {
      const r = await criarSincTrello(rest).sincronizar(trello)
      resultadoTrello = { criadas: r.criadas, atualizadas: r.atualizadas, fechadas: r.fechadas, erro: r.erro }
    }
    let miniaturas: Record<string, unknown> | string = 'nada a copiar'
    const armazem = modoDemo() ? null : armazemServico()
    if (armazem) {
      try {
        const m = criarMetricas(rest)
        const r = await copiarMiniaturas(m, armazem, await m.semCopia())
        miniaturas = { copiadas: r.copiadas, falhas: r.falhas.length }
      } catch (e) {
        miniaturas = e instanceof Error ? e.message : 'falhou'
      }
    }
    return Response.json({ ok: true, projetos: projetos.length, trello: resultadoTrello, miniaturas })
  } catch (e) {
    return Response.json({ ok: false, erro: e instanceof Error ? e.message : 'falhou' }, { status: 500 })
  }
}
