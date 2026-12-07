// Camada de texto da Central, usada pelo Conector MCP e pelo script (scripts/central.ts).
// As regras e validações ficam em dados.ts (as mesmas do app); aqui só formatamos
// respostas curtas em pt-BR, para o Claude ler e o Arthur ler no celular.

import { criarDados, ordenarTarefas, type Cadastro } from './dados.ts'
import { fmtCurta, fmtDataHoraSP, fmtDM, hojeSP, rotuloPrazo, somarDias } from './datas.ts'
import { brl, falha, lerPrazo, numeroBR, plural } from './regras.ts'
import type { Rest } from './supabase-rest.ts'
import { normalizar } from './nomes.ts'
import { criarMetricas, nomeConta, rotuloStatus, rotuloTipo, singular, type EntradaCriativo, type EntradaMetrica, type NoMetrica, type ResumoMetricas, type Totais } from './metricas.ts'
import { criarSincTrello, situacaoTrello } from './sinc-trello.ts'
import { numerosRelatorio, textoRelatorio } from './textos.ts'
import { ROTULO_STATUS, rotuloFechado, type Carga, type Relatorio, type Retorno, type Sincronizacao, type Status, type Tarefa } from './tipos.ts'
import type { Trello } from './trello.ts'
import { criarWhatsapp, MINUTOS_PONTE_CAIDA, textoMensagem } from './whatsapp.ts'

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
    const feita = t.status === 'concluida' && t.concluido_em ? ` · feita em ${fmtDM(hojeSP(new Date(t.concluido_em)))}` : ''
    return `- [${ROTULO_STATUS[t.status] ?? t.status}] ${t.titulo} · ${onde} · ${pr.texto}${feita}${pediu ? ` · pediu: ${pediu}` : ''}${fechado ? ` · ${fechado}` : ''} (id: ${t.id})`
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

  const m = criarMetricas(rest, agora)
  const w = criarWhatsapp(rest, agora)

  /** Uma linha sobre a ponte do WhatsApp; null enquanto ela não foi instalada. */
  async function linhaWhatsapp(): Promise<string | null> {
    const s = await w.situacao()
    if (s.nunca) return null
    if (s.caida) return `WhatsApp: ATENÇÃO, a ponte está sem sinal desde ${fmtDataHoraSP(s.ultimoPulso!)} (mais de ${MINUTOS_PONTE_CAIDA} min). Confira a VM em Ajustes → WhatsApp.`
    if (s.desconectada) return 'WhatsApp: ATENÇÃO, a ponte está no ar mas desconectada do WhatsApp. Leia o QR de novo (Ajustes → WhatsApp).'
    return 'WhatsApp: ponte conectada.'
  }

  /** Uma linha por conta de anúncio ativa, para o resumo do dia. */
  async function linhasMetricas(): Promise<string[]> {
    return (await m.situacao()).map((s) => {
      const nome = nomeConta(s.conta)
      if (s.nunca) return `Anúncios: ${nome} ainda sem números (a rotina da manhã puxa do Meta).`
      if (s.velha) return `Anúncios: ATENÇÃO, ${nome} sem números novos desde ${fmtDM(s.conta.coletado_ate!)}. Confira a rotina da manhã.`
      return `Anúncios: ${nome} com números até ${fmtDM(s.conta.coletado_ate!)}.`
    })
  }

  function textoTotais(t: Totais, rotulo: string) {
    const res = `${numeroBR(t.resultados)} ${t.resultados === 1 ? singular(rotulo) : rotulo}`
    return `${brl(t.investimento)} investidos · ${res} · ${t.cpr == null ? `sem ${singular(rotulo)}` : `${brl(t.cpr)} por ${singular(rotulo)}`}`
  }

  function textoVariacao(v: number | null, oque: string) {
    if (v == null || Math.abs(v) < 0.5) return null
    return `${oque} ${v < 0 ? 'caiu' : 'subiu'} ${Math.abs(v).toFixed(0)}%`
  }

  /** "- Nome [ativa]: R$ 200,00 · 10 leads · R$ 20,00 por lead (antes R$ 50,00)" */
  function linhaNo(r: ResumoMetricas, c: NoMetrica, prefixo: string) {
    const st = c.status ? ` [${rotuloStatus(c.status)}]` : ''
    let res: string
    if (c.principal) {
      res = `${numeroBR(c.resultados)} ${c.resultados === 1 ? singular(r.rotulo) : r.rotulo}${c.cpr != null ? ` · ${brl(c.cpr)} por ${singular(r.rotulo)}` : ''}`
      if (c.cpr != null && c.cprAnterior != null) res += ` (antes ${brl(c.cprAnterior)})`
    } else {
      res = c.rotuloProprio ? `${numeroBR(c.resultadoProprio)} ${c.rotuloProprio} (não conta como ${singular(r.rotulo)})` : 'sem resultado'
    }
    return `${prefixo}${c.nome}${st}: ${brl(c.investimento)} · ${res}`
  }

  /** Uma campanha aberta: conjuntos e, dentro de cada um, os anúncios. */
  function textoCampanha(r: ResumoMetricas, termo: string): string {
    const t = normalizar(termo)
    const achadas = r.campanhas.filter((c) => c.id === termo.trim() || normalizar(c.nome).includes(t))
    if (!achadas.length) return `Nenhuma campanha com "${termo}" gastou de ${fmtDM(r.de)} a ${fmtDM(r.ate)}. Campanhas: ${r.campanhas.map((c) => c.nome).join('; ') || 'nenhuma'}.`
    if (achadas.length > 1) return `Mais de uma campanha com "${termo}": ${achadas.map((c) => c.nome).join('; ')}. Seja mais específico.`
    const c = achadas[0]
    const L = [`${fmtDM(r.de)} a ${fmtDM(r.ate)} (antes: ${fmtDM(r.deAnt)} a ${fmtDM(r.ateAnt)})`, linhaNo(r, c, 'Campanha: ')]
    for (const cj of c.filhos) {
      L.push('', linhaNo(r, cj, 'Conjunto: '))
      for (const a of cj.filhos) L.push(linhaNo(r, a, '  - '))
    }
    return L.join('\n')
  }

  function textoMetricas(cad: Cadastro, r: ResumoMetricas): string {
    const c0 = r.contas[0]
    const cliente = cad.cli.get(c0.cliente_id)?.nome ?? '?'
    const projeto = cad.proj.get(c0.projeto_id)?.nome ?? '?'
    const L = [`${cliente} (${projeto}) · ${r.contas.map((c) => `${c.plataforma === 'meta' ? 'Meta' : 'Google'}: ${nomeConta(c)}`).join(' · ')}`]
    const semNada = !r.atual.investimento && !r.anterior.investimento && !r.campanhas.length
    if (semNada) {
      const ult = r.contas.map((c) => c.coletado_ate).filter(Boolean).sort().pop()
      L.push(`Sem números de ${fmtDM(r.deAnt)} a ${fmtDM(r.ate)}. ${ult ? `Última coleta com números até ${fmtDM(ult)}.` : 'A rotina da manhã ainda não puxou nada do Meta.'}`)
      return L.join('\n')
    }
    L.push(`${fmtDM(r.de)} a ${fmtDM(r.ate)}: ${textoTotais(r.atual, r.rotulo)}`)
    L.push(`${fmtDM(r.deAnt)} a ${fmtDM(r.ateAnt)}: ${textoTotais(r.anterior, r.rotulo)}`)
    const vars = [textoVariacao(r.variacaoCpr, `Custo por ${singular(r.rotulo)}`), textoVariacao(r.variacaoInvestimento, 'Investimento')].filter(Boolean)
    if (vars.length) L.push(`${vars.join('; ')} vs. o período anterior.`)
    if (r.campanhas.length) {
      L.push('', 'Campanhas no período:')
      for (const c of r.campanhas.slice(0, 8)) L.push(linhaNo(r, c, '- '))
      if (r.campanhas.length > 8) L.push(`- e mais ${r.campanhas.length - 8} campanhas`)
    }
    const outros = r.tipos.filter((t) => !t.principal)
    if (outros.length) L.push('', `Outros resultados: ${outros.map((t) => `${numeroBR(t.valor)} ${t.rotulo}`).join(' · ')}`)
    const ult = r.contas.map((c) => c.coletado_ate).filter(Boolean).sort().pop()
    if (ult) L.push(`Números até ${fmtDM(ult)}.`)
    return L.join('\n')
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
      const zap = await linhaWhatsapp().catch(() => null)
      const anuncios = await linhasMetricas().catch(() => [] as string[])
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
      if (zap) L.push(zap)
      L.push(...anuncios)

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

    /** Mensagens do WhatsApp das conversas liberadas, por projeto ou conversa (só leitura). */
    async lerWhatsapp(f: { projeto?: string; conversa?: string; desde?: string }): Promise<string> {
      if (!f.projeto && !f.conversa) falha('Diga o projeto ou a conversa. O WhatsApp é lido sempre por projeto, para não misturar.')
      const desde = f.desde ? lerPrazo(f.desde) : somarDias(hoje(), -1)
      const lista = await w.mensagens({ projeto: f.projeto, conversa: f.conversa, desde })
      const zap = await linhaWhatsapp().catch(() => null)
      if (!lista.length) return [`Nenhuma mensagem desde ${fmtCurta(desde)} nas conversas liberadas${f.projeto ? ' desse projeto' : ''}.`, zap].filter(Boolean).join('\n')
      const cad = await d.cadastro()
      const L = [`WhatsApp desde ${fmtCurta(desde)} (${plural(lista.length, 'mensagem', 'mensagens')}, só leitura):`]
      let atual = ''
      for (const x of lista) {
        if (x.conversa_id !== atual) {
          atual = x.conversa_id
          const pessoa = cad.nomePessoa(x.pessoa_id)
          L.push('', `## ${x.conversa}${x.grupo ? ' (grupo)' : ''} · ${cad.alvo({ projeto_id: x.projeto_id, cliente_id: x.cliente_id })}${pessoa && !x.grupo ? ` · ${pessoa}` : ''}`)
        }
        const quem = x.de_mim ? 'Arthur' : x.autor || (x.grupo ? 'alguém' : x.conversa)
        L.push(`- ${fmtDataHoraSP(x.enviada_em)} · ${quem}: ${textoMensagem(x).replace(/\s+/g, ' ').slice(0, 1000)} (ref: wa:${x.id})`)
      }
      L.push('', 'Para virar sugestão: mandar_para_caixa com origem "whatsapp", o projeto da conversa e origem_ref igual à ref da mensagem. Nunca responda ninguém.')
      if (zap) L.push(zap)
      return L.join('\n')
    },

    /** Conversas que a ponte vê, liberadas primeiro. */
    async conversasWhatsapp(): Promise<string> {
      const [lista, cad] = await Promise.all([w.conversas(), d.cadastro()])
      if (!lista.length) return 'Nenhuma conversa ainda: a ponte do WhatsApp não mandou a lista (veja Ajustes → WhatsApp).'
      const lib = lista.filter((c) => c.liberada)
      const L = [`Conversas do WhatsApp: ${lib.length} liberada${lib.length === 1 ? '' : 's'} de ${lista.length}.`]
      for (const c of lib) {
        const pessoa = cad.nomePessoa(c.pessoa_id)
        L.push(`- ${c.nome ?? 'sem nome'}${c.grupo ? ' (grupo)' : ''} · ${cad.alvo({ projeto_id: c.projeto_id!, cliente_id: c.cliente_id })}${pessoa ? ` · ${pessoa}` : ''}${c.avisar_sem_resposta ? '' : ' · sem aviso de resposta'} (id: ${c.id})`)
      }
      const outras = lista.filter((c) => !c.liberada).slice(0, 30)
      if (outras.length) L.push('', 'Não liberadas (o conteúdo não entra na Central):', ...outras.map((c) => `- ${c.nome ?? 'sem nome'}${c.grupo ? ' (grupo)' : ''} (id: ${c.id})`))
      return L.join('\n')
    },

    /** Sugestão ou captura do Claude: vai para a caixa e só vira tarefa quando o Arthur aceitar. */
    async mandarParaCaixa(i: { texto?: string; projeto?: string; cliente?: string; pessoa?: string; origem?: string; origem_ref?: string }): Promise<string> {
      const x = await d.capturar({ ...i, origem: i.origem || 'claude' })
      if (x.repetido) return `Já estava na caixa de entrada (id: ${x.id}, ${x.status}). Nada mudou.`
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

    /**
     * Período (padrão: os 7 dias até ontem) vs. o período anterior do mesmo tamanho.
     * Por cliente ou por conta; com `campanha`, abre os conjuntos e anúncios dela.
     */
    async verMetricas(f: { cliente?: string; conta?: string; projeto?: string; de?: string; ate?: string; campanha?: string }): Promise<string> {
      const cad = await d.cadastro()
      const de = f.de && lerPrazo(f.de)
      const ate = f.ate && lerPrazo(f.ate)
      let r: ResumoMetricas | null
      if (f.conta) {
        r = await m.resumo({ conta: f.conta, de, ate })
      } else {
        const p = f.projeto ? cad.projeto(f.projeto) : undefined
        const cli = cad.cliente(f.cliente ?? falha('Informe o cliente ou a conta (--cliente ou --conta).'), p)
        r = await m.resumo({ cliente: cli.id, de, ate })
        if (!r) return `${cli.nome} não tem conta de anúncio na Central. Contas: use listar_contas_anuncio.`
      }
      if (!r) return 'Conta sem números.'
      return f.campanha ? textoCampanha(r, f.campanha) : textoMetricas(cad, r)
    },

    async listarContasAnuncio(): Promise<string> {
      const [cad, contas] = await Promise.all([d.cadastro(), m.contas({ todas: true })])
      if (!contas.length) return 'Nenhuma conta de anúncio cadastrada.'
      return [
        `${plural(contas.length, 'conta de anúncio', 'contas de anúncio')}:`,
        ...contas.map((c) => {
          const tipos = c.resultado_principal.map((t) => `${rotuloTipo(t)} [${t}]`).join(' + ') || 'nenhum'
          return `- ${nomeConta(c)} (${c.plataforma === 'meta' ? 'Meta' : 'Google'} ${c.conta_id}) · ${cad.alvo(c)}${c.ativo ? '' : ' · DESATIVADA'}` +
            ` · resultado principal "${c.rotulo_resultado}": ${tipos}` +
            ` · ${c.coletado_ate ? `números até ${fmtDM(c.coletado_ate)}` : 'ainda sem números'} (id: ${c.id})`
        }),
      ].join('\n')
    },

    async gravarMetricas(a: { conta?: string; de?: string; ate?: string; linhas?: EntradaMetrica[] }): Promise<string> {
      const r = await m.gravar({
        conta: a.conta ?? falha('Conta obrigatória (id, número da conta ou nome).'),
        de: a.de ?? falha('Data inicial obrigatória (de, AAAA-MM-DD).'),
        ate: a.ate ?? falha('Data final obrigatória (ate, AAAA-MM-DD).'),
        linhas: a.linhas ?? [],
      })
      const per = a.de === a.ate ? fmtDM(a.de!) : `${fmtDM(a.de!)} a ${fmtDM(a.ate!)}`
      return [
        `Gravado: ${nomeConta(r.conta)}, ${per}: ${plural(r.linhas, 'linha', 'linhas')}, ${plural(r.campanhas, 'campanha', 'campanhas')}, ${plural(r.anuncios, 'anúncio', 'anúncios')}, ${brl(r.investimento)}, ${numeroBR(r.resultados)} ${r.resultados === 1 ? singular(r.conta.rotulo_resultado) : r.conta.rotulo_resultado}.`,
        'O período foi substituído inteiro: gravar de novo não duplica.',
      ].join('\n')
    },

    async gravarCriativos(a: { conta?: string; itens?: EntradaCriativo[] }): Promise<string> {
      const r = await m.gravarCriativos({ conta: a.conta ?? falha('Conta obrigatória (id, número da conta ou nome).'), itens: a.itens ?? [] })
      return `Criativos gravados: ${nomeConta(r.conta)}, ${plural(r.criativos, 'anúncio', 'anúncios')}. A miniatura é copiada pelo app; o vídeo abre no Facebook ou no Instagram.`
    },
  }
}

export type Central = ReturnType<typeof criarCentral>
