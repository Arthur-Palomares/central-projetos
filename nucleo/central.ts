// Camada de texto da Central, usada pelo Conector MCP e pelo script (scripts/central.ts).
// As regras e validações ficam em dados.ts (as mesmas do app); aqui só formatamos
// respostas curtas em pt-BR, para o Claude ler e o Arthur ler no celular.

import { criarDados, ordenarTarefas, type Cadastro } from './dados.ts'
import { fmtCurta, fmtDM, hojeSP, rotuloPrazo, somarDias } from './datas.ts'
import { brl, falha, lerPrazo, plural } from './regras.ts'
import type { Rest } from './supabase-rest.ts'
import { criarSincTrello, situacaoTrello } from './sinc-trello.ts'
import { numerosRelatorio, textoRelatorio } from './textos.ts'
import { ROTULO_STATUS, rotuloFechado, type Carga, type Relatorio, type Retorno, type Sincronizacao, type Status, type Tarefa } from './tipos.ts'
import type { Trello } from './trello.ts'

export { STATUS, ROTULO_STATUS } from './tipos.ts'
export type { Status } from './tipos.ts'

const ROTULO_MUDANCA: Record<string, string> = {
  prazo: 'prazo', titulo: 'título', descricao: 'descrição', cliente: 'cliente',
}

