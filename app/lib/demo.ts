import 'server-only'
import { hojeSP, segundaDaSemana, somarDias } from '@nucleo/datas.ts'
import { criarRestMemoria } from '@nucleo/rest-memoria.ts'
import type { Rest } from '@nucleo/supabase-rest.ts'
import { cartaoFalso, criarTrelloMemoria } from '@nucleo/trello-memoria.ts'
import type { Trello } from '@nucleo/trello.ts'

// Modo demonstração (CENTRAL_DEMO=1, só fora de produção): dados de exemplo em memória,
// para ver e testar as telas sem login e sem tocar na base real.

type Linha = Record<string, unknown>
const G = globalThis as unknown as { __centralDemo?: Rest; __centralTrelloDemo?: Trello }

function semente(): Record<string, Linha[]> {
  const h = hojeSP()
  const d = (n: number) => somarDias(h, n)
  const ts = (n: number) => new Date(Date.now() + n * 864e5).toISOString()
  const P = { iq: 'p-iq', dom: 'p-dom', inj: 'p-inj', leg: 'p-leg' }
  const seg = segundaDaSemana(h)
  return {
    config_central: [{ id: 1 }],
    projetos: [
      { id: P.iq, slug: 'iquattro', nome: 'IQuattro', sigla: 'IQ', cor: '#EA580C', descricao: 'Freela grande · Flávio e Gustavo · Trello', ordem: 1, ativo: true },
      { id: P.dom, slug: 'dominit', nome: 'Dominit', sigla: 'D', cor: '#16A34A', descricao: 'Emprego principal (TI) · Eduardo · WhatsApp', ordem: 2, ativo: true },
      { id: P.inj, slug: 'injection', nome: 'Injection', sigla: 'IN', cor: '#7C3AED', descricao: 'Sociedade com o Marcos · vários clientes', ordem: 3, ativo: true },
      { id: P.leg, slug: 'legion', nome: 'Legion Elite', sigla: 'LE', cor: '#0891B2', descricao: 'Freela · Rice Davidson · WhatsApp', ordem: 4, ativo: true },
    ],
    clientes: [
      { id: 'c-iq', slug: 'iquattro-propria', nome: 'IQuattro', projeto_id: P.iq, ativo: true },
      { id: 'c-a', slug: 'injection-a', nome: 'Cliente A', projeto_id: P.inj, ativo: true },
      { id: 'c-b', slug: 'injection-b', nome: 'Cliente B', projeto_id: P.inj, ativo: true },
    ],
    pessoas: [
      { id: 'pe-flavio', nome: 'Flávio', projeto_id: P.iq },
      { id: 'pe-gustavo', nome: 'Gustavo', projeto_id: P.iq },
      { id: 'pe-eduardo', nome: 'Eduardo', projeto_id: P.dom },
      { id: 'pe-marcos', nome: 'Marcos Brito', projeto_id: P.inj },
      { id: 'pe-rice', nome: 'Rice Davidson', projeto_id: P.leg },
    ],
    tarefas: [
      { id: 't1', titulo: 'Recarregar saldo do Meta', projeto_id: P.inj, cliente_id: 'c-a', status: 'a_fazer', prazo: d(-1), pediu_id: 'pe-marcos', origem: 'whatsapp', mensagem_origem: 'Arthur, o saldo do Cliente A acaba amanhã, consegue recarregar?', criado_em: ts(-3) },
      { id: 't2', titulo: 'Subir campanha de fim de ano', projeto_id: P.leg, cliente_id: null, status: 'em_andamento', prazo: h, pediu_id: 'pe-rice', origem: 'reuniao', criado_em: ts(-2) },
      { id: 't3', titulo: 'Ajustar layout da página de login', projeto_id: P.iq, cliente_id: null, status: 'a_fazer', prazo: h, pediu_id: 'pe-flavio', origem: 'trello', origem_url: 'https://trello.com/c/exemplo', criado_em: ts(-4) },
      { id: 't4', titulo: 'Novos criativos de dezembro', projeto_id: P.inj, cliente_id: 'c-b', status: 'a_fazer', prazo: d(3), pediu_id: 'pe-marcos', origem: 'whatsapp', criado_em: ts(-1) },
      { id: 't5', titulo: 'Backup do servidor de arquivos', projeto_id: P.dom, cliente_id: null, status: 'aguardando', prazo: d(2), pediu_id: 'pe-eduardo', origem: 'whatsapp', descricao: 'Esperando o Eduardo liberar o acesso.', criado_em: ts(-5) },
      { id: 't6', titulo: 'Revisar palavras negativas', projeto_id: P.inj, cliente_id: null, status: 'a_fazer', prazo: d(5), pediu_id: null, origem: 'manual', criado_em: ts(-1) },
      { id: 't7', titulo: 'Documentar API de pedidos', projeto_id: P.iq, cliente_id: null, status: 'a_fazer', prazo: null, pediu_id: 'pe-gustavo', origem: 'trello', criado_em: ts(-6) },
      { id: 't8', titulo: 'Relatório semanal do Rice', projeto_id: P.leg, cliente_id: null, status: 'a_fazer', prazo: d(10), pediu_id: 'pe-rice', origem: 'claude', criado_em: ts(-1) },
      { id: 't9', titulo: 'Trocar o roteador da recepção', projeto_id: P.dom, cliente_id: null, status: 'concluida', prazo: d(-1), pediu_id: 'pe-eduardo', origem: 'whatsapp', concluido_em: ts(-1), criado_em: ts(-4) },
      { id: 't10', titulo: 'Configurar pixel no site novo', projeto_id: P.inj, cliente_id: 'c-a', status: 'concluida', prazo: d(-2), pediu_id: 'pe-marcos', origem: 'manual', concluido_em: ts(-2), criado_em: ts(-6) },
    ],
    retornos: [
      { id: 'r1', tipo: 'prometido', assunto: 'Orçamento do site novo', projeto_id: P.leg, cliente_id: null, pessoa_id: 'pe-rice', prazo: d(1), status: 'aberto', criado_em: ts(-3) },
      { id: 'r2', tipo: 'sem_resposta', assunto: 'Acesso ao Business Manager', projeto_id: P.inj, cliente_id: 'c-a', pessoa_id: 'pe-marcos', prazo: null, status: 'aberto', criado_em: ts(-5) },
      { id: 'r3', tipo: 'sem_resposta', assunto: 'Prazo da migração do e-mail', projeto_id: P.dom, cliente_id: null, pessoa_id: 'pe-eduardo', prazo: d(-1), status: 'aberto', criado_em: ts(-2) },
    ],
    caixa_entrada: [
      { id: 'cx1', texto: 'Marcos: o Cliente B quer testar anúncio de carrossel na semana que vem, dá pra preparar?', projeto_id: P.inj, cliente_id: 'c-b', pessoa_id: 'pe-marcos', origem: 'whatsapp', status: 'nova', criado_em: ts(-0.2) },
      { id: 'cx2', texto: 'Lembrar de pedir ao Flávio o acesso ao staging', projeto_id: P.iq, cliente_id: null, pessoa_id: null, origem: 'audio', status: 'nova', criado_em: ts(-0.5) },
    ],
    relatorios: [
      { id: 'rel1', projeto_id: P.inj, cliente_id: 'c-a', semana: somarDias(seg, -7), investimento: 1250, resultados: 48, tipo_resultado: 'leads', custo_por_resultado: 26.04, variacao_pct: -12, feito: 'Pausei 2 anúncios com custo alto\nSubi 3 criativos novos\nAjustei o público para 25–45', proxima: 'Testar oferta de dezembro\nNovo público de remarketing', atencao: null, resumo: null, status: 'enviado', enviado_em: ts(-2), criado_em: ts(-6) },
      { id: 'rel2', projeto_id: P.leg, cliente_id: null, semana: seg, investimento: 980, resultados: 31, tipo_resultado: 'leads', custo_por_resultado: 31.61, variacao_pct: 8, feito: 'Revisei a segmentação\nTroquei o criativo principal', proxima: 'Campanha de fim de ano', atencao: 'O saldo acaba dia 10.', resumo: null, status: 'rascunho', enviado_em: null, criado_em: ts(-1) },
    ],
    relatorio_anexos: [
      { id: 'ax1', relatorio_id: 'rel1', tipo: 'html', nome: 'Relatório Cliente A (HTML)', url: 'https://exemplo.com/relatorio', storage_path: null, origem: 'automacao', criado_em: ts(-2) },
    ],
    contas_anuncio: [
      {
        id: 'ca-demo', projeto_id: P.iq, cliente_id: 'c-iq', plataforma: 'meta', conta_id: '000000000000001', nome: 'CA - IQuattro (demo)', ativo: true,
        resultado_principal: ['offsite_conversion.fb_pixel_lead', 'offsite_conversion.fb_pixel_custom.LeadComunidade'], rotulo_resultado: 'leads',
        coletado_ate: d(-1), coletado_em: ts(-0.3),
      },
    ],
    metricas_anuncio: metricasDemo(d),
    criativos: criativosDemo(),
    trello_quadros: [
      { id: 'tq1', quadro_id: 'demo-q1', nome: 'IQuattro · Desenvolvimento', url: 'https://trello.com/b/demo1', projeto_id: P.iq, cliente_id: null, so_meus: true, listas: null, ativo: true, criado_em: ts(-3) },
    ],
    sincronizacoes: [],
    ...whatsappDemo(P),
  }
}

