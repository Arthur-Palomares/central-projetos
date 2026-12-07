// WhatsApp, só leitura (etapa 4).
//
// A ponte (ponte/ponte.py, numa VM grátis do Google Cloud) lê o banco local do bridge e
// entrega aqui, pelo servidor da Central, três coisas:
//   - a lista de conversas (só id e nome), para o Arthur liberar em Ajustes → WhatsApp;
//   - as mensagens novas, SÓ das conversas liberadas (a ponte pergunta quais são);
//   - um pulso a cada poucos minutos, que também dispara o aviso de "sem resposta" e a
//     limpeza das mensagens com mais de 90 dias.
// Mesmo que a ponte mande mensagem de conversa não liberada, ela é descartada aqui.

import { criarDados } from './dados.ts'
import { hojeSP } from './datas.ts'
import { falha } from './regras.ts'
import type { Rest } from './supabase-rest.ts'

export const HORAS_SEM_RESPOSTA = 4
export const DIAS_GUARDA = 90
/** Sem pulso há mais que isso, a ponte é dada como caída. */
export const MINUTOS_PONTE_CAIDA = 30

export type TipoMensagem = 'texto' | 'audio' | 'imagem' | 'video' | 'documento' | 'figurinha' | 'outro'

export type Conversa = {
  id: string
  jid: string
  nome: string | null
  grupo: boolean
  liberada: boolean
  projeto_id: string | null
  cliente_id: string | null
  pessoa_id: string | null
  avisar_sem_resposta: boolean
  ultima_em: string | null
  ultima_de_mim: boolean | null
  ultima_recebida_em: string | null
  avisado_ate: string | null
}

export type Mensagem = {
  id: string
  conversa_id: string
  mensagem_id: string
  de_mim: boolean
  autor: string | null
  texto: string | null
  tipo: TipoMensagem
  enviada_em: string
}

export type EntradaConversa = { jid?: string; nome?: string | null }
export type EntradaMensagem = {
  jid?: string
  mensagem_id?: string
  de_mim?: boolean
  autor?: string | null
  texto?: string | null
  tipo?: string | null
  enviada_em?: string
}

export type Ponte = { ultimo_pulso: string | null; conectado: boolean | null; versao: string | null; detalhe?: unknown }

export type SituacaoPonte = {
  nunca: boolean
  caida: boolean
  desconectada: boolean
  ultimoPulso: string | null
  versao: string | null
}

const JID = /^[0-9A-Za-z._:-]+@(s\.whatsapp\.net|g\.us|lid)$/

/** Tipo de mídia do bridge (media_type) → tipo da Central. */
export function tipoMensagem(t: string | null | undefined): TipoMensagem {
  const x = (t ?? '').trim().toLowerCase()
  if (!x || x === 'text' || x === 'texto') return 'texto'
  if (x === 'audio' || x === 'ptt' || x === 'voice') return 'audio'
  if (x === 'image' || x === 'imagem') return 'imagem'
  if (x === 'video') return 'video'
  if (x === 'document' || x === 'documento') return 'documento'
  if (x === 'sticker' || x === 'figurinha') return 'figurinha'
  return 'outro'
}

export const ROTULO_TIPO: Record<TipoMensagem, string> = {
  texto: '', audio: '[áudio]', imagem: '[imagem]', video: '[vídeo]', documento: '[documento]', figurinha: '[figurinha]', outro: '[mídia]',
}

/** Texto da mensagem para mostrar: mídia aparece como "[áudio]", com a legenda se houver. */
export function textoMensagem(m: Pick<Mensagem, 'texto' | 'tipo'>): string {
  const t = m.texto?.trim() ?? ''
  const r = ROTULO_TIPO[m.tipo] ?? ''
  return [r, t].filter(Boolean).join(' ') || '[vazia]'
}

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN)
const iso = (v: string) => new Date(v).toISOString()

