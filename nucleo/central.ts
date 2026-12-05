// Regras de negócio da Central, usadas pelo script (etapa 0) e pelo Conector MCP (etapa 1).
// Toda validação fica aqui; quem chama só traduz argumentos.
// Respostas em texto curto, pt-BR, para o Claude ler e o Arthur ler no celular.

import { dataValida, fmtCurta, hojeSP, rotuloPrazo, somarDias } from './datas.ts'
import { acharPorNome, normalizar } from './nomes.ts'
import type { Rest } from './supabase-rest.ts'

export const STATUS = ['a_fazer', 'em_andamento', 'aguardando', 'concluida'] as const
export type Status = (typeof STATUS)[number]
export const ROTULO_STATUS: Record<Status, string> = {
  a_fazer: 'A fazer',
  em_andamento: 'Fazendo',
  aguardando: 'Aguardando',
  concluida: 'Feito',
}

const APELIDOS_STATUS: Record<string, Status> = {
  a_fazer: 'a_fazer', 'a fazer': 'a_fazer', afazer: 'a_fazer', aberta: 'a_fazer',
  em_andamento: 'em_andamento', 'em andamento': 'em_andamento', fazendo: 'em_andamento', andamento: 'em_andamento',
  aguardando: 'aguardando', esperando: 'aguardando',
  concluida: 'concluida', concluido: 'concluida', feito: 'concluida', feita: 'concluida', pronta: 'concluida',
}

type Projeto = { id: string; slug: string; nome: string; sigla?: string; ordem?: number }
type Cliente = { id: string; slug: string; nome: string; projeto_id: string }
type Pessoa = { id: string; nome: string; projeto_id: string | null }
type Tarefa = {
  id: string
  titulo: string
  projeto_id: string
  cliente_id: string | null
  status: Status
  prazo: string | null
  pediu_id: string | null
  origem?: string
  descricao?: string | null
}
type Retorno = {
  id: string
  tipo: 'prometido' | 'sem_resposta'
  assunto: string
  projeto_id: string
  cliente_id: string | null
  pessoa_id: string | null
  prazo: string | null
  status: 'aberto' | 'resolvido'
  criado_em: string
}
type Carga = {
  id: string
  slug: string
  nome: string
  ordem: number
  abertas: number
  atrasadas: number
  vencem_hoje: number
  aguardando: number
  retornos_abertos: number
  na_caixa: number
}

type CadastroMin = {
  pes: Map<string, Pessoa>
  alvo: (t: { projeto_id: string; cliente_id: string | null }) => string
}