/** WhatsApp de exemplo (números falsos): 3 conversas liberadas, 2 bloqueadas, ponte viva. */
function whatsappDemo(P: Record<'iq' | 'dom' | 'inj' | 'leg', string>): Record<string, Linha[]> {
  const h = (horas: number) => new Date(Date.now() - horas * 3600_000).toISOString()
  const conv = (id: string, jid: string, nome: string, extra: Linha) => ({
    id, jid, nome, grupo: jid.endsWith('@g.us'), liberada: false, projeto_id: null, cliente_id: null, pessoa_id: null,
    avisar_sem_resposta: !jid.endsWith('@g.us'), ultima_em: null, ultima_de_mim: null, ultima_recebida_em: null, avisado_ate: null, ...extra,
  })
  const msg = (conversa_id: string, n: number, de_mim: boolean, texto: string, horas: number, autor: string | null = null, tipo = 'texto') => ({
    id: `wm-${conversa_id}-${n}`, conversa_id, mensagem_id: `demo-${conversa_id}-${n}`, de_mim, autor, texto, tipo, enviada_em: h(horas),
  })
  return {
    whatsapp_conversas: [
      conv('wc-rice', '5500000000001@s.whatsapp.net', 'Rice', { liberada: true, projeto_id: P.leg, pessoa_id: 'pe-rice', ultima_em: h(5), ultima_de_mim: false, ultima_recebida_em: h(5) }),
      conv('wc-edu', '5500000000002@s.whatsapp.net', 'Eduardo Dominit', { liberada: true, projeto_id: P.dom, pessoa_id: 'pe-eduardo', ultima_em: h(1), ultima_de_mim: true, ultima_recebida_em: h(2) }),
      conv('wc-grupo', '120363000000000001@g.us', 'Tráfego iQuattro', { liberada: true, projeto_id: P.iq, ultima_em: h(3), ultima_de_mim: false, ultima_recebida_em: h(3) }),
      conv('wc-mae', '5500000000003@s.whatsapp.net', 'Mãe', { ultima_em: h(0.5) }),
      conv('wc-fut', '120363000000000002@g.us', 'Futebol de quinta', { ultima_em: h(8) }),
    ],
    mensagens_whatsapp: [
      msg('wc-rice', 1, false, 'Arthur, consegue subir a campanha nova de remarketing até sexta?', 5, 'Rice'),
      msg('wc-edu', 1, false, 'O relatório de ontem saiu com o filtro errado', 2, 'Eduardo'),
      msg('wc-edu', 2, true, 'Vou ver e te aviso ainda hoje', 1),
      msg('wc-grupo', 1, false, 'Pessoal, o pixel parou de contar lead desde ontem?', 3, 'Flávio'),
      msg('wc-grupo', 2, false, null as unknown as string, 2.9, 'Gustavo', 'audio'),
    ],
    ponte_whatsapp: [{ id: true, ultimo_pulso: h(0.05), conectado: true, versao: 'demo', detalhe: null }],
  }
}

