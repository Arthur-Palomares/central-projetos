import { describe, expect, it } from 'vitest'
import { criarRestMemoria } from './rest-memoria.ts'
import { criarWhatsapp, tipoMensagem } from './whatsapp.ts'

const P = { leg: 'p-leg', dom: 'p-dom', inj: 'p-inj' }
const RICE = '5511900000001@s.whatsapp.net'
const EDU = '5511900000002@s.whatsapp.net'
const GRUPO = '120363000000000001@g.us'
const ESTRANHO = '5511900000099@s.whatsapp.net'

function base(agora = '2026-12-08T15:00:00Z') {
  const mem = criarRestMemoria({
    projetos: [
      { id: P.leg, slug: 'legion', nome: 'Legion Elite', sigla: 'LE', cor: '#111111', ordem: 4, ativo: true },
      { id: P.dom, slug: 'dominit', nome: 'Dominit', sigla: 'DO', cor: '#222222', ordem: 2, ativo: true },
      { id: P.inj, slug: 'injection', nome: 'Injection', sigla: 'IN', cor: '#333333', ordem: 3, ativo: true },
    ],
    clientes: [{ id: 'c-a', slug: 'injection-a', nome: 'Cliente A', projeto_id: P.inj, ativo: true }],
    pessoas: [
      { id: 'pe-rice', nome: 'Rice Davidson', projeto_id: P.leg },
      { id: 'pe-edu', nome: 'Eduardo', projeto_id: P.dom },
    ],
    whatsapp_conversas: [],
    mensagens_whatsapp: [],
    ponte_whatsapp: [{ id: true, ultimo_pulso: null, conectado: null, versao: null }],
    retornos: [],
  })
  let t = new Date(agora)
  const w = criarWhatsapp(mem.rest, () => t)
  return { ...mem, w, mudarHora: (iso: string) => { t = new Date(iso) } }
}

async function comConversas(b: ReturnType<typeof base>) {
  await b.w.registrarConversas([
    { jid: RICE, nome: 'Rice' },
    { jid: EDU, nome: 'Eduardo Dominit' },
    { jid: GRUPO, nome: 'Tráfego iQuattro' },
    { jid: ESTRANHO, nome: 'Fulano' },
  ])
  const conv = (jid: string) => b.tabelas.whatsapp_conversas.find((c) => c.jid === jid)!
  await b.w.configurarConversa(String(conv(RICE).id), { liberada: true, projeto: P.leg, pessoa: 'pe-rice' })
  await b.w.configurarConversa(String(conv(EDU).id), { liberada: true, projeto: P.dom, pessoa: 'pe-edu' })
  return conv
}

describe('tipoMensagem', () => {
  it('traduz os tipos de mídia do bridge', () => {
    expect(tipoMensagem('')).toBe('texto')
    expect(tipoMensagem(null)).toBe('texto')
    expect(tipoMensagem('audio')).toBe('audio')
    expect(tipoMensagem('image')).toBe('imagem')
    expect(tipoMensagem('video')).toBe('video')
    expect(tipoMensagem('document')).toBe('documento')
    expect(tipoMensagem('sticker')).toBe('figurinha')
    expect(tipoMensagem('qualquer')).toBe('outro')
  })
})

describe('conversas', () => {
  it('registra só nome e id; grupo não avisa sem resposta por padrão', async () => {
    const b = base()
    const r = await b.w.registrarConversas([{ jid: RICE, nome: 'Rice' }, { jid: GRUPO, nome: 'Tráfego iQuattro' }])
    expect(r).toEqual({ novas: 2, atualizadas: 0 })
    const g = b.tabelas.whatsapp_conversas.find((c) => c.jid === GRUPO)!
    expect(g).toMatchObject({ grupo: true, liberada: false, avisar_sem_resposta: false })
    const c = b.tabelas.whatsapp_conversas.find((c) => c.jid === RICE)!
    expect(c).toMatchObject({ grupo: false, liberada: false, avisar_sem_resposta: true })
  })

  it('atualiza o nome sem duplicar e ignora id inválido', async () => {
    const b = base()
    await b.w.registrarConversas([{ jid: RICE, nome: 'Rice' }])
    const r = await b.w.registrarConversas([{ jid: RICE, nome: 'Rice Davidson' }, { jid: RICE, nome: 'Rice Davidson' }, { jid: 'x', nome: 'ruim' }])
    expect(r).toEqual({ novas: 0, atualizadas: 1 })
    expect(b.tabelas.whatsapp_conversas).toHaveLength(1)
    expect(b.tabelas.whatsapp_conversas[0].nome).toBe('Rice Davidson')
  })

  it('liberar exige projeto, e a pessoa precisa ser do mesmo projeto', async () => {
    const b = base()
    await b.w.registrarConversas([{ jid: RICE, nome: 'Rice' }])
    const id = String(b.tabelas.whatsapp_conversas[0].id)
    await expect(b.w.configurarConversa(id, { liberada: true })).rejects.toThrow(/projeto/)
    await expect(b.w.configurarConversa(id, { liberada: true, projeto: P.dom, pessoa: 'pe-rice' })).rejects.toThrow(/outro projeto/)
    await b.w.configurarConversa(id, { liberada: true, projeto: 'legion', pessoa: 'pe-rice' })
    expect(b.tabelas.whatsapp_conversas[0]).toMatchObject({ liberada: true, projeto_id: P.leg, pessoa_id: 'pe-rice', cliente_id: null })
    expect(await b.w.liberadas()).toEqual([RICE])
  })

  it('cliente precisa ser do projeto escolhido', async () => {
    const b = base()
    await b.w.registrarConversas([{ jid: RICE, nome: 'Rice' }])
    const id = String(b.tabelas.whatsapp_conversas[0].id)
    await expect(b.w.configurarConversa(id, { liberada: true, projeto: P.leg, cliente: 'c-a' })).rejects.toThrow(/Cliente A/)
    await b.w.configurarConversa(id, { liberada: true, projeto: P.inj, cliente: 'c-a' })
    expect(b.tabelas.whatsapp_conversas[0]).toMatchObject({ projeto_id: P.inj, cliente_id: 'c-a' })
  })
})