export function criarWhatsapp(rest: Rest, agora: () => Date = () => new Date()) {
  const dados = criarDados(rest, agora)

  async function todas(): Promise<Conversa[]> {
    return rest.get<Conversa>('whatsapp_conversas', { select: '*' })
  }

  async function resolverAutomaticos(conversa_id: string) {
    await rest.patch('retornos', { conversa_id: `eq.${conversa_id}`, automatico: 'eq.true', status: 'eq.aberto' }, { status: 'resolvido' })
  }

  return {
    /** jids das conversas liberadas: a ponte só manda mensagens destas. */
    async liberadas(): Promise<string[]> {
      const c = await rest.get<Conversa>('whatsapp_conversas', { select: 'jid', liberada: 'eq.true' })
      return c.map((x) => x.jid).sort()
    },

    async conversas(): Promise<Conversa[]> {
      const c = await todas()
      return c.sort((a, b) => Number(b.liberada) - Number(a.liberada) || ms(b.ultima_em ?? null) - ms(a.ultima_em ?? null) || (a.nome ?? '').localeCompare(b.nome ?? ''))
    },

    /** Lista de conversas que a ponte vê: só id e nome. Novas entram bloqueadas. */
    async registrarConversas(itens: EntradaConversa[]): Promise<{ novas: number; atualizadas: number }> {
      const atuais = new Map((await todas()).map((c) => [c.jid, c]))
      let novas = 0
      let atualizadas = 0
      for (const i of itens ?? []) {
        const jid = i.jid?.trim() ?? ''
        if (!JID.test(jid)) continue
        const nome = i.nome?.trim().slice(0, 200) || null
        const atual = atuais.get(jid)
        if (!atual) {
          const grupo = jid.endsWith('@g.us')
          const nova = await rest.post<Conversa>('whatsapp_conversas', { jid, nome, grupo, liberada: false, avisar_sem_resposta: !grupo })
          atuais.set(jid, nova)
          novas++
        } else if (nome && nome !== atual.nome) {
          await rest.patch('whatsapp_conversas', { id: `eq.${atual.id}` }, { nome })
          atual.nome = nome
          atualizadas++
        }
      }
      return { novas, atualizadas }
    },

    /** Liberar ou bloquear e dizer de qual projeto, cliente e pessoa é a conversa. */
    async configurarConversa(
      id: string,
      m: { liberada?: boolean; projeto?: string | null; cliente?: string | null; pessoa?: string | null; avisar?: boolean },
    ): Promise<Conversa> {
      const [atual] = await rest.get<Conversa>('whatsapp_conversas', { select: '*', id: `eq.${id}` })
      if (!atual) falha('Conversa não encontrada.')
      const cad = await dados.cadastro()
      const projeto_id = m.projeto === undefined ? atual.projeto_id : m.projeto ? cad.projeto(m.projeto).id : null

      let cliente_id: string | null
      if (m.cliente === undefined) {
        const c = atual.cliente_id ? cad.cli.get(atual.cliente_id) : null
        cliente_id = c && c.projeto_id === projeto_id ? c.id : null
      } else if (!m.cliente || m.cliente === 'geral') {
        cliente_id = null
      } else {
        const c = cad.cli.get(m.cliente) ?? cad.clientes.find((x) => x.slug === m.cliente || x.nome === m.cliente)
        if (!c) falha('Cliente não encontrado.')
        if (c.projeto_id !== projeto_id) falha(`O cliente ${c.nome} é de outro projeto.`)
        cliente_id = c.id
      }

      let pessoa_id: string | null
      if (m.pessoa === undefined) {
        const p = atual.pessoa_id ? cad.pes.get(atual.pessoa_id) : null
        pessoa_id = p && (!p.projeto_id || p.projeto_id === projeto_id) ? p.id : null
      } else if (!m.pessoa) {
        pessoa_id = null
      } else {
        const p = cad.pes.get(m.pessoa) ?? cad.pessoas.find((x) => x.nome === m.pessoa)
        if (!p) falha('Pessoa não encontrada.')
        if (p.projeto_id && p.projeto_id !== projeto_id) falha(`${p.nome} é de outro projeto.`)
        pessoa_id = p.id
      }

      const liberada = m.liberada ?? atual.liberada
      if (liberada && !projeto_id) falha('Para liberar a conversa, escolha o projeto.')
      const corpo: Record<string, unknown> = { liberada, projeto_id, cliente_id, pessoa_id }
      if (m.avisar !== undefined) corpo.avisar_sem_resposta = m.avisar
      const [r] = await rest.patch<Conversa>('whatsapp_conversas', { id: `eq.${id}` }, corpo)
      return r
    },

    /** Mensagens novas que a ponte entrega. Só conversa liberada entra; repetida não duplica. */
    async receberMensagens(itens: EntradaMensagem[]): Promise<{ gravadas: number; repetidas: number; ignoradas: number }> {
      const conversas = new Map((await todas()).map((c) => [c.jid, c]))
      let gravadas = 0
      let repetidas = 0
      let ignoradas = 0
      const mexidas = new Set<Conversa>()
      const vistas = new Set<string>()
      for (const i of itens ?? []) {
        const c = conversas.get(i.jid?.trim() ?? '')
        const mensagem_id = i.mensagem_id?.trim() ?? ''
        const quando = ms(i.enviada_em)
        if (!c || !c.liberada || !mensagem_id || mensagem_id.length > 200 || !Number.isFinite(quando)) {
          ignoradas++
          continue
        }
        const chave = `${c.id}|${mensagem_id}`
        if (vistas.has(chave)) {
          repetidas++
          continue
        }
        vistas.add(chave)
        const [ja] = await rest.get('mensagens_whatsapp', { select: 'id', conversa_id: `eq.${c.id}`, mensagem_id: `eq.${mensagem_id}` })
        if (ja) {
          repetidas++
          continue
        }
        const enviada_em = iso(i.enviada_em!)
        const de_mim = !!i.de_mim
        await rest.post('mensagens_whatsapp', {
          conversa_id: c.id,
          mensagem_id,
          de_mim,
          autor: i.autor?.trim().slice(0, 200) || null,
          texto: i.texto?.slice(0, 20000) || null,
          tipo: tipoMensagem(i.tipo),
          enviada_em,
        })
        gravadas++
        if (!c.ultima_em || quando > ms(c.ultima_em)) {
          c.ultima_em = enviada_em
          c.ultima_de_mim = de_mim
          mexidas.add(c)
        }
        if (!de_mim && (!c.ultima_recebida_em || quando > ms(c.ultima_recebida_em))) {
          c.ultima_recebida_em = enviada_em
          mexidas.add(c)
        }
      }
      for (const c of mexidas) {
        await rest.patch('whatsapp_conversas', { id: `eq.${c.id}` }, {
          ultima_em: c.ultima_em, ultima_de_mim: c.ultima_de_mim, ultima_recebida_em: c.ultima_recebida_em ?? null,
        })
        if (c.ultima_de_mim) await resolverAutomaticos(c.id)
      }
      return { gravadas, repetidas, ignoradas }
    },

    /**
     * Conversas liberadas em que a última mensagem é de outra pessoa há mais de 4 horas
     * (noite e fim de semana contam) viram um retorno "sem resposta". Um aviso por vez:
     * enquanto houver um aberto, não cria outro; e a mesma mensagem não avisa duas vezes.
     */
    async verificarSemResposta(): Promise<number> {
      const limite = agora().getTime() - HORAS_SEM_RESPOSTA * 3600_000
      const alvo = (await todas()).filter(
        (c) => c.liberada && c.avisar_sem_resposta && c.projeto_id && c.ultima_de_mim === false &&
          ms(c.ultima_recebida_em) <= limite && !(ms(c.avisado_ate) >= ms(c.ultima_recebida_em)),
      )
      let criados = 0
      for (const c of alvo) {
        const [aberto] = await rest.get('retornos', { select: 'id', conversa_id: `eq.${c.id}`, automatico: 'eq.true', status: 'eq.aberto' })
        if (!aberto) {
          const [ult] = await rest.get<Mensagem>('mensagens_whatsapp', {
            select: 'texto,tipo,autor', conversa_id: `eq.${c.id}`, de_mim: 'eq.false', order: 'enviada_em.desc', limit: '1',
          })
          const trecho = ult ? textoMensagem(ult).replace(/\s+/g, ' ').slice(0, 140) : ''
          await rest.post('retornos', {
            tipo: 'sem_resposta',
            assunto: `${c.nome ?? 'Conversa'} sem resposta no WhatsApp${trecho ? `: "${trecho}"` : ''}`.slice(0, 300),
            projeto_id: c.projeto_id,
            cliente_id: c.cliente_id,
            pessoa_id: c.pessoa_id,
            conversa_id: c.id,
            automatico: true,
            status: 'aberto',
          })
          criados++
        }
        await rest.patch('whatsapp_conversas', { id: `eq.${c.id}` }, { avisado_ate: c.ultima_recebida_em })
      }
      return criados
    },

    /** Sinal de vida da ponte. Aproveita para checar "sem resposta" e apagar o que passou de 90 dias. */
    async pulso(p: { conectado?: boolean; versao?: string | null; detalhe?: unknown }) {
      await rest.patch('ponte_whatsapp', { id: 'eq.true' }, {
        ultimo_pulso: agora().toISOString(),
        conectado: !!p.conectado,
        versao: p.versao?.toString().slice(0, 120) ?? null,
        detalhe: p.detalhe ?? null,
      })
      const semResposta = await this.verificarSemResposta()
      const corte = new Date(agora().getTime() - DIAS_GUARDA * 86400_000).toISOString()
      const apagadas = await rest.delete('mensagens_whatsapp', { enviada_em: `lt.${corte}` })
      return { semResposta, apagadas }
    },

    async situacao(): Promise<SituacaoPonte> {
      const [p] = await rest.get<Ponte>('ponte_whatsapp', { select: '*' })
      const ultimo = p?.ultimo_pulso ?? null
      if (!ultimo) return { nunca: true, caida: false, desconectada: false, ultimoPulso: null, versao: p?.versao ?? null }
      const caida = agora().getTime() - ms(ultimo) > MINUTOS_PONTE_CAIDA * 60_000
      return { nunca: false, caida, desconectada: !caida && p.conectado === false, ultimoPulso: ultimo, versao: p.versao ?? null }
    },

    /** Mensagens das conversas liberadas, para o Claude ler. Sempre de um projeto ou conversa. */
    async mensagens(f: { projeto?: string; conversa?: string; desde?: string; limite?: number }) {
      const cad = await dados.cadastro()
      let conv = (await todas()).filter((c) => c.liberada)
      if (f.projeto) {
        const p = cad.projeto(f.projeto)
        conv = conv.filter((c) => c.projeto_id === p.id)
      }
      if (f.conversa) {
        const t = f.conversa.trim().toLowerCase()
        conv = conv.filter((c) => c.id === f.conversa || (c.nome ?? '').toLowerCase().includes(t) ||
          (c.pessoa_id && (cad.nomePessoa(c.pessoa_id) ?? '').toLowerCase().includes(t)))
      }
      if (!conv.length) return []
      const desde = f.desde ?? hojeSP(new Date(agora().getTime() - 86400_000))
      const params: Record<string, string> = {
        select: '*',
        conversa_id: `in.(${conv.map((c) => c.id).join(',')})`,
        enviada_em: `gte.${new Date(`${desde}T00:00:00-03:00`).toISOString()}`,
        order: 'enviada_em.asc',
        limit: String(Math.min(Math.max(f.limite ?? 300, 1), 1000)),
      }
      const porId = new Map(conv.map((c) => [c.id, c]))
      return (await rest.get<Mensagem>('mensagens_whatsapp', params)).map((m) => {
        const c = porId.get(m.conversa_id)!
        return { ...m, conversa: c.nome ?? c.jid, projeto_id: c.projeto_id!, cliente_id: c.cliente_id, pessoa_id: c.pessoa_id, grupo: c.grupo }
      })
    },
  }
}
