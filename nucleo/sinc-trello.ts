// Sincronização do Trello → Central (só leitura no Trello).
//
// Card novo (atribuído ao Arthur, fora de lista de concluído) → item na caixa de entrada.
// Card já na Central → acompanha o Trello sem duplicar:
//   - sugestão ainda não triada: texto e dados novos;
//   - tarefa: título e prazo seguem o Trello QUANDO MUDAM LÁ (compara com origem_dados,
//     o último estado visto), e o que o Arthur editou na Central fica;
//   - card fechado (arquivado, excluído, prazo marcado como feito, lista de concluído):
//     ganha a marca "fechado", e a tarefa NÃO é concluída sozinha.
// Sugestão descartada ou aceita como retorno não é tocada.
// O mesmo código serve o cron da Vercel, o botão do app e o Conector.

import { criarDados } from './dados.ts'
import { fmtDataHoraSP, fmtDM, hojeSP } from './datas.ts'
import { normalizar } from './nomes.ts'
import { falha } from './regras.ts'
import type { Rest } from './supabase-rest.ts'
import type { DadosTrello, ItemCaixa, QuadroConfig, Sincronizacao, Tarefa } from './tipos.ts'
import { ErroTrello, type CartaoTrello, type Trello } from './trello.ts'

/** Listas com cara de "pronto": os cards nelas não viram sugestão e marcam a tarefa como fechada. */
const LISTA_CONCLUIDA = /conclu|done|feito|finaliz|entregue|arquiv/

/** Quantos cards sumidos conferimos um a um por execução (limite de pedidos do Trello). */
const MAX_CONSULTAS = 30

export type ResultadoSinc = {
  id: string
  criadas: number
  atualizadas: number
  fechadas: number
  avisos: string[]
  quadros: { nome: string; cartoes: number; erro?: string }[]
  erro: string | null
  usuario?: string
}

export function dadosDoCartao(c: CartaoTrello, quadroNome: string, lista: string): DadosTrello {
  const motivo: DadosTrello['motivo'] = c.closed
    ? 'arquivado'
    : c.due && c.dueComplete
      ? 'concluido'
      : LISTA_CONCLUIDA.test(normalizar(lista))
        ? 'lista_concluida'
        : null
  return {
    quadro: c.idBoard,
    quadro_nome: quadroNome,
    lista,
    titulo: c.name.trim().slice(0, 200) || '(card sem título)',
    prazo: c.due ? hojeSP(new Date(c.due)) : null,
    fechado: motivo != null,
    motivo,
  }
}

/** Texto do item na caixa: título na 1ª linha (vira o título da tarefa), depois onde está e a descrição. */
export function textoDoCartao(desc: string, d: DadosTrello): string {
  const onde = `Trello · ${d.quadro_nome ?? 'quadro'} › ${d.lista || 'lista'}${d.prazo ? ` · prazo ${fmtDM(d.prazo)}` : ''}`
  const cabeca = `${d.titulo}\n${onde}`
  const corpo = desc.trim()
  if (!corpo) return cabeca
  const max = 4000 - cabeca.length - 2
  return `${cabeca}\n\n${corpo.length > max ? `${corpo.slice(0, max - 1)}…` : corpo}`
}

export type SituacaoTrello = {
  tom: 'ok' | 'aviso' | 'erro'
  nunca: boolean
  quando: string | null
  erro: string | null
  velha: boolean
  criadas: number
  atualizadas: number
  fechadas: number
}

/** Situação da última sincronização, para o app e para o resumo. Null se o Trello não está em uso. */
export function situacaoTrello(s: Sincronizacao | null, temQuadros: boolean, agora: Date = new Date()): SituacaoTrello | null {
  if (!s && !temQuadros) return null
  if (!s) return { tom: 'aviso', nunca: true, quando: null, erro: null, velha: false, criadas: 0, atualizadas: 0, fechadas: 0 }
  const velha = agora.getTime() - new Date(s.inicio).getTime() > 36 * 3600e3
  return {
    tom: s.erro ? 'erro' : velha ? 'aviso' : 'ok',
    nunca: false,
    quando: fmtDataHoraSP(s.inicio),
    erro: s.erro,
    velha,
    criadas: s.criadas ?? 0,
    atualizadas: s.atualizadas ?? 0,
    fechadas: s.detalhe?.fechadas ?? 0,
  }
}

function chave(d: DadosTrello | null | undefined): string {
  if (!d) return ''
  return JSON.stringify([d.quadro, d.quadro_nome ?? null, d.lista, d.titulo, d.prazo, !!d.fechado, d.motivo ?? null])
}

function ehDuplicado(e: unknown): boolean {
  return e instanceof Error && /duplicate key|23505|409/i.test(e.message)
}