describe('mensagens', () => {
  it('grava só conversa liberada, sem duplicar, e guarda a última de cada lado', async () => {
    const b = base()
    const conv = await comConversas(b)
    const r = await b.w.receberMensagens([
      { jid: RICE, mensagem_id: 'm1', de_mim: false, autor: 'Rice', texto: 'Arthur, sobe a campanha nova?', enviada_em: '2026-12-08T10:00:00Z' },
      { jid: RICE, mensagem_id: 'm1', de_mim: false, autor: 'Rice', texto: 'repetida', enviada_em: '2026-12-08T10:00:00Z' },
      { jid: ESTRANHO, mensagem_id: 'x1', de_mim: false, texto: 'não pode entrar', enviada_em: '2026-12-08T10:00:00Z' },
      { jid: 'desconhecido@s.whatsapp.net', mensagem_id: 'y1', de_mim: false, texto: 'nem esta', enviada_em: '2026-12-08T10:00:00Z' },
      { jid: EDU, mensagem_id: 'e1', de_mim: true, texto: 'Bom dia', tipo: 'audio', enviada_em: '2026-12-08T09:00:00Z' },
    ])
    expect(r).toEqual({ gravadas: 2, repetidas: 1, ignoradas: 2 })
    expect(b.tabelas.mensagens_whatsapp.map((m) => m.mensagem_id).sort()).toEqual(['e1', 'm1'])
    expect(b.tabelas.mensagens_whatsapp.find((m) => m.mensagem_id === 'e1')).toMatchObject({ tipo: 'audio', de_mim: true })
    expect(conv(RICE)).toMatchObject({ ultima_de_mim: false, ultima_recebida_em: '2026-12-08T10:00:00.000Z', ultima_em: '2026-12-08T10:00:00.000Z' })
    expect(conv(EDU)).toMatchObject({ ultima_de_mim: true, ultima_recebida_em: null })
    expect(JSON.stringify(b.tabelas.mensagens_whatsapp)).not.toContain('não pode entrar')
  })

  it('mensagem velha não volta a última da conversa', async () => {
    const b = base()
    const conv = await comConversas(b)
    await b.w.receberMensagens([{ jid: RICE, mensagem_id: 'm2', de_mim: true, texto: 'Já subi', enviada_em: '2026-12-08T11:00:00Z' }])
    await b.w.receberMensagens([{ jid: RICE, mensagem_id: 'm1', de_mim: false, texto: 'Sobe?', enviada_em: '2026-12-08T10:00:00Z' }])
    expect(conv(RICE)).toMatchObject({ ultima_de_mim: true, ultima_em: '2026-12-08T11:00:00.000Z', ultima_recebida_em: '2026-12-08T10:00:00.000Z' })
  })

  it('recusa mensagem sem id ou com data inválida', async () => {
    const b = base()
    await comConversas(b)
    const r = await b.w.receberMensagens([
      { jid: RICE, mensagem_id: '', de_mim: false, texto: 'a', enviada_em: '2026-12-08T10:00:00Z' },
      { jid: RICE, mensagem_id: 'z', de_mim: false, texto: 'a', enviada_em: 'ontem' },
    ])
    expect(r).toEqual({ gravadas: 0, repetidas: 0, ignoradas: 2 })
  })
})