type AnuncioDemo = { id: string; nome: string; peso: number }
type ConjuntoDemo = { id: string; nome: string; anuncios: AnuncioDemo[] }
const CAMPANHAS_DEMO: { id: string; nome: string; tipo: string; inv: number; taxa: number; conjuntos: ConjuntoDemo[] }[] = [
  {
    id: 'dc1', nome: '[LP FORM] LEADS | ERP', tipo: 'offsite_conversion.fb_pixel_lead', inv: 40, taxa: 0.012,
    conjuntos: [
      { id: 'dc1-1', nome: 'DIRETO (ERP) - ABERTO - STORIES/FEED', anuncios: [
        { id: 'dc1-1-a', nome: '[LP INDUSTRIA] ACHA O IQUATTRO CARO', peso: 0.7 },
        { id: 'dc1-1-b', nome: '[LP INDUSTRIA] TAG PEDÁGIO', peso: 0.3 },
      ] },
      { id: 'dc1-2', nome: 'REMARKETING - DESTINO SITE', anuncios: [
        { id: 'dc1-2-a', nome: '[LP INDUSTRIA] CUSTO OU INVESTIMENTO', peso: 1 },
      ] },
    ],
  },
  {
    id: 'dc2', nome: '[GRUPO WHATSAPP] CONTADORES', tipo: 'offsite_conversion.fb_pixel_custom.LeadComunidade', inv: 20, taxa: 0.6,
    conjuntos: [
      { id: 'dc2-1', nome: 'ABERTO - BRASIL - LP COMUNIDADE', anuncios: [
        { id: 'dc2-1-a', nome: '[LP COMUNIDADE] TEM GENTE PAGANDO CARO', peso: 1 },
      ] },
    ],
  },
  {
    id: 'dc3', nome: '[VIDEO VIEW] PF E RMKT', tipo: 'video_thruplay_watched_actions', inv: 10, taxa: 90,
    conjuntos: [
      { id: 'dc3-1', nome: 'ABERTO - DESTINO PERFIL', anuncios: [
        { id: 'dc3-1-a', nome: 'AD6 - VID - Desafios geracionais', peso: 0.8 },
        { id: 'dc3-1-b', nome: 'AD4 - VID - Máquinas não decidem', peso: 0.2 },
      ] },
    ],
  },
]

