// Ferramentas do Conector da Central (servidor MCP). Cada uma é uma camada fina sobre
// nucleo/central.ts: as mesmas regras e mensagens do app e do script.

import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/server'
import type { Central } from '@nucleo/central.ts'
import type { Trello } from '@nucleo/trello.ts'

/** O que o servidor do app oferece além da base (o Trello, lido só pelo servidor). */
export type Extras = { trello: () => Trello | null }

type Ferramenta<S extends z.ZodObject = z.ZodObject> = {
  nome: string
  titulo: string
  descricao: string
  entrada: S
  leitura: boolean
  executar: (c: Central, a: z.infer<S>, x: Extras) => Promise<string>
}

const def = <S extends z.ZodObject>(f: Ferramenta<S>) => f as unknown as Ferramenta

const data = (o: string) => z.string().describe(`${o} (AAAA-MM-DD, fuso de São Paulo)`)
const projeto = z.string().describe('Projeto: iquattro, dominit, injection ou legion (aceita o nome)')
const cliente = z.string().describe('Cliente do projeto (nome ou slug). Vazio ou "geral" = sem cliente')
const numero = z.union([z.number(), z.string()])
const STATUS = z.enum(['a_fazer', 'em_andamento', 'aguardando', 'concluida'])
  .describe('a_fazer, em_andamento (Fazendo), aguardando ou concluida (Feito)')

export const INSTRUCOES = [
  'Central de Projetos do Arthur: tarefas, retornos, caixa de entrada e relatórios dos 4 projetos (IQuattro, Dominit, Injection, Legion Elite).',
  'Regras: nunca misture dados entre projetos (o servidor recusa cliente de outro projeto).',
  'Demanda detectada automaticamente (Trello, WhatsApp, reunião) vai para a caixa com mandar_para_caixa; só crie tarefa direto quando o Arthur pedir.',
  'Os cards do Trello da IQuattro entram sozinhos na caixa (sincronização diária ou sincronizar_trello); não os mande de novo com mandar_para_caixa.',
  'Métricas de anúncio: ver_metricas lê; só a rotina da manhã grava (gravar_metricas). Nunca crie, ative ou altere anúncio a partir daqui.',
  'Nada aqui envia mensagem a cliente: relatórios ficam em rascunho até o Arthur revisar e enviar. O WhatsApp é só leitura (ler_whatsapp), sempre por projeto.',
  'Datas em AAAA-MM-DD no fuso de São Paulo. Use os ids que as listas devolvem para atualizar.',
].join('\n')

