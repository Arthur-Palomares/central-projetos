// Textos prontos que o Arthur copia ou manda para o Claude.
// Os mesmos no app e no Conector, para não divergirem.

import { fmtDM, somarDias } from './datas.ts'
import { brl, numeroBR } from './regras.ts'
import type { Relatorio, Retorno, Tarefa } from './tipos.ts'

/** "Fiz X\n- Fiz Y\n• Z" → ["Fiz X", "Fiz Y", "Z"] (uma linha por item, sem marcadores). */
export function itensDe(txt: string | null | undefined): string[] {
  return String(txt ?? '')
    .split('\n')
    .map((s) => s.replace(/^[\s•\-*]+/, '').trim())
    .filter(Boolean)
}

/** Rascunho de resposta para um retorno pendente, como no protótipo. */
export function respostaPronta(r: Pick<Retorno, 'tipo' | 'assunto'>, nomePessoa: string | null | undefined): string {
  const nome = (nomePessoa ?? '').trim().split(/\s+/)[0] || 'tudo bem'
  return r.tipo === 'prometido'
    ? `Oi ${nome}, tudo bem? Passando pra te dar o retorno sobre "${r.assunto}".\n\n[status / resposta aqui]\n\nQualquer dúvida me chama.`
    : `Oi ${nome}! Desculpa a demora. Sobre "${r.assunto}":\n\n[resposta aqui]\n\nSe precisar de mais alguma coisa, me avisa.`
}

type NumerosRel = Pick<Relatorio, 'investimento' | 'resultados' | 'tipo_resultado' | 'custo_por_resultado' | 'variacao_pct'>

/** Números do relatório já formatados (— quando vazio). */
export function numerosRelatorio(r: NumerosRel) {
  const res = r.resultados == null ? '—' : `${numeroBR(Number(r.resultados))}${r.tipo_resultado ? ` ${r.tipo_resultado}` : ''}`
  const v = r.variacao_pct
  return {
    investimento: r.investimento == null ? '—' : brl(Number(r.investimento)),
    resultados: res,
    custo: r.custo_por_resultado == null ? '—' : brl(Number(r.custo_por_resultado)),
    variacao: v == null ? null : `${v > 0 ? '+' : ''}${numeroBR(Number(v), 0)}% vs. semana anterior`,
  }
}

/** Texto do relatório semanal no formato do WhatsApp (negrito com *), item a item. */
export function textoRelatorio(r: NumerosRel & Pick<Relatorio, 'semana' | 'feito' | 'proxima' | 'atencao'>, alvo: string): string {
  const n = numerosRelatorio(r)
  const feito = itensDe(r.feito)
  const prox = itensDe(r.proxima)
  const L = [
    `*Relatório semanal — ${alvo}*`,
    `Semana ${fmtDM(r.semana)} a ${fmtDM(somarDias(r.semana, 6))}`,
    '',
    '*Números da semana*',
    `Investimento: ${n.investimento}`,
    `Resultados: ${n.resultados}`,
    `Custo por resultado: ${n.custo}${n.variacao ? ` (${n.variacao})` : ''}`,
    '',
    '*O que fizemos*',
    ...(feito.length ? feito.map((x) => `• ${x}`) : ['—']),
    '',
    '*Próxima semana*',
    ...(prox.length ? prox.map((x) => `• ${x}`) : ['—']),
  ]
  if (r.atencao?.trim()) L.push('', '*Ponto de atenção*', r.atencao.trim())
  return L.join('\n')
}

/** Link que abre uma conversa nova no Claude com a pergunta já escrita. */
export function linkClaude(pergunta: string): string {
  return `https://claude.ai/new?q=${encodeURIComponent(pergunta)}`
}

/** Pergunta com contexto de uma tarefa, para o botão "Perguntar ao Claude". */
export function perguntaTarefa(
  t: Pick<Tarefa, 'id' | 'titulo' | 'prazo' | 'descricao' | 'mensagem_origem'>,
  ctx: { projeto: string; cliente?: string | null; pediu?: string | null },
): string {
  const L = [
    `Contexto: tarefa da Central, projeto ${ctx.projeto}${ctx.cliente ? ` / cliente ${ctx.cliente}` : ''} (id ${t.id}).`,
    `Tarefa: ${t.titulo}`,
    `Pediu: ${ctx.pediu || '—'}`,
    `Prazo: ${t.prazo ? fmtDM(t.prazo) : 'sem prazo'}`,
  ]
  if (t.mensagem_origem) L.push(`Mensagem original: ${t.mensagem_origem}`)
  if (t.descricao) L.push(`Notas: ${t.descricao}`)
  L.push('', 'Me ajude a resolver isso: proponha os próximos passos objetivos e, se fizer sentido, um rascunho de resposta.')
  return L.join('\n')
}

/** Pergunta com contexto de um projeto. */
export function perguntaProjeto(projeto: string, resumo: string): string {
  return `Contexto: projeto ${projeto} na minha Central.\n${resumo}\n\nO que devo priorizar hoje neste projeto? Seja direto.`
}