/** 70 dias de números por anúncio, com leads, entradas no grupo e vídeo (determinístico). */
function metricasDemo(d: (n: number) => string): Linha[] {
  const linhas: Linha[] = []
  for (let i = 70; i >= 1; i--) {
    CAMPANHAS_DEMO.forEach((c, k) => {
      const nConj = c.conjuntos.length
      c.conjuntos.forEach((cj, j) => {
        cj.anuncios.forEach((a, m) => {
          const onda = 1 + 0.35 * Math.sin(i * 1.7 + k + j + m)
          const investimento = Math.round((c.inv / nConj) * a.peso * onda * (i <= 7 ? 1.1 : 1) * 100) / 100
          const valor = c.tipo.startsWith('video')
            ? Math.round(investimento * c.taxa)
            : Math.max(0, Math.round(investimento * c.taxa * (1 + 0.5 * Math.cos(i * 2.3 + k + m)) / (c.tipo.endsWith('lead') ? 0.4 : 1)))
          linhas.push({
            id: `dm-${a.id}-${i}`, conta_anuncio_id: 'ca-demo', projeto_id: 'p-iq', cliente_id: 'c-iq', data: d(-i),
            campanha_id: c.id, campanha_nome: c.nome, conjunto_id: cj.id, conjunto_nome: cj.nome, anuncio_id: a.id, anuncio_nome: a.nome,
            status: a.id === 'dc1-1-b' ? 'PAUSED' : 'ACTIVE', investimento,
            impressoes: Math.round(investimento * 55), cliques: Math.round(investimento * 1.4),
            tipo_resultado: c.tipo, resultados_tipo: { [c.tipo]: valor },
          })
        })
      })
    })
  }
  return linhas
}

/** Um criativo falso por anúncio, com miniatura em /public/demo. */
function criativosDemo(): Linha[] {
  const anuncios = CAMPANHAS_DEMO.flatMap((c) => c.conjuntos.flatMap((cj) => cj.anuncios.map((a) => ({ a, video: c.tipo.startsWith('video') || a.id.endsWith('-a') }))))
  return anuncios.map(({ a, video }, i) => ({
    id: `cr-${a.id}`, conta_anuncio_id: 'ca-demo', projeto_id: 'p-iq', cliente_id: 'c-iq', anuncio_id: a.id, criativo_id: `k-${a.id}`,
    tipo: video ? 'VIDEO' : 'PHOTO', titulo: i % 2 ? 'A partir de R$ 974/mês' : null,
    texto: 'Texto de exemplo do anúncio (modo demonstração). Caro é seguir perdendo dinheiro com estoque errado e retrabalho.',
    miniatura_url: `/demo/criativo-${(i % 3) + 1}.svg`, miniatura_path: null,
    link_facebook: 'https://www.facebook.com/', link_instagram: i % 2 ? null : 'https://www.instagram.com/',
    atualizado_em: new Date().toISOString(),
  }))
}

