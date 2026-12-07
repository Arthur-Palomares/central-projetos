// Trello falso em memória: para os testes e para o modo demonstração do app.
// O estado é mutável (cards podem ser criados, mudados, arquivados ou excluídos
// entre uma sincronização e outra), e `semAcesso` simula ter sido removido do quadro.
import { ErroTrello, type CartaoTrello, type EuTrello, type ListaTrello, type QuadroTrello, type Trello } from './trello.ts'

export type EstadoTrello = {
  eu: EuTrello
  quadros: QuadroTrello[]
  listas: Record<string, ListaTrello[]>
  cartoes: CartaoTrello[]
  semAcesso?: string[]
  credencialRecusada?: boolean
}

export function cartaoFalso(c: Partial<CartaoTrello> & Pick<CartaoTrello, 'id' | 'name' | 'idBoard' | 'idList'>): CartaoTrello {
  return {
    desc: '', due: null, dueComplete: false, closed: false, idMembers: [], shortUrl: `https://trello.com/c/${c.id}`, ...c,
  }
}

export function criarTrelloMemoria(estado: EstadoTrello) {
  const chamadas: string[] = []
  function exigirQuadro(id: string) {
    if (estado.credencialRecusada) throw new ErroTrello('credencial', 'O Trello recusou a chave ou o token (401: invalid token).')
    if (estado.semAcesso?.includes(id) || !estado.quadros.some((q) => q.id === id)) {
      throw new ErroTrello('sem_acesso', 'Sem acesso no Trello (401: unauthorized permission requested). Você pode ter sido removido do quadro, ou o quadro foi fechado.')
    }
  }
  const trello: Trello = {
    async eu() {
      chamadas.push('eu')
      if (estado.credencialRecusada) throw new ErroTrello('credencial', 'O Trello recusou a chave ou o token (401: invalid token).')
      return { ...estado.eu }
    },
    async quadros() {
      chamadas.push('quadros')
      if (estado.credencialRecusada) throw new ErroTrello('credencial', 'O Trello recusou a chave ou o token (401: invalid token).')
      return estado.quadros.filter((q) => !q.closed && !estado.semAcesso?.includes(q.id)).map((q) => ({ ...q }))
    },
    async listas(q) {
      chamadas.push(`listas:${q}`)
      exigirQuadro(q)
      return (estado.listas[q] ?? []).map((l) => ({ ...l }))
    },
    async cartoes(q) {
      chamadas.push(`cartoes:${q}`)
      exigirQuadro(q)
      return estado.cartoes.filter((c) => c.idBoard === q && !c.closed).map((c) => ({ ...c, idMembers: [...c.idMembers] }))
    },
    async cartao(id) {
      chamadas.push(`cartao:${id}`)
      const c = estado.cartoes.find((x) => x.id === id)
      if (!c) return null
      exigirQuadro(c.idBoard)
      return { ...c, idMembers: [...c.idMembers] }
    },
  }
  return { trello, estado, chamadas }
}