export const FERRAMENTAS: Ferramenta[] = [
  def({
    nome: 'resumo_do_dia', titulo: 'Resumo do dia', leitura: true,
    descricao: 'Abertas, atrasadas e de hoje por projeto. Use para "o que tenho hoje?" e "quantas tarefas abertas por projeto?".',
    entrada: z.object({}),
    executar: (c) => c.resumo(),
  }),
  def({
    nome: 'listar_tarefas', titulo: 'Listar tarefas', leitura: true,
    descricao: 'Lista tarefas abertas (ou todas), com filtros por projeto, cliente, status e prazo. Cada linha traz o id.',
    entrada: z.object({
      projeto: projeto.optional(),
      cliente: cliente.optional(),
      status: STATUS.optional(),
      ate: data('Só tarefas com prazo até esta data').optional(),
      todas: z.boolean().optional().describe('true inclui as concluídas'),
    }),
    executar: (c, a) => c.listarTarefas(a),
  }),
  def({
    nome: 'criar_tarefa', titulo: 'Criar tarefa', leitura: false,
    descricao: 'Cria uma tarefa (origem: claude). Use quando o Arthur pedir. Demanda detectada sozinha vai para a caixa (mandar_para_caixa).',
    entrada: z.object({
      titulo: z.string().min(1).describe('O que fazer, curto e claro'),
      projeto,
      cliente: cliente.optional(),
      prazo: data('Prazo').optional(),
      descricao: z.string().optional(),
      pediu: z.string().optional().describe('Quem pediu (nome). Se não existir, é criado no projeto'),
      status: STATUS.optional(),
    }),
    executar: (c, a) => c.criarTarefa(a),
  }),
  def({
    nome: 'atualizar_tarefa', titulo: 'Atualizar tarefa', leitura: false,
    descricao: 'Muda status, prazo, título, cliente ou descrição de uma tarefa pelo id. status "concluida" conclui.',
    entrada: z.object({
      id: z.string().min(1),
      status: STATUS.optional(),
      prazo: data('Novo prazo').optional(),
      semPrazo: z.boolean().optional().describe('true tira o prazo'),
      titulo: z.string().optional(),
      cliente: cliente.optional(),
      descricao: z.string().optional(),
    }),
    executar: (c, { id, ...m }) => c.atualizarTarefa(id, m),
  }),
  def({
    nome: 'listar_retornos', titulo: 'Listar retornos', leitura: true,
    descricao: 'Retornos pendentes: o que o Arthur prometeu trazer e quem está esperando resposta dele.',
    entrada: z.object({ projeto: projeto.optional(), todos: z.boolean().optional().describe('true inclui os resolvidos') }),
    executar: (c, a) => c.listarRetornos(a),
  }),
  def({
    nome: 'criar_retorno', titulo: 'Registrar retorno', leitura: false,
    descricao: 'Registra um retorno: "prometido" (o Arthur ficou de trazer algo) ou "sem_resposta" (alguém espera resposta dele).',
    entrada: z.object({
      tipo: z.enum(['prometido', 'sem_resposta']),
      assunto: z.string().min(1),
      projeto,
      cliente: cliente.optional(),
      pessoa: z.string().optional().describe('Para quem / quem está esperando'),
      prazo: data('Prazo').optional(),
    }),
    executar: (c, a) => c.criarRetorno(a),
  }),
  def({
    nome: 'resolver_retorno', titulo: 'Resolver retorno', leitura: false,
    descricao: 'Marca um retorno como resolvido pelo id.',
    entrada: z.object({ id: z.string().min(1) }),
    executar: (c, a) => c.resolverRetorno(a.id),
  }),
  def({
    nome: 'listar_caixa', titulo: 'Listar caixa de entrada', leitura: true,
    descricao: 'Itens na caixa de entrada esperando triagem (capturas e sugestões).',
    entrada: z.object({ projeto: projeto.optional() }),
    executar: (c, a) => c.listarCaixa(a),
  }),
  def({
    nome: 'mandar_para_caixa', titulo: 'Mandar para a caixa', leitura: false,
    descricao: 'Põe uma demanda ou sugestão na caixa de entrada para o Arthur triar no app. Não vira tarefa sozinha.',
    entrada: z.object({
      texto: z.string().min(1).describe('A demanda como chegou (pode colar a mensagem)'),
      projeto: projeto.optional(),
      cliente: cliente.optional(),
      pessoa: z.string().optional().describe('Quem pediu'),
      origem: z.enum(['claude', 'trello', 'whatsapp', 'reuniao', 'audio', 'manual']).optional().describe('De onde veio. Padrão: claude'),
      origem_ref: z.string().optional().describe('Referência da origem, como a ref "wa:..." de uma mensagem do WhatsApp. A mesma ref não entra duas vezes'),
    }),
    executar: (c, a) => c.mandarParaCaixa(a),
  }),
  def({
    nome: 'ler_whatsapp', titulo: 'Ler o WhatsApp', leitura: true,
    descricao: 'Mensagens do WhatsApp do Arthur, só das conversas que ele liberou, por projeto ou conversa (só leitura; nada aqui envia mensagem). Cada mensagem traz uma ref para usar em mandar_para_caixa.',
    entrada: z.object({
      projeto: projeto.optional(),
      conversa: z.string().optional().describe('Nome da conversa ou da pessoa'),
      desde: data('Desde').optional(),
    }),
    executar: (c, a) => c.lerWhatsapp(a),
  }),
  def({
    nome: 'listar_conversas_whatsapp', titulo: 'Conversas do WhatsApp', leitura: true,
    descricao: 'Conversas que a ponte do WhatsApp vê, com as liberadas e de qual projeto cada uma é. Liberar é com o Arthur, no app (Ajustes → WhatsApp).',
    entrada: z.object({}),
    executar: (c) => c.conversasWhatsapp(),
  }),
  def({
    nome: 'sincronizar_trello', titulo: 'Sincronizar o Trello', leitura: false,
    descricao: 'Lê agora os quadros do Trello escolhidos no app (só leitura no Trello): cards novos viram sugestões na caixa, e os já aceitos são atualizados sem duplicar. Roda sozinha 1x por dia.',
    entrada: z.object({}),
    executar: (c, _a, x) => c.sincronizarTrello(x.trello()),
  }),
  def({
    nome: 'classificar_item_caixa', titulo: 'Classificar item da caixa', leitura: false,
    descricao: 'Transforma um item da caixa em tarefa ou retorno, ou descarta. Só quando o Arthur decidir. Campos omitidos vêm do item.',
    entrada: z.object({
      id: z.string().min(1),
      destino: z.enum(['tarefa', 'retorno', 'descartar']),
      titulo: z.string().optional().describe('Tarefa: título (padrão: primeira linha do item)'),
      projeto: projeto.optional(),
      cliente: cliente.optional(),
      prazo: data('Prazo').optional(),
      descricao: z.string().optional(),
      pediu: z.string().optional(),
      tipo: z.enum(['prometido', 'sem_resposta']).optional().describe('Retorno: tipo'),
      assunto: z.string().optional().describe('Retorno: assunto'),
      pessoa: z.string().optional().describe('Retorno: pessoa'),
    }),
    executar: (c, { id, destino, ...d }) => c.classificarItemCaixa(id, destino, d),
  }),
  def({
    nome: 'ver_projeto', titulo: 'Ver projeto', leitura: true,
    descricao: 'Um projeto inteiro: clientes, pessoas, carga, tarefas abertas por cliente e retornos.',
    entrada: z.object({ projeto }),
    executar: (c, a) => c.verProjeto(a.projeto),
  }),
  def({
    nome: 'ver_metricas', titulo: 'Ver métricas', leitura: true,
    descricao: 'Números de anúncio de um cliente ou de uma conta: os 7 dias até ontem contra os 7 anteriores (ou o período pedido). Traz investimento, resultado principal (ex.: leads), custo por resultado, variação e cada campanha. Com campanha, abre os conjuntos e os anúncios dela.',
    entrada: z.object({
      cliente: z.string().min(1).optional(),
      conta: z.string().min(1).optional().describe('Conta: id, número no Meta ou nome (no lugar do cliente)'),
      projeto: projeto.optional(),
      de: data('Início').optional(),
      ate: data('Fim').optional(),
      campanha: z.string().min(1).optional().describe('Nome (ou parte) ou id da campanha para ver conjuntos e anúncios'),
    }),
    executar: (c, a) => c.verMetricas(a),
  }),
  def({
    nome: 'listar_contas_anuncio', titulo: 'Listar contas de anúncio', leitura: true,
    descricao: 'Contas de anúncio na Central: plataforma e número, projeto e cliente, resultado principal (os tipos do Meta que contam) e até que dia há números.',
    entrada: z.object({}),
    executar: (c) => c.listarContasAnuncio(),
  }),
  def({
    nome: 'gravar_metricas', titulo: 'Gravar métricas', leitura: false,
    descricao: 'Grava os números de um período de uma conta (uma linha por dia e anúncio, com a campanha e o conjunto), SUBSTITUINDO o que havia nesse período: gravar de novo não duplica. Período sem gasto: mande linhas vazias para marcar a coleta. Só a rotina da manhã usa.',
    entrada: z.object({
      conta: z.string().describe('Conta: id, número da conta no Meta ou nome'),
      de: data('Primeiro dia'),
      ate: data('Último dia (no máximo hoje)'),
      linhas: z.array(z.object({
        data: data('Dia'),
        campanha_id: z.string(),
        campanha_nome: z.string().optional(),
        conjunto_id: z.string(),
        conjunto_nome: z.string().optional(),
        anuncio_id: z.string(),
        anuncio_nome: z.string().optional(),
        status: z.string().optional().describe('effective_status do anúncio: ACTIVE, PAUSED, CAMPAIGN_PAUSED…'),
        investimento: numero.describe('Valor gasto no dia, em reais'),
        impressoes: numero.optional(),
        cliques: numero.optional(),
        resultados: z.record(z.string(), numero).optional()
          .describe('Resultados do dia por tipo, como o Meta indica: {"actions:offsite_conversion.fb_pixel_lead": 2}'),
        tipo_resultado: z.string().optional().describe('Indicador de resultado do anúncio (padrão: o primeiro de resultados)'),
      })),
    }),
    executar: (c, a) => c.gravarMetricas(a),
  }),
  def({
    nome: 'gravar_criativos', titulo: 'Gravar criativos', leitura: false,
    descricao: 'Grava o criativo de cada anúncio (tipo, título, texto, miniatura e links do post no Facebook e no Instagram) para o app mostrar. Atualiza sem duplicar. Só a rotina da manhã usa.',
    entrada: z.object({
      conta: z.string().describe('Conta: id, número da conta no Meta ou nome'),
      itens: z.array(z.object({
        anuncio_id: z.string(),
        criativo_id: z.string().optional(),
        tipo: z.string().optional().describe('VIDEO, PHOTO, SHARE…'),
        titulo: z.string().optional(),
        texto: z.string().optional(),
        miniatura_url: z.string().optional().describe('thumbnail_url do criativo (link https do Meta)'),
        link_facebook: z.string().optional().describe('Link do post/reel: URL, "/reel/123/" ou o effective_object_story_id'),
        link_instagram: z.string().optional().describe('Permalink do post no Instagram, se houver'),
      })),
    }),
    executar: (c, a) => c.gravarCriativos(a),
  }),
  def({
    nome: 'ver_relatorio', titulo: 'Ver relatório', leitura: true,
    descricao: 'Sem argumentos: relatórios das últimas 4 semanas. Com id, ou projeto (+cliente, +semana): o relatório com texto e anexos.',
    entrada: z.object({ id: z.string().optional(), projeto: projeto.optional(), cliente: cliente.optional(), semana: data('Qualquer dia da semana').optional() }),
    executar: (c, a) => c.verRelatorio(a),
  }),
  def({
    nome: 'salvar_relatorio', titulo: 'Salvar relatório semanal', leitura: false,
    descricao: 'Cria ou atualiza o relatório da semana (um por projeto/cliente/semana), sempre em rascunho. Nunca envia nada ao cliente. Campos omitidos não mudam; custo e variação são calculados quando faltam.',
    entrada: z.object({
      projeto,
      cliente: cliente.optional(),
      semana: data('Qualquer dia da semana (padrão: esta semana)').optional(),
      investimento: numero.optional().describe('Em reais, ex.: 1250.5 ou "R$ 1.250,50"'),
      resultados: numero.optional(),
      tipo_resultado: z.string().optional().describe('leads, vendas, mensagens…'),
      custo_por_resultado: numero.optional(),
      variacao_pct: numero.optional().describe('Variação do custo vs. semana anterior, em %'),
      feito: z.string().optional().describe('O que fizemos: um item por linha'),
      proxima: z.string().optional().describe('Próxima semana: um item por linha'),
      atencao: z.string().optional().describe('Ponto de atenção para o cliente'),
      resumo: z.string().optional().describe('Nota interna (não vai para o cliente)'),
      anexos: z.array(z.object({ tipo: z.enum(['pdf', 'html']), nome: z.string().optional(), url: z.string().describe('https://') })).optional(),
    }),
    executar: (c, a) => c.salvarRelatorio(a),
  }),
]

/** Registra as ferramentas num servidor MCP. `central` é criado a cada chamada. */
export function registrarFerramentas(server: McpServer, central: () => Central, extras: Extras = { trello: () => null }) {
  for (const f of FERRAMENTAS) {
    server.registerTool(f.nome, {
      title: f.titulo,
      description: f.descricao,
      inputSchema: f.entrada,
      annotations: { title: f.titulo, readOnlyHint: f.leitura, destructiveHint: false, openWorldHint: false },
    }, async (args) => {
      try {
        return { content: [{ type: 'text' as const, text: await f.executar(central(), args as never, extras) }] }
      } catch (e) {
        return { content: [{ type: 'text' as const, text: e instanceof Error ? e.message : 'Erro inesperado.' }], isError: true }
      }
    })
  }
}
