// Entrada da ponte do WhatsApp (etapa 4). A ponte roda numa VM do Google Cloud e só tem
// o token PONTE_WHATSAPP_TOKEN, que serve apenas para estas rotas:
//   GET  /api/whatsapp/liberadas  → ids das conversas liberadas (a ponte só manda estas)
//   POST /api/whatsapp/conversas  → { conversas: [{ jid, nome }] } (só nome e id)
//   POST /api/whatsapp/mensagens  → { mensagens: [{ jid, mensagem_id, de_mim, autor, texto, tipo, enviada_em }] }
//   POST /api/whatsapp/pulso      → { conectado, versao, detalhe }
// Token errado, ausente ou não configurado = 404. A gravação usa a chave secreta do
// servidor, que a ponte nunca vê; conversa não liberada é descartada no núcleo.

import { criarWhatsapp } from '@nucleo/whatsapp.ts'
import { criarClienteRest } from '@nucleo/supabase-rest.ts'
import { restDemo } from '@/lib/demo'
import { segredoConfere } from '@/lib/segredo'
import { modoDemo, supabaseUrl } from '@/lib/supabase/env'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const LIMITE_BYTES = 2_000_000
type Ctx = { params: Promise<{ acao: string }> }

function autorizado(req: Request) {
  const recebido = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  return segredoConfere(recebido, process.env.PONTE_WHATSAPP_TOKEN)
}

function whatsapp() {
  if (modoDemo()) return criarWhatsapp(restDemo())
  const chave = process.env.SUPABASE_SECRET_KEY
  if (!chave) throw new Error('Falta SUPABASE_SECRET_KEY nas variáveis do app.')
  return criarWhatsapp(criarClienteRest({ url: supabaseUrl(), chave }))
}

const naoAchado = () => new Response('Not Found', { status: 404 })
const erro = (msg: string, status = 400) => Response.json({ ok: false, erro: msg }, { status })

export async function GET(req: Request, { params }: Ctx): Promise<Response> {
  if (!autorizado(req)) return naoAchado()
  const { acao } = await params
  if (acao !== 'liberadas') return naoAchado()
  try {
    return Response.json({ ok: true, jids: await whatsapp().liberadas() })
  } catch (e) {
    return erro(e instanceof Error ? e.message : 'falhou', 500)
  }
}

export async function POST(req: Request, { params }: Ctx): Promise<Response> {
  if (!autorizado(req)) return naoAchado()
  const { acao } = await params
  if (!['conversas', 'mensagens', 'pulso'].includes(acao)) return naoAchado()
  const texto = await req.text()
  if (texto.length > LIMITE_BYTES) return erro('Lote grande demais: mande em partes menores.', 413)
  let corpo: Record<string, unknown>
  try {
    corpo = JSON.parse(texto || '{}')
  } catch {
    return erro('JSON inválido.')
  }
  try {
    const w = whatsapp()
    if (acao === 'conversas') {
      const lista = corpo.conversas
      if (!Array.isArray(lista) || lista.length > 5000) return erro('Mande { conversas: [...] } com até 5000 itens.')
      return Response.json({ ok: true, ...(await w.registrarConversas(lista)) })
    }
    if (acao === 'mensagens') {
      const lista = corpo.mensagens
      if (!Array.isArray(lista) || lista.length > 500) return erro('Mande { mensagens: [...] } com até 500 itens.')
      return Response.json({ ok: true, ...(await w.receberMensagens(lista)) })
    }
    const r = await w.pulso({
      conectado: corpo.conectado === true,
      versao: typeof corpo.versao === 'string' ? corpo.versao : null,
      detalhe: corpo.detalhe && typeof corpo.detalhe === 'object' ? corpo.detalhe : null,
    })
    return Response.json({ ok: true, ...r })
  } catch (e) {
    return erro(e instanceof Error ? e.message : 'falhou', 500)
  }
}
