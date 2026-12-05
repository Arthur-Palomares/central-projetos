// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { GET } from './route'

const SEGREDO = 's'.repeat(40)
const pedir = (auth?: string) => GET(new Request('http://localhost/api/cron/manter', { headers: auth ? { authorization: auth } : {} }))

describe('/api/cron/manter', () => {
  afterEach(() => { delete process.env.CRON_SECRET; delete process.env.CENTRAL_DEMO })

  it('sem CRON_SECRET configurado: 404', async () => {
    expect((await pedir(`Bearer ${SEGREDO}`)).status).toBe(404)
  })

  it('segredo errado ou ausente: 404', async () => {
    process.env.CRON_SECRET = SEGREDO
    expect((await pedir('Bearer errado')).status).toBe(404)
    expect((await pedir()).status).toBe(404)
  })

  it('segredo certo: faz a consulta leve', async () => {
    process.env.CRON_SECRET = SEGREDO
    process.env.CENTRAL_DEMO = '1'
    const r = await pedir(`Bearer ${SEGREDO}`)
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ ok: true, projetos: 1 })
  })
})
