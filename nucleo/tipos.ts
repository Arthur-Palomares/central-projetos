// Tipos do domínio da Central, iguais às tabelas do Supabase (supabase/migrations).
// Usados pelo núcleo, pelo app e pelo Conector MCP.

export const STATUS = ['a_fazer', 'em_andamento', 'aguardando', 'concluida'] as const
export type Status = (typeof STATUS)[number]
export const ROTULO_STATUS: Record<Status, string> = {
  a_fazer: 'A fazer',
  em_andamento: 'Fazendo',
  aguardando: 'Aguardando',
  concluida: 'Feito',
}

export const ORIGENS = ['manual', 'trello', 'whatsapp', 'reuniao', 'audio', 'claude'] as const
export type Origem = (typeof ORIGENS)[number]
export const ROTULO_ORIGEM: Record<Origem, string> = {
  manual: 'Manual',
  trello: 'Trello',
  whatsapp: 'WhatsApp',
  reuniao: 'Reunião',
  audio: 'Áudio',
  claude: 'Claude',
}

export type Projeto = {
  id: string
  slug: string
  nome: string
  sigla: string
  cor: string
  descricao?: string | null
  ordem: number
}
export type Cliente = { id: string; slug: string; nome: string; projeto_id: string }
export type Pessoa = { id: string; nome: string; projeto_id: string | null }

export type Tarefa = {
  id: string
  titulo: string
  descricao?: string | null
  projeto_id: string
  cliente_id: string | null
  status: Status
  prazo: string | null
  origem?: Origem
  origem_ref?: string | null
  origem_url?: string | null
  mensagem_origem?: string | null
  origem_dados?: DadosTrello | null
  pediu_id: string | null
  criado_em?: string
  atualizado_em?: string
  concluido_em?: string | null
}

export type TipoRetorno = 'prometido' | 'sem_resposta'
export type Retorno = {
  id: string
  tipo: TipoRetorno
  assunto: string
  projeto_id: string
  cliente_id: string | null
  pessoa_id: string | null
  prazo: string | null
  status: 'aberto' | 'resolvido'
  criado_em: string
  resolvido_em?: string | null
}

export type ItemCaixa = {
  id: string
  texto: string
  projeto_id: string | null
  cliente_id: string | null
  pessoa_id: string | null
  origem: Origem
  origem_ref?: string | null
  origem_url?: string | null
  origem_dados?: DadosTrello | null
  status: 'nova' | 'aceita' | 'descartada'
  tarefa_id?: string | null
  retorno_id?: string | null
  criado_em: string
  decidido_em?: string | null
}

export type StatusRelatorio = 'rascunho' | 'aprovado' | 'enviado'
export type Relatorio = {
  id: string
  projeto_id: string
  cliente_id: string | null
  semana: string
  investimento: number | null
  resultados: number | null
  tipo_resultado: string | null
  custo_por_resultado: number | null
  variacao_pct: number | null
  feito: string | null
  proxima: string | null
  atencao: string | null
  resumo: string | null
  status: StatusRelatorio
  enviado_em: string | null
  criado_em?: string
  atualizado_em?: string
}
export type Anexo = {
  id: string
  relatorio_id: string
  tipo: 'pdf' | 'html'
  nome: string
  storage_path: string | null
  url: string | null
  origem: 'automacao' | 'manual'
  criado_em: string
}

/** Linha da view v_carga_projeto: a mesma contagem para o app e para o Claude. */
export type Carga = {
  id: string
  slug: string
  nome: string
  cor?: string
  ordem: number
  abertas: number
  atrasadas: number
  vencem_hoje: number
  aguardando: number
  retornos_abertos: number
  na_caixa: number
}

/** Último estado visto de um card do Trello (coluna origem_dados de tarefas e caixa_entrada). */
export type DadosTrello = {
  quadro: string
  quadro_nome?: string
  lista: string
  titulo: string
  prazo: string | null
  fechado: boolean
  motivo?: 'arquivado' | 'excluido' | 'concluido' | 'lista_concluida' | null
}

export const ROTULO_FECHADO: Record<NonNullable<DadosTrello['motivo']>, string> = {
  arquivado: 'arquivado',
  excluido: 'excluído',
  concluido: 'marcado como feito',
  lista_concluida: 'lista de concluído',
}

/** "fechado no Trello (arquivado)" ou null, se o card está aberto. */
export function rotuloFechado(d: DadosTrello | null | undefined): string | null {
  if (!d?.fechado) return null
  return `fechado no Trello${d.motivo ? ` (${ROTULO_FECHADO[d.motivo]})` : ''}`
}

export type QuadroConfig = {
  id: string
  quadro_id: string
  nome: string
  url: string | null
  projeto_id: string
  cliente_id: string | null
  so_meus: boolean
  listas: string[] | null
  ativo: boolean
}

export type Sincronizacao = {
  id: string
  fonte: string
  inicio: string
  fim: string | null
  criadas: number
  atualizadas: number
  erro: string | null
  detalhe?: {
    fechadas?: number
    avisos?: string[]
    quadros?: { nome: string; cartoes: number; erro?: string }[]
    usuario?: string
  } | null
}
