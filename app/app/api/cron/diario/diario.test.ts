// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { GET } from './route'

const SEGREDO = 's'.repeat(40)
const pedir = (auth?: string) => GET(new Request('http://localhost/api/cron/diario', { headers: auth ? { authorization: auth } : {} }))

describe('/api/cron/diario', () => {
  afterEach(() => {
    delete process.env.CRON_SECRET
    delete process.env.CENTRAL_DEMO
    delete process.env.TRELLO_API_KEY
    delete process.env.TRELLO_TOKEN
  })

  it('sem CRON_SECRET configurado: 404', async () => {
    expect((await pedir(`Bearer ${SEGREDO}`)).status).toBe(404)
  })

  it('segredo errado ou ausente: 404', async () => {
    process.env.CRON_SECRET = SEGREDO
    expect((await pedir('Bearer errado')).status).toBe(404)
    expect((await pedir()).status).toBe(404)
  })

  it('segredo certo: consulta leve e sincroniza o Trello (modo demonstração), sem duplicar na segunda vez', async () => {
    process.env.CRON_SECRET = SEGREDO
    process.env.CENTRAL_DEMO = '1'
    const r = await pedir(`Bearer ${SEGREDO}`)
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, projetos: 1, miniaturas: 'nada a copiar', trello: { criadas: 2, atualizadas: 0, fechadas: 0, erro: null } })
    const r2 = await (await pedir(`Bearer ${SEGREDO}`)).json()
    expect(r2.trello).toEqual({ criadas: 0, atualizadas: 0, fechadas: 0, erro: null })
  })
})
