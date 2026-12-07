// Operações da Central com dados estruturados. É a mesma porta de entrada para:
//   - o app (server actions, com a sessão do Arthur sob RLS);
//   - o Conector MCP e o script (via central.ts, que só formata em texto).
// Toda validação de negócio fica aqui, então app e Claude nunca divergem.

import { hojeSP, segundaDaSemana, somarDias } from './datas.ts'
import { acharPorNome, normalizar } from './nomes.ts'
import { falha, lerNumero, lerOrigem, lerPrazo, lerStatus, lerTitulo, lerUrlHttps } from './regras.ts'
import type { Rest } from './supabase-rest.ts'
import type {
  Anexo, Carga, Cliente, ItemCaixa, Origem, Pessoa, Projeto, Relatorio, Retorno, Tarefa, TipoRetorno,
} from './tipos.ts'

export type Cadastro = Awaited<ReturnType<ReturnType<typeof criarDados>['cadastro']>>

export type NovaTarefa = {
  titulo?: string
  projeto?: string
  cliente?: string | null
  prazo?: string | null
  descricao?: string | null
  pediu?: string | null
  status?: string
  origem?: string
  origem_url?: string | null
}

export type MudancaTarefa = {
  status?: string
  prazo?: string | null
  semPrazo?: boolean
  titulo?: string
  descricao?: string | null
  cliente?: string | null
}

export type CamposRelatorio = {
  investimento?: string | number | null
  resultados?: string | number | null
  tipo_resultado?: string | null
  custo_por_resultado?: string | number | null
  variacao_pct?: string | number | null
  feito?: string | null
  proxima?: string | null
  atencao?: string | null
  resumo?: string | null
}

const SEM_CLIENTE = new Set(['', 'geral', 'nenhum', 'sem cliente'])
const CAMPOS_TEXTO_REL = ['tipo_resultado', 'feito', 'proxima', 'atencao', 'resumo'] as const
const CAMPOS_NUM_REL = ['investimento', 'resultados', 'custo_por_resultado', 'variacao_pct'] as const

/** Início (00:00 em São Paulo) de um dia AAAA-MM-DD, em ISO. O Brasil não tem horário de verão desde 2019. */
export function inicioDoDiaSP(d: string): string {
  return `${d}T00:00:00-03:00`
}

export function ordenarTarefas<T extends Pick<Tarefa, 'prazo' | 'titulo'>>(ts: T[]): T[] {
  return ts.sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') || a.titulo.localeCompare(b.titulo))
}