describe('sem resposta', () => {
  it('cria o retorno depois de 4 horas, uma vez só, e resolve quando o Arthur responde', async () => {
    const b = base('2026-12-08T13:00:00Z')
    await comConversas(b)
    await b.w.receberMensagens([{ jid: RICE, mensagem_id: 'm1', de_mim: false, autor: 'Rice', texto: 'Arthur, sobe a campanha nova?', enviada_em: '2026-12-08T10:00:00Z' }])

    expect(await b.w.verificarSemResposta()).toBe(0) // 3 horas
    b.mudarHora('2026-12-08T14:01:00Z')
    expect(await b.w.verificarSemResposta()).toBe(1)
    expect(await b.w.verificarSemResposta()).toBe(0)
    expect(b.tabelas.retornos).toHaveLength(1)
    const r = b.tabelas.retornos[0]
    expect(r).toMatchObject({ tipo: 'sem_resposta', status: 'aberto', projeto_id: P.leg, pessoa_id: 'pe-rice', automatico: true })
    expect(String(r.assunto)).toContain('Rice')
    expect(String(r.assunto)).toContain('sobe a campanha nova')

    // Outra mensagem dele sem resposta: não abre um segundo retorno.
    await b.w.receberMensagens([{ jid: RICE, mensagem_id: 'm2', de_mim: false, texto: 'Oi?', enviada_em: '2026-12-08T14:30:00Z' }])
    b.mudarHora('2026-12-08T19:00:00Z')
    expect(await b.w.verificarSemResposta()).toBe(0)
    expect(b.tabelas.retornos).toHaveLength(1)

    await b.w.receberMensagens([{ jid: RICE, mensagem_id: 'm3', de_mim: true, texto: 'Subi agora', enviada_em: '2026-12-08T19:05:00Z' }])
    expect(b.tabelas.retornos[0].status).toBe('resolvido')
  })

  it('não avisa em conversa não liberada, de grupo ou com aviso desligado; nem repete depois de resolvido à mão', async () => {
    const b = base('2026-12-08T20:00:00Z')
    const conv = await comConversas(b)
    await b.w.configurarConversa(String(conv(GRUPO).id), { liberada: true, projeto: P.leg })
    await b.w.configurarConversa(String(conv(EDU).id), { avisar: false })
    await b.w.receberMensagens([
      { jid: GRUPO, mensagem_id: 'g1', de_mim: false, autor: 'Flávio', texto: 'Pessoal?', enviada_em: '2026-12-08T10:00:00Z' },
      { jid: EDU, mensagem_id: 'e1', de_mim: false, texto: 'Arthur?', enviada_em: '2026-12-08T10:00:00Z' },
      { jid: RICE, mensagem_id: 'r1', de_mim: false, texto: 'Arthur?', enviada_em: '2026-12-08T10:00:00Z' },
    ])
    expect(await b.w.verificarSemResposta()).toBe(1)
    b.tabelas.retornos[0].status = 'resolvido'
    expect(await b.w.verificarSemResposta()).toBe(0)
  })
})

describe('pulso e situação', () => {
  it('registra o pulso, limpa mensagens com mais de 90 dias e diz se a ponte caiu', async () => {
    const b = base('2026-12-08T15:00:00Z')
    await comConversas(b)
    expect((await b.w.situacao()).nunca).toBe(true)
    await b.w.receberMensagens([
      { jid: RICE, mensagem_id: 'velha', de_mim: true, texto: 'antiga', enviada_em: '2026-09-01T10:00:00Z' },
      { jid: RICE, mensagem_id: 'nova', de_mim: true, texto: 'nova', enviada_em: '2026-12-01T10:00:00Z' },
    ])
    const r = await b.w.pulso({ conectado: true, versao: 'ponte 1 · bridge 26c6957' })
    expect(r).toMatchObject({ apagadas: 1 })
    expect(b.tabelas.mensagens_whatsapp.map((m) => m.mensagem_id)).toEqual(['nova'])
    let s = await b.w.situacao()
    expect(s).toMatchObject({ nunca: false, caida: false, desconectada: false })
    b.mudarHora('2026-12-08T15:31:00Z')
    s = await b.w.situacao()
    expect(s.caida).toBe(true)
    await b.w.pulso({ conectado: false })
    expect((await b.w.situacao()).desconectada).toBe(true)
  })
})

describe('leitura para o Claude', () => {
  it('lê as mensagens de um projeto desde uma data, sem misturar projetos', async () => {
    const b = base()
    await comConversas(b)
    await b.w.receberMensagens([
      { jid: RICE, mensagem_id: 'r1', de_mim: false, autor: 'Rice', texto: 'Pedido do Rice', enviada_em: '2026-12-08T10:00:00Z' },
      { jid: RICE, mensagem_id: 'r0', de_mim: false, texto: 'Antigo', enviada_em: '2026-12-01T10:00:00Z' },
      { jid: EDU, mensagem_id: 'e1', de_mim: false, texto: 'Pedido do Eduardo', enviada_em: '2026-12-08T10:00:00Z' },
    ])
    const lista = await b.w.mensagens({ projeto: 'legion', desde: '2026-12-07' })
    expect(lista.map((m) => m.texto)).toEqual(['Pedido do Rice'])
    expect(lista[0]).toMatchObject({ conversa: 'Rice', projeto_id: P.leg, mensagem_id: 'r1' })
  })
})
