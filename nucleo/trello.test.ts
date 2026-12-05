import { describe, expect, it, vi } from 'vitest'
import { criarTrello, ErroTrello } from './trello.ts'

function fetchFalso(respostas: Record<string, { status?: number; corpo?: unknown }>) {
  return vi.fn(async (url: string, _init?: RequestInit) => {
    const caminho = new URL(url).pathname
    const r = respostas[caminho] ?? { status: 404, corpo: 'The requested resource was not found.' }
    const corpo = typeof r.corpo === 'string' ? r.corpo : JSON.stringify(r.corpo ?? null)
    return new Response(corpo, { status: r.status ?? 200 })
  })
}

const OPCOES = { chave: 'k123', token: 't456' }

describe('criarTrello', () => {
  it('autentica pelo cabeçalho OAuth, sem chave nem token na URL', async () => {
    const f = fetchFalso({ '/1/members/me': { corpo: { id: 'm1', username: 'arthur', fullName: 'Arthur' } } })
    const t = criarTrello({ ...OPCOES, fetch: f })
    expect(await t.eu()).toEqual({ id: 'm1', username: 'arthur', fullName: 'Arthur' })
    const [url, init] = f.mock.calls[0]
    expect(url).not.toMatch(/k123|t456/)
    expect(new Headers(init!.headers).get('authorization')).toBe('OAuth oauth_consumer_key="k123", oauth_token="t456"')
  })

  it('sem chave ou token: erro de credencial em pt-BR, sem chamar a rede', async () => {
    const f = fetchFalso({})
    expect(() => criarTrello({ chave: '', token: 'x', fetch: f })).toThrow(/TRELLO_API_KEY/)
    expect(() => criarTrello({ chave: 'x', token: ' ', fetch: f })).toThrow(/TRELLO_TOKEN/)
    expect(f).not.toHaveBeenCalled()
  })

  it('pede só os campos usados e os cards abertos do quadro', async () => {
    const f = fetchFalso({ '/1/boards/q1/cards/open': { corpo: [] }, '/1/boards/q1/lists': { corpo: [] } })
    const t = criarTrello({ ...OPCOES, fetch: f })
    await t.cartoes('q1')
    await t.listas('q1')
    const urlCards = new URL(f.mock.calls[0][0])
    expect(urlCards.searchParams.get('fields')).toContain('idMembers')
    expect(urlCards.searchParams.get('fields')).toContain('due')
    expect(new URL(f.mock.calls[1][0]).searchParams.get('filter')).toBe('all')
  })

  it('cartao(): 404 vira null (card excluído)', async () => {
    const t = criarTrello({ ...OPCOES, fetch: fetchFalso({}) })
    expect(await t.cartao('c-sumiu')).toBeNull()
  })

  it('401 no members/me: credencial recusada', async () => {
    const t = criarTrello({ ...OPCOES, fetch: fetchFalso({ '/1/members/me': { status: 401, corpo: 'invalid token' } }) })
    const e = await t.eu().catch((x) => x)
    expect(e).toBeInstanceOf(ErroTrello)
    expect(e.tipo).toBe('credencial')
    expect(e.message).toMatch(/recusou a chave ou o token/)
  })

  it('401 ou 404 no quadro: sem acesso ao quadro', async () => {
    const t = criarTrello({ ...OPCOES, fetch: fetchFalso({ '/1/boards/q1/cards/open': { status: 401, corpo: 'unauthorized permission requested' } }) })
    const e = await t.cartoes('q1').catch((x) => x)
    expect(e.tipo).toBe('sem_acesso')
    const t2 = criarTrello({ ...OPCOES, fetch: fetchFalso({}) })
    expect((await t2.listas('q2').catch((x) => x)).tipo).toBe('sem_acesso')
  })

  it('429: limite de pedidos', async () => {
    const t = criarTrello({ ...OPCOES, fetch: fetchFalso({ '/1/members/me/boards': { status: 429, corpo: 'rate limit' } }) })
    const e = await t.quadros().catch((x) => x)
    expect(e.tipo).toBe('limite')
  })

  it('falha de rede: mensagem que cita o host', async () => {
    const f = vi.fn(async () => { throw new Error('ECONNRESET') })
    const t = criarTrello({ ...OPCOES, fetch: f })
    const e = await t.eu().catch((x) => x)
    expect(e.tipo).toBe('rede')
    expect(e.message).toMatch(/api\.trello\.com/)
  })
})