export function criarSincTrello(rest: Rest, agora: () => Date = () => new Date()) {
  async function quadros(): Promise<QuadroConfig[]> {
    const qs = await rest.get<QuadroConfig>('trello_quadros', { select: '*', order: 'nome' })
    return qs.sort((a, b) => a.nome.localeCompare(b.nome))
  }

  async function ultima(): Promise<Sincronizacao | null> {
    const [s] = await rest.get<Sincronizacao>('sincronizacoes', { select: '*', fonte: 'eq.trello', order: 'inicio.desc', limit: '1' })
    return s ?? null
  }

  async function salvarQuadro(i: {
    quadro_id: string; nome: string; url?: string | null; projeto: string; cliente?: string | null; so_meus?: boolean; ativo?: boolean
  }): Promise<QuadroConfig> {
    const quadro_id = i.quadro_id?.trim() || falha('Escolha um quadro do Trello.')
    const nome = i.nome?.trim() || falha('O quadro precisa de um nome.')
    const cad = await criarDados(rest, agora).cadastro()
    const p = cad.projeto(i.projeto)
    const c = cad.clienteOuGeral(i.cliente, p)
    const linha = {
      quadro_id, nome: nome.slice(0, 200), url: i.url?.trim() || null, projeto_id: p.id, cliente_id: c?.id ?? null,
      so_meus: i.so_meus ?? true, ativo: i.ativo ?? true,
    }
    const [existe] = await rest.get<QuadroConfig>('trello_quadros', { select: '*', quadro_id: `eq.${quadro_id}` })
    if (existe) return (await rest.patch<QuadroConfig>('trello_quadros', { id: `eq.${existe.id}` }, linha))[0]
    return rest.post<QuadroConfig>('trello_quadros', linha)
  }

  async function removerQuadro(id: string): Promise<void> {
    const n = await rest.delete('trello_quadros', { id: `eq.${id}` })
    if (!n) falha('Quadro não encontrado.')
  }

  async function sincronizar(trello: Trello): Promise<ResultadoSinc> {
    const reg = await rest.post<Sincronizacao>('sincronizacoes', { fonte: 'trello', inicio: agora().toISOString() })
    const r: ResultadoSinc = { id: reg.id, criadas: 0, atualizadas: 0, fechadas: 0, avisos: [], quadros: [], erro: null }
    const semAcesso: string[] = []

    async function atualizarTarefa(t: Tarefa, novo: DadosTrello, url: string | null) {
      const antigo = t.origem_dados ?? null
      const m: Record<string, unknown> = {}
      if (antigo) {
        if (novo.titulo !== antigo.titulo) m.titulo = novo.titulo
        if (novo.prazo !== antigo.prazo) m.prazo = novo.prazo
      } else if (!t.prazo && novo.prazo) {
        m.prazo = novo.prazo
      }
      if (url && url !== t.origem_url) m.origem_url = url
      if (chave(antigo) !== chave(novo)) m.origem_dados = novo
      if (!Object.keys(m).length) return
      await rest.patch('tarefas', { id: `eq.${t.id}` }, m)
      if (novo.fechado && !antigo?.fechado) r.fechadas++
      r.atualizadas++
    }

    async function atualizarItem(it: ItemCaixa, novo: DadosTrello, texto: string | null, url: string | null) {
      if (it.status !== 'nova') return
      const m: Record<string, unknown> = {}
      if (texto && texto !== it.texto) m.texto = texto
      if (url && url !== it.origem_url) m.origem_url = url
      if (chave(it.origem_dados) !== chave(novo)) m.origem_dados = novo
      if (!Object.keys(m).length) return
      await rest.patch('caixa_entrada', { id: `eq.${it.id}` }, m)
      if (novo.fechado && !it.origem_dados?.fechado) r.fechadas++
      r.atualizadas++
    }

    try {
      const eu = await trello.eu()
      r.usuario = eu.username
      const ativos = (await quadros()).filter((q) => q.ativo)
      if (!ativos.length) r.avisos.push('Nenhum quadro do Trello escolhido. Escolha em Ajustes → Trello.')

      const [tarefas, itens] = await Promise.all([
        rest.get<Tarefa>('tarefas', { select: 'id,titulo,prazo,status,origem_ref,origem_url,origem_dados', origem: 'eq.trello' }),
        rest.get<ItemCaixa>('caixa_entrada', { select: 'id,status,texto,origem_ref,origem_url,origem_dados', origem: 'eq.trello' }),
      ])
      const tarefaDo = new Map(tarefas.filter((t) => t.origem_ref).map((t) => [t.origem_ref!, t]))
      const itemDo = new Map(itens.filter((i) => i.origem_ref).map((i) => [i.origem_ref!, i]))
      const vistos = new Set<string>()
      const lidos = new Map<string, { q: QuadroConfig; lista: Map<string, string> }>()

      for (const q of ativos) {
        try {
          const [listas, cartoes] = await Promise.all([trello.listas(q.quadro_id), trello.cartoes(q.quadro_id)])
          const lista = new Map(listas.map((l) => [l.id, l.name]))
          lidos.set(q.quadro_id, { q, lista })
          let relevantes = 0
          for (const c of cartoes) {
            const tarefa = tarefaDo.get(c.id)
            const item = itemDo.get(c.id)
            const meu = !q.so_meus || c.idMembers.includes(eu.id)
            const naLista = !q.listas?.length || q.listas.includes(c.idList)
            if (!tarefa && !item && !(meu && naLista)) continue
            vistos.add(c.id)
            const novo = dadosDoCartao(c, q.nome, lista.get(c.idList) ?? '')
            if (tarefa) await atualizarTarefa(tarefa, novo, c.shortUrl)
            else if (item) await atualizarItem(item, novo, textoDoCartao(c.desc ?? '', novo), c.shortUrl)
            else if (!novo.fechado) {
              try {
                await rest.post('caixa_entrada', {
                  texto: textoDoCartao(c.desc ?? '', novo),
                  projeto_id: q.projeto_id,
                  cliente_id: q.cliente_id,
                  pessoa_id: null,
                  origem: 'trello',
                  origem_ref: c.id,
                  origem_url: c.shortUrl,
                  origem_dados: novo,
                  status: 'nova',
                })
                r.criadas++
              } catch (e) {
                if (!ehDuplicado(e)) throw e
              }
            }
            if (!novo.fechado) relevantes++
          }
          r.quadros.push({ nome: q.nome, cartoes: relevantes })
        } catch (e) {
          if (!(e instanceof ErroTrello) || e.tipo !== 'sem_acesso') throw e
          r.quadros.push({ nome: q.nome, cartoes: 0, erro: e.message })
          semAcesso.push(`${q.nome}: ${e.message}`)
        }
      }

      // Cards acompanhados que não vieram entre os abertos: arquivados, excluídos ou movidos.
      const sumidos = [
        ...tarefas.filter((t) => t.status !== 'concluida').map((t) => ({ tipo: 'tarefa' as const, t })),
        ...itens.filter((i) => i.status === 'nova').map((i) => ({ tipo: 'item' as const, i })),
      ].filter((x) => {
        const o = x.tipo === 'tarefa' ? x.t : x.i
        if (!o.origem_ref || vistos.has(o.origem_ref) || o.origem_dados?.fechado) return false
        const quadro = o.origem_dados?.quadro
        return !quadro || lidos.has(quadro) // quadro sem acesso ou fora da lista: não mexe
      })
      let consultas = 0
      for (const x of sumidos) {
        if (consultas >= MAX_CONSULTAS) {
          r.avisos.push(`Faltou conferir ${sumidos.length - consultas} cards fechados ou movidos; a próxima sincronização continua.`)
          break
        }
        consultas++
        const o = x.tipo === 'tarefa' ? x.t : x.i
        let c: CartaoTrello | null
        try {
          c = await trello.cartao(o.origem_ref!)
        } catch (e) {
          if (e instanceof ErroTrello && e.tipo === 'sem_acesso') continue
          throw e
        }
        let novo: DadosTrello
        if (c) {
          const base = lidos.get(c.idBoard)
          if (!base) continue // foi para um quadro que não sincronizamos
          novo = dadosDoCartao(c, base.q.nome, base.lista.get(c.idList) ?? '')
        } else {
          const ant = o.origem_dados
          const titulo = x.tipo === 'tarefa' ? x.t.titulo : x.i.texto.split('\n')[0]
          novo = {
            quadro: ant?.quadro ?? '', quadro_nome: ant?.quadro_nome, lista: ant?.lista ?? '', titulo: ant?.titulo ?? titulo,
            prazo: ant?.prazo ?? null, fechado: true, motivo: 'excluido',
          }
        }
        if (x.tipo === 'tarefa') await atualizarTarefa(x.t, novo, c?.shortUrl ?? null)
        else await atualizarItem(x.i, novo, c ? textoDoCartao(c.desc ?? '', novo) : null, c?.shortUrl ?? null)
      }
      if (semAcesso.length) r.erro = semAcesso.join(' · ')
    } catch (e) {
      r.erro = e instanceof Error ? e.message : 'A sincronização do Trello falhou.'
    }

    await rest.patch('sincronizacoes', { id: `eq.${reg.id}` }, {
      fim: agora().toISOString(),
      criadas: r.criadas,
      atualizadas: r.atualizadas,
      erro: r.erro,
      detalhe: { fechadas: r.fechadas, avisos: r.avisos, quadros: r.quadros, usuario: r.usuario ?? null },
    })
    return r
  }

  return { quadros, ultima, salvarQuadro, removerQuadro, sincronizar }
}

export type SincTrello = ReturnType<typeof criarSincTrello>
