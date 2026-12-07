// Cliente mínimo da API REST do Supabase (PostgREST), só com fetch.
//
// A chave (secreta sb_secret_... ou publicável sb_publishable_...) vai SÓ no cabeçalho
// `apikey`. Mandar a chave em `Authorization: Bearer` dá erro de JWT. Na nuvem, o proxy
// do ambiente `central-projetos` injeta a chave real nesse cabeçalho; por isso, sem chave
// local, NÃO mandamos o cabeçalho (o proxy não sobrescreve um `apikey` que já exista).
//
// No app, quem lê é o Arthur logado: além da chave publicável vai o token da sessão em
// `Authorization: Bearer <token>`, e a RLS (privado.eh_dono) decide o que ele vê.

export interface Rest {
  get<T = Record<string, unknown>>(tabela: string, params?: Record<string, string>): Promise<T[]>
  post<T = Record<string, unknown>>(tabela: string, corpo: Record<string, unknown>): Promise<T>
  patch<T = Record<string, unknown>>(tabela: string, filtros: Record<string, string>, corpo: Record<string, unknown>): Promise<T[]>
  delete(tabela: string, filtros: Record<string, string>): Promise<number>
  /** Chama uma função do banco (POST /rest/v1/rpc/<fn>). */
  rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T>
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export function criarClienteRest(opcoes: { url?: string; chave?: string; token?: string; fetch?: Fetch }): Rest {
  const base = opcoes.url?.trim().replace(/\/+$/, '')
  if (!base) {
    throw new Error(
      'SUPABASE_URL não definida. Na nuvem, abra a conversa no ambiente "central-projetos". ' +
        'No PC, defina SUPABASE_URL e SUPABASE_SECRET_KEY (veja .env.example).',
    )
  }
  const host = new URL(base).host
  const chave = opcoes.chave?.trim()
  const token = opcoes.token?.trim()
  const f: Fetch = opcoes.fetch ?? ((u, i) => fetch(u, i))

  async function pedir(metodo: string, tabela: string, params: Record<string, string>, corpo?: unknown) {
    const url = `${base}/rest/v1/${tabela}${Object.keys(params).length ? `?${new URLSearchParams(params)}` : ''}`
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'central-projetos-script',
    }
    if (chave) headers.apikey = chave
    if (token) headers.Authorization = `Bearer ${token}`
    if (corpo !== undefined) headers['Content-Type'] = 'application/json'
    if (metodo !== 'GET') headers.Prefer = 'return=representation'

    let res: Response
    try {
      res = await f(url, { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo) })
    } catch (e) {
      throw new Error(
        `Sem acesso de rede ao Supabase (${host}): ${(e as Error).message}. ` +
          'Confira se a conversa está no ambiente "central-projetos" e se esse host está liberado na rede.',
      )
    }
    const texto = await res.text()
    if (!res.ok) {
      let msg = texto
      try {
        const j = JSON.parse(texto)
        msg = [j.message, j.details, j.hint].filter(Boolean).join(' · ') || texto
      } catch { /* texto puro */ }
      if (res.status === 401 && token) {
        throw new Error('Sua sessão expirou. Entre de novo.')
      }
      if (res.status === 401) {
        throw new Error(
          `Supabase recusou a chave (401): ${msg}. A chave secreta está faltando ou errada: ` +
            `confira o segredo de rede do host ${host} (cabeçalho apikey) no ambiente "central-projetos". ` +
            'Se acabou de ser salva, espere ~1 minuto e tente de novo.',
        )
      }
      if (res.status === 403 && /blocked|no rule/i.test(msg)) {
        throw new Error(`A rede do ambiente bloqueou ${host}: ${msg}. Libere esse host no ambiente "central-projetos".`)
      }
      throw new Error(`Supabase ${res.status}: ${msg}`)
    }
    return texto ? JSON.parse(texto) : null
  }

  return {
    async get(tabela, params = {}) {
      return (await pedir('GET', tabela, params)) ?? []
    },
    async post(tabela, corpo) {
      const linhas = await pedir('POST', tabela, {}, corpo)
      return Array.isArray(linhas) ? linhas[0] : linhas
    },
    async patch(tabela, filtros, corpo) {
      return (await pedir('PATCH', tabela, filtros, corpo)) ?? []
    },
    async delete(tabela, filtros) {
      const linhas = await pedir('DELETE', tabela, filtros)
      return Array.isArray(linhas) ? linhas.length : 0
    },
    async rpc(fn, args) {
      return (await pedir('POST', `rpc/${fn}`, {}, args)) as never
    },
  }
}