/** Trello falso do modo demonstração: 2 quadros, cards meus, de outra pessoa e já concluídos. */
export function trelloDemo(): Trello {
  if (!G.__centralTrelloDemo) {
    const h = hojeSP()
    const dueEm = (n: number) => `${somarDias(h, n)}T18:00:00.000Z`
    const EU = 'demo-eu'
    G.__centralTrelloDemo = criarTrelloMemoria({
      eu: { id: EU, username: 'arthur.demo', fullName: 'Arthur (demo)' },
      quadros: [
        { id: 'demo-q1', name: 'IQuattro · Desenvolvimento', url: 'https://trello.com/b/demo1', closed: false },
        { id: 'demo-q2', name: 'IQuattro · Marketing', url: 'https://trello.com/b/demo2', closed: false },
      ],
      listas: {
        'demo-q1': [
          { id: 'l1', name: 'A fazer', closed: false },
          { id: 'l2', name: 'Fazendo', closed: false },
          { id: 'l3', name: 'Concluído', closed: false },
        ],
        'demo-q2': [{ id: 'l4', name: 'Backlog', closed: false }],
      },
      cartoes: [
        cartaoFalso({ id: 'demo-c1', name: 'Corrigir checkout no Safari', desc: 'O botão de pagar não responde no iPhone 12.\nPrint no card.', idBoard: 'demo-q1', idList: 'l1', idMembers: [EU], due: dueEm(2) }),
        cartaoFalso({ id: 'demo-c2', name: 'Revisar textos da home', idBoard: 'demo-q1', idList: 'l2', idMembers: [EU, 'demo-flavio'] }),
        cartaoFalso({ id: 'demo-c3', name: 'Migrar imagens para o CDN', idBoard: 'demo-q1', idList: 'l1', idMembers: ['demo-gustavo'] }),
        cartaoFalso({ id: 'demo-c4', name: 'Ajustar favicon', idBoard: 'demo-q1', idList: 'l3', idMembers: [EU] }),
        cartaoFalso({ id: 'demo-c5', name: 'Campanha de Natal', idBoard: 'demo-q2', idList: 'l4', idMembers: [EU] }),
      ],
    }).trello
  }
  return G.__centralTrelloDemo
}

/** Calcula v_carga_projeto como a view do banco, a partir das tabelas em memória. */
function comView(base: Rest, tabelas: Record<string, Linha[]>): Rest {
  return {
    ...base,
    // O banco preenche concluido_em por gatilho; aqui imitamos.
    async patch(tabela, filtros, corpo) {
      if (tabela === 'tarefas' && 'status' in corpo) {
        corpo = { ...corpo, concluido_em: corpo.status === 'concluida' ? new Date().toISOString() : null }
      }
      return base.patch(tabela, filtros, corpo)
    },
    async get(tabela, params = {}) {
      if (tabela !== 'v_carga_projeto') return base.get(tabela, params)
      const h = hojeSP()
      const linhas = tabelas.projetos.map((p) => {
        const ts = tabelas.tarefas.filter((t) => t.projeto_id === p.id && t.status !== 'concluida')
        return {
          id: p.id, slug: p.slug, nome: p.nome, cor: p.cor, ordem: p.ordem,
          abertas: ts.length,
          atrasadas: ts.filter((t) => t.prazo && String(t.prazo) < h).length,
          vencem_hoje: ts.filter((t) => t.prazo === h).length,
          aguardando: ts.filter((t) => t.status === 'aguardando').length,
          retornos_abertos: tabelas.retornos.filter((r) => r.projeto_id === p.id && r.status === 'aberto').length,
          na_caixa: tabelas.caixa_entrada.filter((c) => c.projeto_id === p.id && c.status === 'nova').length,
        }
      })
      return linhas.filter((l) => !params.id || params.id === `eq.${l.id}`) as never
    },
  }
}

export function restDemo(): Rest {
  if (!G.__centralDemo) {
    const db = criarRestMemoria(semente())
    G.__centralDemo = comView(db.rest, db.tabelas)
  }
  return G.__centralDemo
}
