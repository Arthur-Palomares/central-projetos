// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GET, POST } from './route'

const TOKEN = 'p'.repeat(40)
const ctx = (acao: string) => ({ params: Promise.resolve({ acao }) })
const req = (acao: string, corpo?: unknown, auth = `Bearer ${TOKEN}`) =>
  new Request(`http://localhost/api/whatsapp/${acao}`, {
    method: corpo === undefined ? 'GET' : 'POST',
    headers: auth ? { authorization: auth, 'content-type': 'application/json' } : {},
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  })

describe('/api/whatsapp', () => {
  beforeEach(() => {
    process.env.CENTRAL_DEMO = '1'
  })
  afterEach(() => {
    delete process.env.PONTE_WHATSAPP_TOKEN
    delete process.env.CENTRAL_DEMO
  })

  it('sem token configurado, ou com token errado: 404', async () => {
    expect((await GET(req('liberadas'), ctx('liberadas'))).status).toBe(404)
    process.env.PONTE_WHATSAPP_TOKEN = TOKEN
    expect((await GET(req('liberadas', undefined, 'Bearer errado'), ctx('liberadas'))).status).toBe(404)
    expect((await POST(req('pulso', {}, ''), ctx('pulso'))).status).toBe(404)
    expect((await POST(req('enviar', {}), ctx('enviar'))).status).toBe(404)
  })

  it('lista liberadas, recebe conversas e mensagens, e registra o pulso', async () => {
    process.env.PONTE_WHATSAPP_TOKEN = TOKEN
    const lib = await (await GET(req('liberadas'), ctx('liberadas'))).json()
    expect(lib.ok).toBe(true)
    expect(Array.isArray(lib.jids)).toBe(true)

    const conv = await (await POST(req('conversas', { conversas: [{ jid: '5500000000123@s.whatsapp.net', nome: 'Teste' }] }), ctx('conversas'))).json()
    expect(conv).toMatchObject({ ok: true, novas: 1 })

    // Conversa nova entra bloqueada: a mensagem é descartada.
    const msg = await (await POST(req('mensagens', { mensagens: [{ jid: '5500000000123@s.whatsapp.net', mensagem_id: 'a', de_mim: false, texto: 'oi', enviada_em: new Date().toISOString() }] }), ctx('mensagens'))).json()
    expect(msg).toMatchObject({ ok: true, gravadas: 0, ignoradas: 1 })

    const p = await (await POST(req('pulso', { conectado: true, versao: 'teste' }), ctx('pulso'))).json()
    expect(p.ok).toBe(true)
  })

  it('recusa corpo inválido', async () => {
    process.env.PONTE_WHATSAPP_TOKEN = TOKEN
    expect((await POST(req('mensagens', { mensagens: 'x' }), ctx('mensagens'))).status).toBe(400)
  })
})
