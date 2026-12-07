import { describe, expect, it, vi } from 'vitest'
import { criarClienteRest } from './supabase-rest.ts'

function fetchFalso(resposta: { status?: number; corpo?: unknown } = {}) {
  return vi.fn(async (_url: string | URL, _init?: RequestInit) =>
    new Response(JSON.stringify(resposta.corpo ?? []), {
      status: resposta.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

describe('criarClienteRest', () => {
  it('manda só o cabeçalho apikey, nunca Authorization', async () => {
    const f = fetchFalso()
    const rest = criarClienteRest({ url: 'https://abc.supabase.co', chave: 'sb_secret_x', fetch: f })
    await rest.get('tarefas', { select: 'id' })
    const init = f.mock.calls[0][1]!
    const h = new Headers(init.headers)
    expect(h.get('apikey')).toBe('sb_secret_x')
    expect(h.has('authorization')).toBe(false)
  })

  it('sem chave local não manda apikey (o proxy do ambiente injeta a real)', async () => {
    const f = fetchFalso()
    const rest = criarClienteRest({ url: 'https://abc.supabase.co', chave: '  ', fetch: f })
    await rest.get('tarefas', {})
    const h = new Headers(f.mock.calls[0][1]!.headers)
    expect(h.has('apikey')).toBe(false)
    expect(h.has('authorization')).toBe(false)
  })

  it('com token de sessão (app) manda apikey publicável + Authorization Bearer', async () => {
    const f = fetchFalso()
    const rest = criarClienteRest({ url: 'https://abc.supabase.co', chave: 'sb_publishable_x', token: 'jwt.do.arthur', fetch: f })
    await rest.get('tarefas', {})
    const h = new Headers(f.mock.calls[0][1]!.headers)
    expect(h.get('apikey')).toBe('sb_publishable_x')
    expect(h.get('authorization')).toBe('Bearer jwt.do.arthur')
  })

  it('401 com token de sessão pede para entrar de novo', async () => {
    const f = fetchFalso({ status: 401, corpo: { message: 'JWT expired' } })
    const rest = criarClienteRest({ url: 'https://abc.supabase.co', chave: 'k', token: 't', fetch: f })
    await expect(rest.get('tarefas', {})).rejects.toThrow(/Entre de novo/)
  })

  it('rpc chama POST /rest/v1/rpc/<fn> com os argumentos', async () => {
    const f = fetchFalso({ corpo: { ok: true } })
    const rest = criarClienteRest({ url: 'https://abc.supabase.co', chave: 'k', fetch: f })
    const r = await rest.rpc('classificar_item_caixa', { p_item: '1' })
    expect(r).toEqual({ ok: true })
    expect(String(f.mock.calls[0][0])).toBe('https://abc.supabase.co/rest/v1/rpc/classificar_item_caixa')
    expect(f.mock.calls[0][1]!.method).toBe('POST')
    expect(JSON.parse(String(f.mock.calls[0][1]!.body))).toEqual({ p_item: '1' })
  })

  it('monta a URL com select, filtros e ordem', async () => {
    const f = fetchFalso()
    const rest = criarClienteRest({ url: 'https://abc.supabase.co/', chave: 'k', fetch: f })
    await rest.get('tarefas', { select: 'id,titulo', projeto_id: 'eq.123', order: 'prazo.asc.nullslast' })
    const u = new URL(String(f.mock.calls[0][0]))
    expect(u.origin + u.pathname).toBe('https://abc.supabase.co/rest/v1/tarefas')
    expect(u.searchParams.get('select')).toBe('id,titulo')
    expect(u.searchParams.get('projeto_id')).toBe('eq.123')
    expect(u.searchParams.get('order')).toBe('prazo.asc.nullslast')
  })

  it('post e patch pedem a linha de volta', async () => {
    const f = fetchFalso({ corpo: [{ id: '1' }] })
    const rest = criarClienteRest({ url: 'https://abc.supabase.co', chave: 'k', fetch: f })
    const linha = await rest.post('tarefas', { titulo: 'x' })
    expect(linha).toEqual({ id: '1' })
    const init = f.mock.calls[0][1]!
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('prefer')).toContain('return=representation')
    expect(JSON.parse(String(init.body))).toEqual({ titulo: 'x' })
    await rest.patch('tarefas', { id: 'eq.1' }, { status: 'concluida' })
    expect(String(f.mock.calls[1][0])).toContain('id=eq.1')
    expect(f.mock.calls[1][1]!.method).toBe('PATCH')
  })

  it('erro do PostgREST vira mensagem legível', async () => {
    const f = fetchFalso({ status: 400, corpo: { message: 'violates check constraint', code: '23514' } })
    const rest = criarClienteRest({ url: 'https://abc.supabase.co', chave: 'k', fetch: f })
    await expect(rest.get('tarefas', {})).rejects.toThrow(/violates check constraint/)
  })

  it('401 explica que é a chave', async () => {
    const f = fetchFalso({ status: 401, corpo: { message: 'Invalid API key' } })
    const rest = criarClienteRest({ url: 'https://abc.supabase.co', chave: 'k', fetch: f })
    await expect(rest.get('tarefas', {})).rejects.toThrow(/chave/i)
  })

  it('falha de rede explica o ambiente', async () => {
    const f = vi.fn(async () => { throw new TypeError('fetch failed') })
    const rest = criarClienteRest({ url: 'https://abc.supabase.co', chave: 'k', fetch: f })
    await expect(rest.get('tarefas', {})).rejects.toThrow(/central-projetos/)
  })

  it('sem SUPABASE_URL falha com mensagem clara', () => {
    expect(() => criarClienteRest({ url: undefined, fetch: fetchFalso() })).toThrow(/SUPABASE_URL/)
  })
})
