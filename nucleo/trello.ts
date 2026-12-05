// Cliente mínimo da API REST do Trello (só leitura), só com fetch.
//
// A chave da API (de um Power-Up no workspace pessoal do Arthur) e o token dele vão no
// cabeçalho `Authorization: OAuth ...`, nunca na URL, para não aparecerem em log.
// O token é gerado com escopo `read`: este código não tem como escrever no Trello.

const BASE = 'https://api.trello.com/1'
const HOST = 'api.trello.com'

export type EuTrello = { id: string; username: string; fullName: string }
export type QuadroTrello = { id: string; name: string; url: string; closed: boolean; shortLink?: string }
export type ListaTrello = { id: string; name: string; closed: boolean }
export type CartaoTrello = {
  id: string
  name: string
  desc: string
  due: string | null
  dueComplete: boolean
  closed: boolean
  idBoard: string
  idList: string
  idMembers: string[]
  shortUrl: string
  dateLastActivity?: string
}

export interface Trello {
  eu(): Promise<EuTrello>
  /** Quadros abertos que o token enxerga (inclusive os de convidado). */
  quadros(): Promise<QuadroTrello[]>
  /** Todas as listas do quadro, inclusive arquivadas (para dar nome a qualquer card). */
  listas(quadroId: string): Promise<ListaTrello[]>
  /** Cards abertos do quadro. */
  cartoes(quadroId: string): Promise<CartaoTrello[]>
  /** Um card pelo id; null se foi excluído. */
  cartao(id: string): Promise<CartaoTrello | null>
}

export type TipoErroTrello = 'credencial' | 'sem_acesso' | 'limite' | 'rede' | 'outro'

export class ErroTrello extends Error {
  constructor(public tipo: TipoErroTrello, mensagem: string) {
    super(mensagem)
    this.name = 'ErroTrello'
  }
}

const CAMPOS_CARTAO = 'name,desc,due,dueComplete,closed,idBoard,idList,idMembers,shortUrl,dateLastActivity'

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export function criarTrello(opcoes: { chave?: string; token?: string; fetch?: Fetch }): Trello {
  const chave = opcoes.chave?.trim()
  const token = opcoes.token?.trim()
  if (!chave) throw new ErroTrello('credencial', 'Falta TRELLO_API_KEY nas variáveis do app (chave do Power-Up no Trello).')
  if (!token) throw new ErroTrello('credencial', 'Falta TRELLO_TOKEN nas variáveis do app (token do Trello com permissão de leitura).')
  const f: Fetch = opcoes.fetch ?? ((u, i) => fetch(u, i))
  const autorizacao = `OAuth oauth_consumer_key="${chave}", oauth_token="${token}"`

  /** `contexto` diz o que um 401/404 significa naquela chamada. */
  async function pedir<T>(caminho: string, params: Record<string, string>, contexto: 'conta' | 'quadro' | 'cartao'): Promise<T | null> {
    const url = `${BASE}${caminho}${Object.keys(params).length ? `?${new URLSearchParams(params)}` : ''}`
    let res: Response
    try {
      res = await f(url, { headers: { Accept: 'application/json', Authorization: autorizacao } })
    } catch (e) {
      throw new ErroTrello('rede', `Sem acesso de rede ao Trello (${HOST}): ${(e as Error).message}.`)
    }
    const texto = await res.text()
    if (res.ok) return texto ? (JSON.parse(texto) as T) : null
    const motivo = texto.slice(0, 200).trim()
    if (res.status === 429) {
      throw new ErroTrello('limite', 'O Trello pediu para esperar (limite de pedidos). Tente de novo em alguns minutos.')
    }
    if (contexto === 'cartao' && (res.status === 404 || res.status === 400)) return null
    if (contexto === 'conta' && res.status === 401) {
      throw new ErroTrello(
        'credencial',
        `O Trello recusou a chave ou o token (401: ${motivo}). Gere um token novo e troque TRELLO_TOKEN na Vercel.`,
      )
    }
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      throw new ErroTrello(
        'sem_acesso',
        `Sem acesso no Trello (${res.status}: ${motivo}). Você pode ter sido removido do quadro, ou o quadro foi fechado.`,
      )
    }
    throw new ErroTrello('outro', `Trello ${res.status}: ${motivo}`)
  }

  return {
    async eu() {
      const r = await pedir<EuTrello>('/members/me', { fields: 'username,fullName' }, 'conta')
      return { id: r!.id, username: r!.username, fullName: r!.fullName }
    },
    async quadros() {
      const r = await pedir<QuadroTrello[]>('/members/me/boards', { filter: 'open', fields: 'name,url,closed,shortLink' }, 'conta')
      return (r ?? []).filter((q) => !q.closed)
    },
    async listas(quadroId) {
      return (await pedir<ListaTrello[]>(`/boards/${encodeURIComponent(quadroId)}/lists`, { filter: 'all', fields: 'name,closed' }, 'quadro')) ?? []
    },
    async cartoes(quadroId) {
      return (await pedir<CartaoTrello[]>(`/boards/${encodeURIComponent(quadroId)}/cards/open`, { fields: CAMPOS_CARTAO }, 'quadro')) ?? []
    },
    async cartao(id) {
      return pedir<CartaoTrello>(`/cards/${encodeURIComponent(id)}`, { fields: CAMPOS_CARTAO }, 'cartao')
    },
  }
}