function falha(msg: string): never {
  throw new Error(msg)
}

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`
}

function lerStatus(s: string): Status {
  const st = APELIDOS_STATUS[normalizar(s).replace(/-/g, '_')]
  return st ?? falha(`Status "${s}" inválido. Use: a_fazer, em_andamento (fazendo), aguardando ou concluida (feito).`)
}

function lerPrazo(p: string): string {
  return dataValida(p.trim()) ? p.trim() : falha(`Prazo "${p}" inválido. Use AAAA-MM-DD (ex.: 2026-12-05).`)
}

function lerTitulo(t: string | undefined, campo = 'Título', max = 200): string {
  const x = (t ?? '').trim()
  if (!x) falha(`${campo} obrigatório.`)
  if (x.length > max) falha(`${campo} tem ${x.length} caracteres; o máximo é ${max}.`)
  return x
}

function brl(n: number): string {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ')
}

export function criarCentral(rest: Rest, agora: () => Date = () => new Date()) {
  const hoje = () => hojeSP(agora())

  async function cadastro() {
    const [projetos, clientes, pessoas] = await Promise.all([
      rest.get<Projeto>('projetos', { select: 'id,slug,nome,sigla,ordem', ativo: 'eq.true', order: 'ordem' }),
      rest.get<Cliente>('clientes', { select: 'id,slug,nome,projeto_id', ativo: 'eq.true', order: 'nome' }),
      rest.get<Pessoa>('pessoas', { select: 'id,nome,projeto_id', order: 'nome' }),
    ])
    projetos.sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
    const proj = new Map(projetos.map((p) => [p.id, p]))
    const cli = new Map(clientes.map((c) => [c.id, c]))
    const pes = new Map(pessoas.map((p) => [p.id, p]))

    function projeto(termo: string): Projeto {
      const r = acharPorNome(projetos, termo, 'projeto')
      return 'ok' in r ? r.ok : falha(r.erro)
    }
    /** Acha o cliente entre todos e garante que é do projeto informado. */
    function cliente(termo: string, p?: Projeto): Cliente {
      const candidatos = p ? clientes.filter((c) => c.projeto_id === p.id) : clientes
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
    function alvo(t: { projeto_id: string; cliente_id: string | null }) {
      const p = proj.get(t.projeto_id)?.nome ?? '?'
      const c = t.cliente_id ? cli.get(t.cliente_id)?.nome : null
      return c ? `${p} › ${c}` : p
    }
    function linhaTarefa(t: Tarefa, comProjeto = true) {
      const pr = rotuloPrazo(t.prazo, hoje())
      const pediu = t.pediu_id ? pes.get(t.pediu_id)?.nome : null
      const onde = comProjeto ? alvo(t) : (t.cliente_id ? cli.get(t.cliente_id)?.nome ?? '' : 'Geral')
      return `- [${ROTULO_STATUS[t.status] ?? t.status}] ${t.titulo} · ${onde} · ${pr.texto}${pediu ? ` · pediu: ${pediu}` : ''} (id: ${t.id})`
    }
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
    return { projetos, clientes, proj, cli, pes, projeto, cliente, alvo, linhaTarefa, pessoa }
  }

  function ordenar(ts: Tarefa[]) {
    return ts.sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') || a.titulo.localeCompare(b.titulo))
  }

  return {
    /** Visão do dia: abertas por projeto + atrasadas + hoje. */
    async resumo(): Promise<string> {
      const h = hoje()
      const [cad, carga, urgentes, caixaSemProjeto] = await Promise.all([
        cadastro(),
        rest.get<Carga>('v_carga_projeto', { select: '*', order: 'ordem' }),
        rest.get<Tarefa>('tarefas', { select: '*', status: 'neq.concluida', prazo: `lte.${h}`, order: 'prazo' }),
        rest.get('caixa_entrada', { select: 'id', status: 'eq.nova', projeto_id: 'is.null' }),
      ])
      carga.sort((a, b) => a.ordem - b.ordem)
      const L = [`Resumo de ${fmtCurta(h)} (hoje em São Paulo)`, '', 'Tarefas abertas por projeto:']
      for (const c of carga) {
        const det = [
          c.atrasadas && plural(c.atrasadas, 'atrasada', 'atrasadas'),
          c.vencem_hoje && `${c.vencem_hoje} vence${c.vencem_hoje === 1 ? '' : 'm'} hoje`,
          c.aguardando && `${c.aguardando} aguardando`,
        ].filter(Boolean)
        const extra = [
          c.retornos_abertos && plural(c.retornos_abertos, 'retorno pendente', 'retornos pendentes'),
          c.na_caixa && `${c.na_caixa} na caixa`,
        ].filter(Boolean)
        L.push(`- ${c.nome}: ${plural(c.abertas, 'aberta', 'abertas')}${det.length ? ` (${det.join(', ')})` : ''}${extra.length ? ` · ${extra.join(' · ')}` : ''}`)
      }
      const tot = (k: keyof Carga) => carga.reduce((s, c) => s + Number(c[k] ?? 0), 0)
      L.push(`Total: ${plural(tot('abertas'), 'aberta', 'abertas')}, ${plural(tot('atrasadas'), 'atrasada', 'atrasadas')}, ${tot('vencem_hoje')} vencendo hoje.`)
      if (caixaSemProjeto.length) L.push(`Caixa de entrada sem projeto: ${caixaSemProjeto.length}.`)

      const atrasadas = ordenar(urgentes.filter((t) => t.prazo! < h))
      const deHoje = ordenar(urgentes.filter((t) => t.prazo === h))
      L.push('', `Atrasadas (${atrasadas.length}):`, ...(atrasadas.length ? atrasadas.map((t) => cad.linhaTarefa(t)) : ['- nenhuma']))
      L.push('', `Vencem hoje (${deHoje.length}):`, ...(deHoje.length ? deHoje.map((t) => cad.linhaTarefa(t)) : ['- nenhuma']))
      return L.join('\n')
    },

    async listarTarefas(f: { projeto?: string; cliente?: string; status?: string; ate?: string; todas?: boolean }): Promise<string> {
      const cad = await cadastro()
      const params: Record<string, string> = { select: '*', order: 'prazo.asc.nullslast,criado_em', limit: '300' }
      const p = f.projeto ? cad.projeto(f.projeto) : undefined
      if (p) params.projeto_id = `eq.${p.id}`
      if (f.cliente) {
        const c = cad.cliente(f.cliente, p)
        params.cliente_id = `eq.${c.id}`
        params.projeto_id = `eq.${c.projeto_id}`
      }
      if (f.status) params.status = `in.(${f.status.split(',').map(lerStatus).join(',')})`
      else if (!f.todas) params.status = 'neq.concluida'
      if (f.ate) params.prazo = `lte.${lerPrazo(f.ate)}`

      const ts = await rest.get<Tarefa>('tarefas', params)
      if (!ts.length) return 'Nenhuma tarefa com esses filtros.'
      const grupos = new Map<string, Tarefa[]>()
      for (const pr of cad.projetos) grupos.set(pr.id, [])
      for (const t of ts) (grupos.get(t.projeto_id) ?? grupos.set(t.projeto_id, []).get(t.projeto_id)!).push(t)
      const L = [`${plural(ts.length, 'tarefa', 'tarefas')}:`]
      for (const [pid, lista] of grupos) {
        if (!lista.length) continue
        L.push('', `${cad.proj.get(pid)?.nome ?? '?'} (${lista.length})`)
        L.push(...ordenar(lista).map((t) => cad.linhaTarefa(t)))
      }
      return L.join('\n')
    },

    async criarTarefa(i: {
      titulo?: string
      projeto?: string
      cliente?: string
      prazo?: string
      descricao?: string
      pediu?: string
      status?: string
    }): Promise<string> {
      const titulo = lerTitulo(i.titulo)
      const prazo = i.prazo ? lerPrazo(i.prazo) : null
      const status = i.status ? lerStatus(i.status) : 'a_fazer'
      const cad = await cadastro()
      const p = cad.projeto(i.projeto ?? falha('Projeto obrigatório.'))
      const c = i.cliente ? cad.cliente(i.cliente, p) : null
      const pediu_id = i.pediu?.trim() ? await cad.pessoa(i.pediu, p) : null
      const t = await rest.post<Tarefa>('tarefas', {
        titulo,
        projeto_id: p.id,
        cliente_id: c?.id ?? null,
        prazo,
        status,
        descricao: i.descricao?.trim() || null,
        pediu_id,
        origem: 'claude',
      })
      return `Tarefa criada: ${titulo} · ${cad.alvo(t)} · ${rotuloPrazo(prazo, hoje()).texto} (id: ${t.id})`
    },

    async atualizarTarefa(
      id: string,
      m: { status?: string; prazo?: string; semPrazo?: boolean; titulo?: string; cliente?: string; descricao?: string },
    ): Promise<string> {
      const [t] = await rest.get<Tarefa>('tarefas', { select: '*', id: `eq.${id}` })
      if (!t) falha(`Tarefa ${id} não encontrada.`)
      const cad = await cadastro()
      const mud: Record<string, unknown> = {}
      const desc: string[] = []
      if (m.status) { mud.status = lerStatus(m.status); desc.push(mud.status === 'concluida' ? 'concluída' : `status ${ROTULO_STATUS[mud.status as Status]}`) }
      if (m.semPrazo) { mud.prazo = null; desc.push('sem prazo') }
      else if (m.prazo) { mud.prazo = lerPrazo(m.prazo); desc.push(`prazo ${rotuloPrazo(mud.prazo as string, hoje()).texto}`) }
      if (m.titulo !== undefined) { mud.titulo = lerTitulo(m.titulo); desc.push('título') }
      if (m.descricao !== undefined) { mud.descricao = m.descricao.trim() || null; desc.push('descrição') }
      if (m.cliente !== undefined) {
        const p = cad.proj.get(t.projeto_id)!
        if (['', 'geral', 'nenhum'].includes(normalizar(m.cliente))) { mud.cliente_id = null; desc.push('sem cliente') }
        else { const c = cad.cliente(m.cliente, p); mud.cliente_id = c.id; desc.push(`cliente ${c.nome}`) }
      }
      if (!desc.length) falha('Nada para mudar: informe --status, --prazo, --sem-prazo, --titulo, --descricao ou --cliente.')
      const [nova] = await rest.patch<Tarefa>('tarefas', { id: `eq.${id}` }, mud)
      return `Tarefa atualizada (${desc.join(', ')}): ${(nova ?? { ...t, ...mud }).titulo} · ${cad.alvo(nova ?? t)} (id: ${id})`
    },

    async apagarTarefa(id: string): Promise<string> {
      const n = await rest.delete('tarefas', { id: `eq.${id}` })
      return n ? `Tarefa ${id} apagada.` : falha(`Tarefa ${id} não encontrada.`)
    },

    async verProjeto(termo: string): Promise<string> {
      const cad = await cadastro()
      const p = cad.projeto(termo)
      const [carga, ts, rs] = await Promise.all([
        rest.get<Carga>('v_carga_projeto', { select: '*', id: `eq.${p.id}` }),
        rest.get<Tarefa>('tarefas', { select: '*', projeto_id: `eq.${p.id}`, status: 'neq.concluida', order: 'prazo.asc.nullslast' }),
        rest.get<Retorno>('retornos', { select: '*', projeto_id: `eq.${p.id}`, status: 'eq.aberto', order: 'prazo.asc.nullslast' }),
      ])
      const clientes = cad.clientes.filter((c) => c.projeto_id === p.id)
      const pessoas = [...cad.pes.values()].filter((x) => x.projeto_id === p.id)
      const c = carga[0]
      const L = [
        `${p.nome} (${p.slug})`,
        `Clientes: ${clientes.length ? clientes.map((x) => `${x.nome} (${x.slug})`).join(', ') : 'nenhum (tarefas ficam em Geral)'}`,
        `Pessoas: ${pessoas.map((x) => x.nome).join(', ') || '—'}`,
        c ? `Carga: ${plural(c.abertas, 'aberta', 'abertas')}, ${plural(c.atrasadas, 'atrasada', 'atrasadas')}, ${c.vencem_hoje} vencendo hoje, ${c.aguardando} aguardando.` : '',
      ].filter(Boolean)
      const grupos: [string, Tarefa[]][] = [
        ...clientes.map((x) => [x.nome, ts.filter((t) => t.cliente_id === x.id)] as [string, Tarefa[]]),
        ['Geral', ts.filter((t) => !t.cliente_id)],
      ]
      L.push('', `Tarefas abertas (${ts.length}):`)
      if (!ts.length) L.push('- nenhuma')
      for (const [nome, lista] of grupos) {
        if (!lista.length) continue
        L.push(`${nome}:`, ...ordenar(lista).map((t) => cad.linhaTarefa(t, false)))
      }
      L.push('', `Retornos pendentes (${rs.length}):`, ...(rs.length ? rs.map((r) => linhaRetorno(r, cad)) : ['- nenhum']))
      return L.join('\n')
    },

    async listarRetornos(f: { projeto?: string; todos?: boolean }): Promise<string> {
      const cad = await cadastro()
      const params: Record<string, string> = { select: '*', order: 'prazo.asc.nullslast,criado_em' }
      if (!f.todos) params.status = 'eq.aberto'
      if (f.projeto) params.projeto_id = `eq.${cad.projeto(f.projeto).id}`
      const rs = await rest.get<Retorno>('retornos', params)
      if (!rs.length) return 'Nenhum retorno pendente.'
      return [`${plural(rs.length, 'retorno', 'retornos')}:`, ...rs.map((r) => linhaRetorno(r, cad))].join('\n')
    },

    async criarRetorno(i: { tipo?: string; assunto?: string; projeto?: string; cliente?: string; pessoa?: string; prazo?: string }): Promise<string> {
      const tipo = i.tipo === 'prometido' || i.tipo === 'sem_resposta'
        ? i.tipo
        : falha('Tipo inválido: use "prometido" (você ficou de dar retorno) ou "sem_resposta" (alguém espera resposta sua).')
      const assunto = lerTitulo(i.assunto, 'Assunto', 300)
      const prazo = i.prazo ? lerPrazo(i.prazo) : null
      const cad = await cadastro()
      const p = cad.projeto(i.projeto ?? falha('Projeto obrigatório.'))
      const c = i.cliente ? cad.cliente(i.cliente, p) : null
      const pessoa_id = i.pessoa?.trim() ? await cad.pessoa(i.pessoa, p) : null
      const r = await rest.post<Retorno>('retornos', { tipo, assunto, projeto_id: p.id, cliente_id: c?.id ?? null, pessoa_id, prazo, status: 'aberto' })
      return `Retorno registrado: ${assunto} · ${cad.alvo(r)}${prazo ? ` · ${rotuloPrazo(prazo, hoje()).texto}` : ''} (id: ${r.id})`
    },

    async resolverRetorno(id: string): Promise<string> {
      const rs = await rest.patch<Retorno>('retornos', { id: `eq.${id}` }, { status: 'resolvido' })
      return rs.length ? `Retorno resolvido: ${rs[0].assunto}` : falha(`Retorno ${id} não encontrado.`)
    },

    async listarCaixa(f: { projeto?: string }): Promise<string> {
      const cad = await cadastro()
      const params: Record<string, string> = { select: '*', status: 'eq.nova', order: 'criado_em.desc' }
      if (f.projeto) params.projeto_id = `eq.${cad.projeto(f.projeto).id}`
      const itens = await rest.get<{ id: string; texto: string; projeto_id: string | null; cliente_id: string | null; origem: string; criado_em: string }>('caixa_entrada', params)
      if (!itens.length) return 'Caixa de entrada vazia.'
      return [
        `${plural(itens.length, 'item', 'itens')} na caixa de entrada:`,
        ...itens.map((x) => `- ${x.texto.split('\n')[0].slice(0, 140)} · ${x.projeto_id ? cad.alvo({ projeto_id: x.projeto_id, cliente_id: x.cliente_id }) : 'sem projeto'} · ${x.origem} · ${fmtCurta(hojeSP(new Date(x.criado_em)))} (id: ${x.id})`),
      ].join('\n')
    },

    /** Semana (7 dias até hoje) vs. os 7 dias anteriores. */
    async verMetricas(f: { cliente?: string; projeto?: string; de?: string; ate?: string }): Promise<string> {
      const cad = await cadastro()
      const p = f.projeto ? cad.projeto(f.projeto) : undefined
      const c = cad.cliente(f.cliente ?? falha('Cliente obrigatório (--cliente).'), p)
      const ate = f.ate ? lerPrazo(f.ate) : hoje()
      const de = f.de ? lerPrazo(f.de) : somarDias(ate, -6)
      const dias = Math.round((Date.parse(ate) - Date.parse(de)) / 864e5) + 1
      const deAnt = somarDias(de, -dias)
      const linhas = await rest.get<{ data: string; investimento: number; resultados: number | null }>('metricas_campanha', {
        select: 'data,investimento,resultados',
        cliente_id: `eq.${c.id}`,
        data: `gte.${deAnt}`,
      })
      const soma = (a: string, b: string) => {
        const l = linhas.filter((x) => x.data >= a && x.data <= b)
        const inv = l.reduce((s, x) => s + Number(x.investimento ?? 0), 0)
        const res = l.reduce((s, x) => s + Number(x.resultados ?? 0), 0)
        return { n: l.length, inv, res, cpr: res ? inv / res : null }
      }
      const atual = soma(de, ate)
      const ant = soma(deAnt, somarDias(de, -1))
      if (!atual.n && !ant.n) return `Sem métricas ainda para ${c.nome} (a coleta automática chega na etapa 3).`
      const fmt = (x: typeof atual) =>
        `${brl(x.inv)} investidos · ${plural(x.res, 'resultado', 'resultados')} · ${x.cpr == null ? 'sem resultado' : `${brl(x.cpr)} por resultado`}`
      const L = [
        `${c.nome} (${cad.proj.get(c.projeto_id)?.nome})`,
        `${fmtCurta(de)} a ${fmtCurta(ate)}: ${fmt(atual)}`,
        `${fmtCurta(deAnt)} a ${fmtCurta(somarDias(de, -1))}: ${fmt(ant)}`,
      ]
      if (atual.cpr != null && ant.cpr != null && ant.cpr > 0) {
        const v = ((atual.cpr - ant.cpr) / ant.cpr) * 100
        L.push(`Custo por resultado ${v <= 0 ? 'caiu' : 'subiu'} ${Math.abs(v).toFixed(0)}% vs. o período anterior.`)
      }
      return L.join('\n')
    },
  }

  function linhaRetorno(r: Retorno, cad: CadastroMin) {
    const pessoa = r.pessoa_id ? cad.pes.get(r.pessoa_id)?.nome ?? '—' : '—'
    const quem = r.tipo === 'prometido' ? `Você → ${pessoa}` : `${pessoa} → você`
    const pr = r.prazo ? ` · ${rotuloPrazo(r.prazo, hoje()).texto}` : ''
    const desde = r.criado_em ? ` · desde ${fmtCurta(hojeSP(new Date(r.criado_em)))}` : ''
    return `- [${r.tipo === 'prometido' ? 'Prometido' : 'Sem resposta'}${r.status === 'resolvido' ? ', resolvido' : ''}] ${r.assunto} · ${quem} · ${cad.alvo(r)}${pr}${desde} (id: ${r.id})`
  }
}

export type Central = ReturnType<typeof criarCentral>