export function criarCentral(rest: Rest, agora: () => Date = () => new Date()) {
  const d = criarDados(rest, agora)
  const hoje = () => hojeSP(agora())

  function linhaTarefa(cad: Cadastro, t: Tarefa, comProjeto = true) {
    const pr = rotuloPrazo(t.prazo, hoje())
    const pediu = cad.nomePessoa(t.pediu_id)
    const onde = comProjeto ? cad.alvo(t) : (t.cliente_id ? cad.cli.get(t.cliente_id)?.nome ?? '' : 'Geral')
    const fechado = t.status !== 'concluida' ? rotuloFechado(t.origem_dados) : null
    return `- [${ROTULO_STATUS[t.status] ?? t.status}] ${t.titulo} · ${onde} · ${pr.texto}${pediu ? ` · pediu: ${pediu}` : ''}${fechado ? ` · ${fechado}` : ''} (id: ${t.id})`
  }

  function linhaRetorno(cad: Cadastro, r: Retorno) {
    const pessoa = cad.nomePessoa(r.pessoa_id) ?? '—'
    const quem = r.tipo === 'prometido' ? `Você → ${pessoa}` : `${pessoa} → você`
    const pr = r.prazo ? ` · ${rotuloPrazo(r.prazo, hoje()).texto}` : ''
    const desde = r.criado_em ? ` · desde ${fmtCurta(hojeSP(new Date(r.criado_em)))}` : ''
    return `- [${r.tipo === 'prometido' ? 'Prometido' : 'Sem resposta'}${r.status === 'resolvido' ? ', resolvido' : ''}] ${r.assunto} · ${quem} · ${cad.alvo(r)}${pr}${desde} (id: ${r.id})`
  }

  /** Uma linha sobre o Trello para o resumo; null se nenhum quadro foi escolhido. */
  async function linhaTrello(): Promise<string | null> {
    const [quadros, [ult]] = await Promise.all([
      rest.get('trello_quadros', { select: 'id', ativo: 'eq.true' }),
      rest.get<Sincronizacao>('sincronizacoes', { select: '*', fonte: 'eq.trello', order: 'inicio.desc', limit: '1' }),
    ])
    const s = situacaoTrello(ult ?? null, quadros.length > 0, agora())
    if (!s) return null
    if (s.nunca) return 'Trello: ainda não sincronizou.'
    if (s.erro) return `Trello: ATENÇÃO, a sincronização de ${s.quando} falhou: ${s.erro}`
    const partes = [s.criadas && `${s.criadas} nova${s.criadas === 1 ? '' : 's'}`, s.atualizadas && plural(s.atualizadas, 'atualizada', 'atualizadas')].filter(Boolean)
    return `Trello: sincronizado em ${s.quando} (${partes.length ? partes.join(', ') : 'nada novo'}).${s.velha ? ' Atenção: faz mais de 36 h; confira em Ajustes → Trello.' : ''}`
  }

  function alvoRelatorio(cad: Cadastro, r: Pick<Relatorio, 'projeto_id' | 'cliente_id'>) {
    return (r.cliente_id ? cad.cli.get(r.cliente_id)?.nome : cad.proj.get(r.projeto_id)?.nome) ?? '?'
  }

  return {
    /** Visão do dia: abertas por projeto + atrasadas + hoje. */
    async resumo(): Promise<string> {
      const h = hoje()
      const [cad, carga, urgentes, caixaSemProjeto, trello] = await Promise.all([
        d.cadastro(),
        rest.get<Carga>('v_carga_projeto', { select: '*', order: 'ordem' }),
        rest.get<Tarefa>('tarefas', { select: '*', status: 'neq.concluida', prazo: `lte.${h}`, order: 'prazo' }),
        rest.get('caixa_entrada', { select: 'id', status: 'eq.nova', projeto_id: 'is.null' }),
        linhaTrello().catch(() => null),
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
      if (trello) L.push(trello)

      const atrasadas = ordenarTarefas(urgentes.filter((t) => t.prazo! < h))
      const deHoje = ordenarTarefas(urgentes.filter((t) => t.prazo === h))
      L.push('', `Atrasadas (${atrasadas.length}):`, ...(atrasadas.length ? atrasadas.map((t) => linhaTarefa(cad, t)) : ['- nenhuma']))
      L.push('', `Vencem hoje (${deHoje.length}):`, ...(deHoje.length ? deHoje.map((t) => linhaTarefa(cad, t)) : ['- nenhuma']))
      return L.join('\n')
    },

    async listarTarefas(f: { projeto?: string; cliente?: string; status?: string; ate?: string; todas?: boolean }): Promise<string> {
      const { cadastro: cad, tarefas: ts } = await d.tarefas(f)
      if (!ts.length) return 'Nenhuma tarefa com esses filtros.'
      const grupos = new Map<string, Tarefa[]>()
      for (const pr of cad.projetos) grupos.set(pr.id, [])
      for (const t of ts) (grupos.get(t.projeto_id) ?? grupos.set(t.projeto_id, []).get(t.projeto_id)!).push(t)
      const L = [`${plural(ts.length, 'tarefa', 'tarefas')}:`]
      for (const [pid, lista] of grupos) {
        if (!lista.length) continue
        L.push('', `${cad.proj.get(pid)?.nome ?? '?'} (${lista.length})`)
        L.push(...ordenarTarefas(lista).map((t) => linhaTarefa(cad, t)))
      }
      return L.join('\n')
    },

    async criarTarefa(i: { titulo?: string; projeto?: string; cliente?: string; prazo?: string; descricao?: string; pediu?: string; status?: string }): Promise<string> {
      const t = await d.criarTarefa(i, 'claude')
      const cad = await d.cadastro()
      return `Tarefa criada: ${t.titulo} · ${cad.alvo(t)} · ${rotuloPrazo(t.prazo, hoje()).texto} (id: ${t.id})`
    },

    async atualizarTarefa(
      id: string,
      m: { status?: string; prazo?: string; semPrazo?: boolean; titulo?: string; cliente?: string; descricao?: string },
    ): Promise<string> {
      const { tarefa, mudou } = await d.atualizarTarefa(id, m)
      const cad = await d.cadastro()
      const desc = mudou.map((k) => {
        if (k === 'status') return tarefa.status === 'concluida' ? 'concluída' : `status ${ROTULO_STATUS[tarefa.status as Status]}`
        if (k === 'prazo') return tarefa.prazo ? `prazo ${rotuloPrazo(tarefa.prazo, hoje()).texto}` : 'sem prazo'
        if (k === 'cliente') return tarefa.cliente_id ? `cliente ${cad.cli.get(tarefa.cliente_id)?.nome}` : 'sem cliente'
        return ROTULO_MUDANCA[k] ?? k
      })
      return `Tarefa atualizada (${desc.join(', ')}): ${tarefa.titulo} · ${cad.alvo(tarefa)} (id: ${id})`
    },

    async apagarTarefa(id: string): Promise<string> {
      await d.apagarTarefa(id)
      return `Tarefa ${id} apagada.`
    },

    async verProjeto(termo: string): Promise<string> {
      const v = await d.projeto(termo)
      const { cadastro: cad, projeto: p, clientes, pessoas, carga: c, abertas: ts, retornos: rs } = v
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
        L.push(`${nome}:`, ...lista.map((t) => linhaTarefa(cad, t, false)))
      }
      L.push('', `Retornos pendentes (${rs.length}):`, ...(rs.length ? rs.map((r) => linhaRetorno(cad, r)) : ['- nenhum']))
      return L.join('\n')
    },

    async listarRetornos(f: { projeto?: string; todos?: boolean }): Promise<string> {
      const { cadastro: cad, retornos: rs } = await d.retornos(f)
      if (!rs.length) return 'Nenhum retorno pendente.'
      return [`${plural(rs.length, 'retorno', 'retornos')}:`, ...rs.map((r) => linhaRetorno(cad, r))].join('\n')
    },

    async criarRetorno(i: { tipo?: string; assunto?: string; projeto?: string; cliente?: string; pessoa?: string; prazo?: string }): Promise<string> {
      const r = await d.criarRetorno(i)
      const cad = await d.cadastro()
      return `Retorno registrado: ${r.assunto} · ${cad.alvo(r)}${r.prazo ? ` · ${rotuloPrazo(r.prazo, hoje()).texto}` : ''} (id: ${r.id})`
    },

    async resolverRetorno(id: string): Promise<string> {
      const r = await d.resolverRetorno(id)
      return `Retorno resolvido: ${r.assunto}`
    },

    async listarCaixa(f: { projeto?: string }): Promise<string> {
      const { cadastro: cad, itens } = await d.caixa(f)
      if (!itens.length) return 'Caixa de entrada vazia.'
      return [
        `${plural(itens.length, 'item', 'itens')} na caixa de entrada:`,
        ...itens.map((x) => {
          const pessoa = cad.nomePessoa(x.pessoa_id)
          const fechado = rotuloFechado(x.origem_dados)
          return `- ${x.texto.split('\n')[0].slice(0, 140)} · ${x.projeto_id ? cad.alvo({ projeto_id: x.projeto_id, cliente_id: x.cliente_id }) : 'sem projeto'}${pessoa ? ` · ${pessoa}` : ''} · ${x.origem}${fechado ? ` · ${fechado}` : ''} · ${fmtCurta(hojeSP(new Date(x.criado_em)))} (id: ${x.id})`
        }),
      ].join('\n')
    },

    /** Roda a sincronização do Trello agora (a mesma do cron e do botão do app). */
    async sincronizarTrello(trello: Trello | null): Promise<string> {
      if (!trello) falha('O Trello não está configurado no app: faltam TRELLO_API_KEY e TRELLO_TOKEN nas variáveis da Vercel.')
      const r = await criarSincTrello(rest, agora).sincronizar(trello)
      if (r.erro && !r.quadros.some((q) => !q.erro)) falha(`A sincronização do Trello falhou: ${r.erro}`)
      const partes = [
        r.criadas && plural(r.criadas, 'sugestão nova na caixa', 'sugestões novas na caixa'),
        r.atualizadas && plural(r.atualizadas, 'atualizada', 'atualizadas'),
        r.fechadas && plural(r.fechadas, 'fechada no Trello', 'fechadas no Trello'),
      ].filter(Boolean)
      const L = [`Trello sincronizado (@${r.usuario}): ${partes.length ? partes.join(', ') : 'nada novo'}.`]
      if (r.quadros.length) {
        L.push(`Quadros: ${r.quadros.map((q) => (q.erro ? `${q.nome}: ${q.erro}` : `${q.nome}: ${plural(q.cartoes, 'card', 'cards')}`)).join(' · ')}`)
      }
      for (const a of r.avisos) L.push(`Aviso: ${a}`)
      if (r.criadas) L.push('Sugestões só viram tarefa quando o Arthur aceitar (no app, em Caixa).')
      return L.join('\n')
    },

    /** Sugestão ou captura do Claude: vai para a caixa e só vira tarefa quando o Arthur aceitar. */
    async mandarParaCaixa(i: { texto?: string; projeto?: string; cliente?: string; pessoa?: string; origem?: string }): Promise<string> {
      const x = await d.capturar({ ...i, origem: i.origem || 'claude' })
      const cad = await d.cadastro()
      const onde = x.projeto_id ? cad.alvo({ projeto_id: x.projeto_id, cliente_id: x.cliente_id }) : 'sem projeto'
      const pessoa = cad.nomePessoa(x.pessoa_id)
      return [
        `Mandado para a caixa de entrada: ${x.texto.split('\n')[0].slice(0, 140)} · ${onde}${pessoa ? ` · ${pessoa}` : ''} (id: ${x.id})`,
        'Ainda não é tarefa. O Arthur decide no app (virar tarefa, retorno ou descartar).',
      ].join('\n')
    },

    async classificarItemCaixa(
      id: string,
      destino: string,
      dados: { titulo?: string; projeto?: string; cliente?: string; prazo?: string; descricao?: string; pediu?: string; tipo?: string; assunto?: string; pessoa?: string } = {},
    ): Promise<string> {
      const dest = destino === 'tarefa' || destino === 'retorno' || destino === 'descartar'
        ? destino
        : falha('Destino inválido: use tarefa, retorno ou descartar.')
      const r = await d.classificarItemCaixa(id, dest, dados)
      if (dest === 'descartar') return 'Item descartado da caixa de entrada.'
      const cad = await d.cadastro()
      if (dest === 'tarefa') {
        const t = await d.tarefa(r.id)
        return `Item virou tarefa: ${t.titulo} · ${cad.alvo(t)} · ${rotuloPrazo(t.prazo, hoje()).texto} (id: ${t.id})`
      }
      const { retornos } = await d.retornos({ todos: true })
      const ret = retornos.find((x) => x.id === r.id)
      return `Item virou retorno: ${ret?.assunto ?? ''} · ${ret ? cad.alvo(ret) : ''} (id: ${r.id})`
    },

    async verRelatorio(q: { id?: string; projeto?: string; cliente?: string; semana?: string }): Promise<string> {
      if (!q.id && !q.projeto) {
        const { cadastro: cad, relatorios } = await d.relatorios({ semanas: 4 })
        if (!relatorios.length) return 'Nenhum relatório nas últimas 4 semanas.'
        const L = ['Relatórios das últimas 4 semanas:']
        let semana = ''
        for (const r of relatorios) {
          if (r.semana !== semana) { semana = r.semana; L.push('', `Semana ${fmtDM(semana)}:`) }
          L.push(`- ${alvoRelatorio(cad, r)} · ${r.status === 'enviado' ? 'enviado' : r.status}${r.anexos ? ` · ${plural(r.anexos, 'anexo', 'anexos')}` : ''} (id: ${r.id})`)
        }
        return L.join('\n')
      }
      const { cadastro: cad, relatorio: r, anexos } = await d.relatorio(q)
      const alvo = alvoRelatorio(cad, r)
      const L = [
        `${alvo} · ${cad.proj.get(r.projeto_id)?.nome} · semana ${fmtDM(r.semana)} a ${fmtDM(somarDias(r.semana, 6))} · ${r.status}${r.enviado_em ? ` em ${fmtDM(hojeSP(new Date(r.enviado_em)))}` : ''} (id: ${r.id})`,
        '',
        textoRelatorio(r, alvo),
      ]
      if (r.resumo) L.push('', `Resumo interno: ${r.resumo}`)
      L.push('', `Anexos (${anexos.length}):`, ...(anexos.length ? anexos.map((a) => `- ${a.tipo.toUpperCase()} ${a.nome}${a.url ? ` · ${a.url}` : ' · no app'}`) : ['- nenhum']))
      return L.join('\n')
    },

    async salvarRelatorio(i: Parameters<typeof d.salvarRelatorio>[0]): Promise<string> {
      const { relatorio: r, criado, anexos } = await d.salvarRelatorio(i, 'automacao')
      const cad = await d.cadastro()
      const n = numerosRelatorio(r)
      return [
        `Relatório ${criado ? 'criado' : 'atualizado'} em rascunho: ${alvoRelatorio(cad, r)} · semana ${fmtDM(r.semana)} (id: ${r.id})`,
        `Investimento ${n.investimento} · Resultados ${n.resultados} · Custo por resultado ${n.custo}${n.variacao ? ` (${n.variacao})` : ''}`,
        anexos.length ? `${plural(anexos.length, 'anexo adicionado', 'anexos adicionados')}.` : '',
        'Nada foi enviado ao cliente: o Arthur revisa no app e envia.',
      ].filter(Boolean).join('\n')
    },

    /** Semana (7 dias até hoje) vs. os 7 dias anteriores. */
    async verMetricas(f: { cliente?: string; projeto?: string; de?: string; ate?: string }): Promise<string> {
      const cad = await d.cadastro()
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
}

export type Central = ReturnType<typeof criarCentral>