export function criarDados(rest: Rest, agora: () => Date = () => new Date()) {
  const hoje = () => hojeSP(agora())

  async function cadastro() {
    const [projetos, clientes, pessoas] = await Promise.all([
      rest.get<Projeto>('projetos', { select: 'id,slug,nome,sigla,cor,descricao,ordem', ativo: 'eq.true', order: 'ordem' }),
      rest.get<Cliente>('clientes', { select: 'id,slug,nome,projeto_id', ativo: 'eq.true', order: 'nome' }),
      rest.get<Pessoa>('pessoas', { select: 'id,nome,projeto_id', order: 'nome' }),
    ])
    projetos.sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
    clientes.sort((a, b) => a.nome.localeCompare(b.nome))
    const proj = new Map(projetos.map((p) => [p.id, p]))
    const cli = new Map(clientes.map((c) => [c.id, c]))
    const pes = new Map(pessoas.map((p) => [p.id, p]))

    /** Aceita id, slug ou nome (sem acento, aproximado). */
    function projeto(termo: string): Projeto {
      const porId = proj.get(termo)
      if (porId) return porId
      const r = acharPorNome(projetos, termo, 'projeto')
      return 'ok' in r ? r.ok : falha(r.erro)
    }
    function clientesDe(projetoId: string) {
      return clientes.filter((c) => c.projeto_id === projetoId)
    }
    /** Acha o cliente e garante que é do projeto informado. */
    function cliente(termo: string, p?: Projeto): Cliente {
      const porId = cli.get(termo)
      if (porId) {
        if (p && porId.projeto_id !== p.id) {
          falha(`O cliente ${porId.nome} é da ${proj.get(porId.projeto_id)?.nome}, não da ${p.nome}.`)
        }
        return porId
      }
      const candidatos = p ? clientesDe(p.id) : clientes
      const r = acharPorNome(candidatos, termo, 'cliente')
      if ('erro' in r && p) {
        const outro = acharPorNome(clientes, termo, 'cliente')
        if ('ok' in outro) {
          falha(`O cliente ${outro.ok.nome} é da ${proj.get(outro.ok.projeto_id)?.nome}, não da ${p.nome}.`)
        }
        if (!candidatos.length) falha(`${p.nome} não tem clientes cadastrados; deixe sem cliente (Geral).`)
      }
      return 'ok' in r ? r.ok : falha(r.erro)
    }
    /** Cliente opcional: vazio, "geral" ou "nenhum" = sem cliente. */
    function clienteOuGeral(termo: string | null | undefined, p: Projeto): Cliente | null {
      if (termo == null || SEM_CLIENTE.has(normalizar(termo))) return null
      return cliente(termo, p)
    }
    function alvo(t: { projeto_id: string; cliente_id: string | null }) {
      const p = proj.get(t.projeto_id)?.nome ?? '?'
      const c = t.cliente_id ? cli.get(t.cliente_id)?.nome : null
      return c ? `${p} › ${c}` : p
    }
    function nomePessoa(id: string | null | undefined): string | null {
      return id ? pes.get(id)?.nome ?? null : null
    }
    /** Acha a pessoa pelo nome (de preferência no projeto) ou cadastra. */
    async function pessoa(nome: string, p: Projeto): Promise<string> {
      const n = normalizar(nome)
      const achada =
        pessoas.find((x) => normalizar(x.nome) === n && x.projeto_id === p.id) ??
        pessoas.find((x) => normalizar(x.nome) === n)
      if (achada) return achada.id
      const nova = await rest.post<Pessoa>('pessoas', { nome: nome.trim(), projeto_id: p.id })
      pessoas.push(nova)
      pes.set(nova.id, nova)
      return nova.id
    }
    return { projetos, clientes, pessoas, proj, cli, pes, projeto, cliente, clientesDe, clienteOuGeral, alvo, nomePessoa, pessoa }
  }

  async function umaTarefa(id: string): Promise<Tarefa> {
    const [t] = await rest.get<Tarefa>('tarefas', { select: '*', id: `eq.${id}` })
    return t ?? falha(`Tarefa ${id} não encontrada.`)
  }

  async function umRelatorio(id: string): Promise<Relatorio> {
    const [r] = await rest.get<Relatorio>('relatorios', { select: '*', id: `eq.${id}` })
    return r ?? falha(`Relatório ${id} não encontrado.`)
  }

  function camposRelatorio(c: CamposRelatorio): Record<string, unknown> {
    const out: Record<string, unknown> = {}
    for (const k of CAMPOS_NUM_REL) {
      if (c[k] !== undefined) out[k] = lerNumero(c[k], k.replace(/_/g, ' '))
    }
    for (const k of CAMPOS_TEXTO_REL) {
      if (c[k] !== undefined) out[k] = c[k]?.trim() || null
    }
    return out
  }

  /** Completa custo por resultado e variação quando dá para calcular. */
  async function completarNumeros(r: Partial<Relatorio> & { projeto_id: string; cliente_id: string | null; semana: string }, explicitos: Record<string, unknown>) {
    const inv = r.investimento, res = r.resultados
    if (!('custo_por_resultado' in explicitos) && inv != null && res) {
      r.custo_por_resultado = Math.round((Number(inv) / Number(res)) * 100) / 100
    }
    if (!('variacao_pct' in explicitos) && r.custo_por_resultado != null) {
      const [ant] = await rest.get<Relatorio>('relatorios', {
        select: 'custo_por_resultado',
        projeto_id: `eq.${r.projeto_id}`,
        cliente_id: r.cliente_id ? `eq.${r.cliente_id}` : 'is.null',
        semana: `eq.${somarDias(r.semana, -7)}`,
      })
      if (ant?.custo_por_resultado) {
        r.variacao_pct = Math.round(((Number(r.custo_por_resultado) - ant.custo_por_resultado) / ant.custo_por_resultado) * 10000) / 100
      }
    }
  }

  async function acharRelatorio(projetoId: string, clienteId: string | null, semana: string) {
    const [r] = await rest.get<Relatorio>('relatorios', {
      select: '*',
      projeto_id: `eq.${projetoId}`,
      cliente_id: clienteId ? `eq.${clienteId}` : 'is.null',
      semana: `eq.${semana}`,
    })
    return r ?? null
  }

  function lerSemana(s: string | undefined | null): string {
    const d = s ? lerPrazo(s) : hoje()
    return segundaDaSemana(d)
  }

  return {
    hoje,
    cadastro,

    // ------------------------------------------------------------- painel
    /** Tudo o que a tela Hoje precisa, numa ida só. */
    async painel() {
      const h = hoje()
      const segunda = segundaDaSemana(h)
      const desde = [segunda, somarDias(h, -6)].sort()[0]
      const [cad, carga, abertas, concluidas, retornos, caixa] = await Promise.all([
        cadastro(),
        rest.get<Carga>('v_carga_projeto', { select: '*', order: 'ordem' }),
        rest.get<Tarefa>('tarefas', { select: '*', status: 'neq.concluida', order: 'prazo.asc.nullslast', limit: '1000' }),
        rest.get<Pick<Tarefa, 'id' | 'projeto_id' | 'concluido_em'>>('tarefas', {
          select: 'id,projeto_id,concluido_em', status: 'eq.concluida', concluido_em: `gte.${inicioDoDiaSP(desde)}`,
        }),
        rest.get<Retorno>('retornos', { select: '*', status: 'eq.aberto', order: 'criado_em' }),
        rest.get<Pick<ItemCaixa, 'id' | 'projeto_id'>>('caixa_entrada', { select: 'id,projeto_id', status: 'eq.nova' }),
      ])
      carga.sort((a, b) => a.ordem - b.ordem)
      const diaDe = (iso: string | null | undefined) => (iso ? hojeSP(new Date(iso)) : '')
      const ordenadas = ordenarTarefas(abertas)
      return {
        hoje: h,
        cadastro: cad,
        carga,
        abertas: ordenadas,
        atrasadas: ordenadas.filter((t) => t.prazo && t.prazo < h),
        deHoje: ordenadas.filter((t) => t.prazo === h),
        proximos7: ordenadas.filter((t) => t.prazo && t.prazo > h && t.prazo <= somarDias(h, 7)),
        depois: ordenadas.filter((t) => t.prazo && t.prazo > somarDias(h, 7)),
        semPrazo: ordenadas.filter((t) => !t.prazo),
        concluidasSemana: concluidas.filter((t) => diaDe(t.concluido_em) >= segunda).length,
        concluidasPorDia: Array.from({ length: 7 }, (_, i) => {
          const d = somarDias(h, i - 6)
          return { data: d, total: concluidas.filter((t) => diaDe(t.concluido_em) === d).length }
        }),
        retornos,
        naCaixa: caixa.length,
      }
    },

    // ------------------------------------------------------------- busca
    /** Busca por texto em tarefas (inclusive concluídas), retornos e caixa de entrada. */
    async buscar(q: string) {
      const termo = q.trim().replace(/[*,()]/g, ' ').replace(/\s+/g, ' ').trim()
      const cad = await cadastro()
      if (termo.length < 2) return { cadastro: cad, termo, tarefas: [] as Tarefa[], retornos: [] as Retorno[], itens: [] as ItemCaixa[] }
      const like = `ilike.*${termo}*`
      const [tarefas, retornos, itens] = await Promise.all([
        rest.get<Tarefa>('tarefas', { select: '*', titulo: like, order: 'atualizado_em.desc', limit: '50' }),
        rest.get<Retorno>('retornos', { select: '*', assunto: like, order: 'criado_em.desc', limit: '20' }),
        rest.get<ItemCaixa>('caixa_entrada', { select: '*', texto: like, status: 'eq.nova', limit: '20' }),
      ])
      tarefas.sort((a, b) => Number(a.status === 'concluida') - Number(b.status === 'concluida'))
      return { cadastro: cad, termo, tarefas, retornos, itens }
    },

    // ------------------------------------------------------------- tarefas
    tarefa: umaTarefa,

    async tarefas(f: { projeto?: string; cliente?: string; status?: string; ate?: string; todas?: boolean } = {}) {
      const cad = await cadastro()
      const params: Record<string, string> = { select: '*', order: 'prazo.asc.nullslast,criado_em', limit: '500' }
      const p = f.projeto ? cad.projeto(f.projeto) : undefined
      if (p) params.projeto_id = `eq.${p.id}`
      if (f.cliente) {
        if (p && SEM_CLIENTE.has(normalizar(f.cliente))) params.cliente_id = 'is.null'
        else {
          const c = cad.cliente(f.cliente, p)
          params.cliente_id = `eq.${c.id}`
          params.projeto_id = `eq.${c.projeto_id}`
        }
      }
      if (f.status) params.status = `in.(${f.status.split(',').map(lerStatus).join(',')})`
      else if (!f.todas) params.status = 'neq.concluida'
      if (f.ate) params.prazo = `lte.${lerPrazo(f.ate)}`
      const ts = await rest.get<Tarefa>('tarefas', params)
      return { cadastro: cad, projeto: p, tarefas: ordenarTarefas(ts) }
    },

    /** Projeto com tarefas (abertas + concluídas recentes), retornos e carga. */
    async projeto(termo: string) {
      const cad = await cadastro()
      const p = cad.projeto(termo)
      const h = hoje()
      const [carga, abertas, concluidas, retornos] = await Promise.all([
        rest.get<Carga>('v_carga_projeto', { select: '*', id: `eq.${p.id}` }),
        rest.get<Tarefa>('tarefas', { select: '*', projeto_id: `eq.${p.id}`, status: 'neq.concluida', order: 'prazo.asc.nullslast' }),
        rest.get<Tarefa>('tarefas', {
          select: '*', projeto_id: `eq.${p.id}`, status: 'eq.concluida',
          concluido_em: `gte.${inicioDoDiaSP(somarDias(h, -30))}`, order: 'concluido_em.desc', limit: '50',
        }),
        rest.get<Retorno>('retornos', { select: '*', projeto_id: `eq.${p.id}`, status: 'eq.aberto', order: 'prazo.asc.nullslast' }),
      ])
      const segunda = segundaDaSemana(h)
      return {
        cadastro: cad,
        projeto: p,
        clientes: cad.clientesDe(p.id),
        pessoas: cad.pessoas.filter((x) => x.projeto_id === p.id),
        carga: carga[0] ?? null,
        abertas: ordenarTarefas(abertas),
        concluidas: concluidas.sort((a, b) => String(b.concluido_em).localeCompare(String(a.concluido_em))),
        concluidasSemana: concluidas.filter((t) => t.concluido_em && hojeSP(new Date(t.concluido_em)) >= segunda).length,
        retornos,
      }
    },

    async criarTarefa(i: NovaTarefa, origemPadrao: Origem = 'manual'): Promise<Tarefa> {
      const titulo = lerTitulo(i.titulo)
      const prazo = i.prazo ? lerPrazo(i.prazo) : null
      const status = i.status ? lerStatus(i.status) : 'a_fazer'
      const origem = lerOrigem(i.origem, origemPadrao)
      const origem_url = i.origem_url?.trim() ? lerUrlHttps(i.origem_url, 'Link da origem') : null
      const cad = await cadastro()
      const p = cad.projeto(i.projeto ?? falha('Projeto obrigatório.'))
      const c = cad.clienteOuGeral(i.cliente, p)
      const pediu_id = i.pediu?.trim() ? await cad.pessoa(i.pediu, p) : null
      return rest.post<Tarefa>('tarefas', {
        titulo,
        projeto_id: p.id,
        cliente_id: c?.id ?? null,
        prazo,
        status,
        descricao: i.descricao?.trim() || null,
        pediu_id,
        origem,
        origem_url,
      })
    },

    /** Muda status, prazo, título, descrição ou cliente. Devolve a tarefa nova e o que mudou. */
    async atualizarTarefa(id: string, m: MudancaTarefa) {
      const t = await umaTarefa(id)
      const mud: Record<string, unknown> = {}
      const mudou: string[] = []
      if (m.status) {
        mud.status = lerStatus(m.status)
        mudou.push('status')
      }
      if (m.semPrazo || m.prazo === null || m.prazo === '') {
        mud.prazo = null
        mudou.push('prazo')
      } else if (m.prazo) {
        mud.prazo = lerPrazo(m.prazo)
        mudou.push('prazo')
      }
      if (m.titulo !== undefined) { mud.titulo = lerTitulo(m.titulo); mudou.push('titulo') }
      if (m.descricao !== undefined) { mud.descricao = m.descricao?.trim() || null; mudou.push('descricao') }
      let cad: Cadastro | undefined
      if (m.cliente !== undefined) {
        cad = await cadastro()
        const p = cad.proj.get(t.projeto_id) ?? falha('Projeto da tarefa não encontrado.')
        mud.cliente_id = cad.clienteOuGeral(m.cliente, p)?.id ?? null
        mudou.push('cliente')
      }
      if (!mudou.length) falha('Nada para mudar: informe status, prazo, sem prazo, título, descrição ou cliente.')
      const [nova] = await rest.patch<Tarefa>('tarefas', { id: `eq.${id}` }, mud)
      return { antes: t, tarefa: nova ?? ({ ...t, ...mud } as Tarefa), mudou }
    },

    async apagarTarefa(id: string): Promise<void> {
      const n = await rest.delete('tarefas', { id: `eq.${id}` })
      if (!n) falha(`Tarefa ${id} não encontrada.`)
    },

    // ------------------------------------------------------------- retornos
    async retornos(f: { projeto?: string; todos?: boolean } = {}) {
      const cad = await cadastro()
      const params: Record<string, string> = { select: '*', order: 'prazo.asc.nullslast,criado_em' }
      if (!f.todos) params.status = 'eq.aberto'
      if (f.projeto) params.projeto_id = `eq.${cad.projeto(f.projeto).id}`
      const rs = await rest.get<Retorno>('retornos', params)
      return { cadastro: cad, retornos: rs }
    },

    async criarRetorno(i: { tipo?: string; assunto?: string; projeto?: string; cliente?: string | null; pessoa?: string | null; prazo?: string | null }): Promise<Retorno> {
      const tipo: TipoRetorno = i.tipo === 'prometido' || i.tipo === 'sem_resposta'
        ? i.tipo
        : falha('Tipo inválido: use "prometido" (você ficou de dar retorno) ou "sem_resposta" (alguém espera resposta sua).')
      const assunto = lerTitulo(i.assunto, 'Assunto', 300)
      const prazo = i.prazo ? lerPrazo(i.prazo) : null
      const cad = await cadastro()
      const p = cad.projeto(i.projeto ?? falha('Projeto obrigatório.'))
      const c = cad.clienteOuGeral(i.cliente, p)
      const pessoa_id = i.pessoa?.trim() ? await cad.pessoa(i.pessoa, p) : null
      return rest.post<Retorno>('retornos', { tipo, assunto, projeto_id: p.id, cliente_id: c?.id ?? null, pessoa_id, prazo, status: 'aberto' })
    },

    async resolverRetorno(id: string, resolvido = true): Promise<Retorno> {
      const [r] = await rest.patch<Retorno>('retornos', { id: `eq.${id}` }, { status: resolvido ? 'resolvido' : 'aberto' })
      return r ?? falha(`Retorno ${id} não encontrado.`)
    },

    // ------------------------------------------------------------- caixa de entrada
    async caixa(f: { projeto?: string } = {}) {
      const cad = await cadastro()
      const params: Record<string, string> = { select: '*', status: 'eq.nova', order: 'criado_em.desc' }
      if (f.projeto) params.projeto_id = `eq.${cad.projeto(f.projeto).id}`
      const itens = await rest.get<ItemCaixa>('caixa_entrada', params)
      itens.sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)))
      return { cadastro: cad, itens }
    },

    /** Captura rápida: texto (digitado ou ditado) vai para a caixa, com projeto e pessoa opcionais. */
    async capturar(i: {
      texto?: string; projeto?: string | null; cliente?: string | null; pessoa?: string | null; origem?: string
      /** Referência da origem (ex.: id da mensagem do WhatsApp): a mesma não entra duas vezes. */
      origem_ref?: string | null
    }): Promise<ItemCaixa & { repetido?: boolean }> {
      const texto = lerTitulo(i.texto, 'Texto', 5000)
      const origem = lerOrigem(i.origem, 'manual')
      const origem_ref = i.origem_ref?.trim().slice(0, 200) || null
      if (origem_ref) {
        const [ja] = await rest.get<ItemCaixa>('caixa_entrada', { select: '*', origem: `eq.${origem}`, origem_ref: `eq.${origem_ref}` })
        if (ja) return { ...ja, repetido: true }
      }
      const cad = await cadastro()
      const p = i.projeto ? cad.projeto(i.projeto) : null
      const c = p ? cad.clienteOuGeral(i.cliente, p) : null
      const pessoa_id = i.pessoa?.trim() && p ? await cad.pessoa(i.pessoa, p) : null
      return rest.post<ItemCaixa>('caixa_entrada', {
        texto, projeto_id: p?.id ?? null, cliente_id: c?.id ?? null, pessoa_id, origem, status: 'nova',
        ...(origem_ref ? { origem_ref } : {}),
      })
    },

    /**
     * Classifica um item numa única transação (função classificar_item_caixa no banco):
     * vira tarefa, vira retorno ou é descartado. Validações aqui; o banco faz tudo junto.
     */
    async classificarItemCaixa(
      id: string,
      destino: 'tarefa' | 'retorno' | 'descartar',
      d: NovaTarefa & { tipo?: string; assunto?: string; pessoa?: string | null } = {},
    ): Promise<{ destino: string; id: string }> {
      const [item] = await rest.get<ItemCaixa>('caixa_entrada', { select: '*', id: `eq.${id}` })
      if (!item) falha('Item da caixa de entrada não encontrado.')
      if (item.status !== 'nova') falha(`Este item já foi classificado (${item.status}).`)
      if (destino === 'descartar') return rest.rpc('classificar_item_caixa', { p_item: id, p_destino: 'descartar', p_dados: {} })
      if (destino !== 'tarefa' && destino !== 'retorno') falha('Destino inválido: use tarefa, retorno ou descartar.')

      const cad = await cadastro()
      const termoProjeto = d.projeto ?? item.projeto_id ?? falha('Escolha o projeto antes de classificar.')
      const p = cad.projeto(termoProjeto)
      const clienteTermo = d.cliente !== undefined ? d.cliente : (item.projeto_id === p.id ? item.cliente_id : null)
      const c = cad.clienteOuGeral(clienteTermo, p)
      const nomePessoa = destino === 'tarefa' ? d.pediu : d.pessoa
      const pessoaId = nomePessoa?.trim() ? await cad.pessoa(nomePessoa, p) : (item.projeto_id === p.id ? item.pessoa_id : null)
      const prazo = d.prazo ? lerPrazo(d.prazo) : null
      const primeiraLinha = item.texto.split('\n')[0].trim()

      const dados: Record<string, unknown> = destino === 'tarefa'
        ? {
            titulo: lerTitulo(d.titulo ?? primeiraLinha.slice(0, 200)),
            descricao: d.descricao?.trim() || null,
            projeto_id: p.id,
            cliente_id: c?.id ?? null,
            status: d.status ? lerStatus(d.status) : 'a_fazer',
            prazo,
            pediu_id: pessoaId,
          }
        : {
            tipo: d.tipo === 'prometido' ? 'prometido' : 'sem_resposta',
            assunto: lerTitulo(d.assunto ?? primeiraLinha.slice(0, 300), 'Assunto', 300),
            projeto_id: p.id,
            cliente_id: c?.id ?? null,
            pessoa_id: pessoaId,
            prazo,
          }
      return rest.rpc('classificar_item_caixa', { p_item: id, p_destino: destino, p_dados: dados })
    },

    // ------------------------------------------------------------- relatórios
    async relatorios(f: { projeto?: string; cliente?: string; semanas?: number } = {}) {
      const cad = await cadastro()
      const params: Record<string, string> = { select: '*', order: 'semana.desc' }
      if (f.projeto) params.projeto_id = `eq.${cad.projeto(f.projeto).id}`
      if (f.cliente) params.cliente_id = `eq.${cad.cliente(f.cliente, f.projeto ? cad.projeto(f.projeto) : undefined).id}`
      if (f.semanas) params.semana = `gte.${somarDias(segundaDaSemana(hoje()), -7 * (f.semanas - 1))}`
      const [rels, anexos] = await Promise.all([
        rest.get<Relatorio>('relatorios', params),
        rest.get<Pick<Anexo, 'id' | 'relatorio_id'>>('relatorio_anexos', { select: 'id,relatorio_id' }),
      ])
      const nAnexos = new Map<string, number>()
      for (const a of anexos) nAnexos.set(a.relatorio_id, (nAnexos.get(a.relatorio_id) ?? 0) + 1)
      const alvo = (r: Relatorio) => (r.cliente_id ? cad.cli.get(r.cliente_id)?.nome : cad.proj.get(r.projeto_id)?.nome) ?? '?'
      rels.sort((a, b) => b.semana.localeCompare(a.semana) || alvo(a).localeCompare(alvo(b)))
      return { cadastro: cad, relatorios: rels.map((r) => ({ ...r, anexos: nAnexos.get(r.id) ?? 0 })) }
    },

    /** Um relatório com anexos. Por id, ou por projeto/cliente/semana. */
    async relatorio(q: { id?: string; projeto?: string; cliente?: string | null; semana?: string }) {
      const cad = await cadastro()
      let r: Relatorio | null
      if (q.id) r = await umRelatorio(q.id)
      else {
        const p = cad.projeto(q.projeto ?? falha('Informe o relatório (id) ou o projeto.'))
        const c = cad.clienteOuGeral(q.cliente, p)
        const semana = lerSemana(q.semana)
        r = await acharRelatorio(p.id, c?.id ?? null, semana)
        if (!r) falha(`Não há relatório de ${c?.nome ?? p.nome} na semana de ${semana.slice(8, 10)}/${semana.slice(5, 7)}.`)
      }
      const anexos = await rest.get<Anexo>('relatorio_anexos', { select: '*', relatorio_id: `eq.${r.id}`, order: 'criado_em' })
      return { cadastro: cad, relatorio: r, anexos }
    },

    /**
     * Abre o relatório da semana; se não existe, cria em rascunho já com o
     * "o que fizemos" vindo do "próxima semana" da semana anterior.
     */
    async abrirOuCriarRelatorio(i: { projeto: string; cliente?: string | null; semana?: string }): Promise<{ relatorio: Relatorio; criado: boolean }> {
      const cad = await cadastro()
      const p = cad.projeto(i.projeto)
      const c = cad.clienteOuGeral(i.cliente, p)
      const semana = lerSemana(i.semana)
      const existe = await acharRelatorio(p.id, c?.id ?? null, semana)
      if (existe) return { relatorio: existe, criado: false }
      const anterior = await acharRelatorio(p.id, c?.id ?? null, somarDias(semana, -7))
      const novo = await rest.post<Relatorio>('relatorios', {
        projeto_id: p.id, cliente_id: c?.id ?? null, semana, status: 'rascunho', feito: anterior?.proxima ?? null,
      })
      return { relatorio: novo, criado: true }
    },

    /**
     * Grava o relatório da semana (upsert por projeto + cliente + segunda-feira).
     * Sempre fica em rascunho e nunca envia nada. Relatório já enviado não é alterado.
     */
    async salvarRelatorio(i: CamposRelatorio & {
      id?: string
      projeto?: string
      cliente?: string | null
      semana?: string
      anexos?: { tipo: 'pdf' | 'html'; nome?: string; url: string }[]
    }, origemAnexo: Anexo['origem'] = 'automacao') {
      const campos = camposRelatorio(i)
      let atual: Relatorio | null
      let base: { projeto_id: string; cliente_id: string | null; semana: string }
      if (i.id) {
        atual = await umRelatorio(i.id)
        base = { projeto_id: atual.projeto_id, cliente_id: atual.cliente_id, semana: atual.semana }
      } else {
        const cad = await cadastro()
        const p = cad.projeto(i.projeto ?? falha('Projeto obrigatório.'))
        const c = cad.clienteOuGeral(i.cliente, p)
        base = { projeto_id: p.id, cliente_id: c?.id ?? null, semana: lerSemana(i.semana) }
        atual = await acharRelatorio(base.projeto_id, base.cliente_id, base.semana)
      }
      if (atual?.status === 'enviado') {
        falha('Este relatório já foi marcado como enviado. Volte para rascunho no app antes de alterar.')
      }
      const anexos = (i.anexos ?? []).map((a) => {
        const tipo = a.tipo === 'pdf' || a.tipo === 'html' ? a.tipo : falha('Anexo: tipo deve ser pdf ou html.')
        return { tipo, nome: a.nome?.trim() || (tipo === 'pdf' ? 'Relatório (PDF)' : 'Relatório (HTML)'), url: lerUrlHttps(a.url, 'Link do anexo') }
      })
      const completo = { ...(atual ?? {}), ...base, ...campos } as Relatorio
      await completarNumeros(completo, campos)
      const gravar: Record<string, unknown> = { ...campos }
      for (const k of ['custo_por_resultado', 'variacao_pct'] as const) {
        if (completo[k] !== undefined && completo[k] !== atual?.[k]) gravar[k] = completo[k]
      }
      let rel: Relatorio
      let criado = false
      if (atual) {
        rel = Object.keys(gravar).length
          ? (await rest.patch<Relatorio>('relatorios', { id: `eq.${atual.id}` }, gravar))[0] ?? { ...atual, ...gravar }
          : atual
      } else {
        rel = await rest.post<Relatorio>('relatorios', { ...base, ...gravar, status: 'rascunho' })
        criado = true
      }
      const novosAnexos: Anexo[] = []
      for (const a of anexos) {
        novosAnexos.push(await rest.post<Anexo>('relatorio_anexos', { relatorio_id: rel.id, ...a, origem: origemAnexo }))
      }
      return { relatorio: rel, criado, anexos: novosAnexos }
    },

    async marcarEnviado(id: string, enviado: boolean): Promise<Relatorio> {
      const [r] = await rest.patch<Relatorio>('relatorios', { id: `eq.${id}` }, enviado
        ? { status: 'enviado', enviado_em: agora().toISOString() }
        : { status: 'rascunho', enviado_em: null })
      return r ?? falha(`Relatório ${id} não encontrado.`)
    },

    async anexar(relatorioId: string, a: { tipo: 'pdf' | 'html'; nome?: string; url?: string | null; storage_path?: string | null }, origem: Anexo['origem'] = 'manual'): Promise<Anexo> {
      if (a.tipo !== 'pdf' && a.tipo !== 'html') falha('Anexo: tipo deve ser pdf ou html.')
      const url = a.url?.trim() ? lerUrlHttps(a.url, 'Link do anexo') : null
      if (a.tipo === 'html' && !url) falha('Para anexo HTML, informe o link (https://).')
      if (a.tipo === 'pdf' && !url && !a.storage_path) falha('Para anexo PDF, envie o arquivo ou informe o link.')
      await umRelatorio(relatorioId)
      return rest.post<Anexo>('relatorio_anexos', {
        relatorio_id: relatorioId,
        tipo: a.tipo,
        nome: a.nome?.trim() || (a.tipo === 'pdf' ? 'Relatório (PDF)' : 'Relatório (HTML)'),
        url,
        storage_path: a.storage_path ?? null,
        origem,
      })
    },

    async removerAnexo(id: string): Promise<Anexo> {
      const [a] = await rest.get<Anexo>('relatorio_anexos', { select: '*', id: `eq.${id}` })
      if (!a) falha('Anexo não encontrado.')
      await rest.delete('relatorio_anexos', { id: `eq.${id}` })
      return a
    },

    async apagarRelatorio(id: string): Promise<Anexo[]> {
      const anexos = await rest.get<Anexo>('relatorio_anexos', { select: '*', relatorio_id: `eq.${id}` })
      const n = await rest.delete('relatorios', { id: `eq.${id}` })
      if (!n) falha(`Relatório ${id} não encontrado.`)
      return anexos
    },
  }
}

export type Dados = ReturnType<typeof criarDados>
