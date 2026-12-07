import { describe, expect, it } from 'vitest'
import { itensDe, linkClaude, perguntaTarefa, respostaPronta, textoRelatorio } from './textos.ts'

describe('respostaPronta (retornos)', () => {
  it('quando eu prometi: texto de retorno', () => {
    const t = respostaPronta({ tipo: 'prometido', assunto: 'orçamento do site' }, 'Rice Davidson')
    expect(t).toBe('Oi Rice, tudo bem? Passando pra te dar o retorno sobre "orçamento do site".\n\n[status / resposta aqui]\n\nQualquer dúvida me chama.')
  })
  it('quando estão me esperando: texto de desculpa pela demora', () => {
    const t = respostaPronta({ tipo: 'sem_resposta', assunto: 'acesso ao Meta' }, 'Marcos Brito')
    expect(t.startsWith('Oi Marcos! Desculpa a demora. Sobre "acesso ao Meta":')).toBe(true)
  })
  it('sem pessoa usa "tudo bem"', () => {
    expect(respostaPronta({ tipo: 'prometido', assunto: 'x' }, null)).toContain('Oi tudo bem')
  })
})

describe('textoRelatorio (Copiar texto)', () => {
  const rel = {
    semana: '2026-11-30',
    investimento: 1250,
    resultados: 48,
    tipo_resultado: 'leads',
    custo_por_resultado: 26.04,
    variacao_pct: -12,
    feito: 'Pausei 2 anúncios ruins\n- Subi criativo novo\n\n• Ajustei público',
    proxima: '* Testar oferta de dezembro',
    atencao: null,
  }
  it('junta "o que fizemos" e "próxima semana" item a item, no formato do WhatsApp', () => {
    expect(textoRelatorio(rel, 'Cliente A')).toBe([
      '*Relatório semanal — Cliente A*',
      'Semana 30/11 a 06/12',
      '',
      '*Números da semana*',
      'Investimento: R$ 1.250,00',
      'Resultados: 48 leads',
      'Custo por resultado: R$ 26,04 (-12% vs. semana anterior)',
      '',
      '*O que fizemos*',
      '• Pausei 2 anúncios ruins',
      '• Subi criativo novo',
      '• Ajustei público',
      '',
      '*Próxima semana*',
      '• Testar oferta de dezembro',
    ].join('\n'))
  })
  it('campos vazios viram — e ponto de atenção entra no fim', () => {
    const t = textoRelatorio({ ...rel, investimento: null, resultados: null, custo_por_resultado: null, variacao_pct: null, feito: '', atencao: 'Saldo acaba dia 10' }, 'Legion Elite')
    expect(t).toContain('Investimento: —\nResultados: —\nCusto por resultado: —')
    expect(t).toContain('*O que fizemos*\n—')
    expect(t.endsWith('*Ponto de atenção*\nSaldo acaba dia 10')).toBe(true)
  })
  it('itensDe tira marcadores e linhas vazias', () => {
    expect(itensDe(' - a\n\n• b \n*c')).toEqual(['a', 'b', 'c'])
  })
})

describe('Perguntar ao Claude', () => {
  it('abre claude.ai/new com a pergunta codificada', () => {
    expect(linkClaude('o que tenho hoje? & depois')).toBe('https://claude.ai/new?q=o%20que%20tenho%20hoje%3F%20%26%20depois')
  })
  it('a pergunta da tarefa leva projeto, cliente, quem pediu e id', () => {
    const q = perguntaTarefa(
      { id: 't1', titulo: 'Revisar orçamento', prazo: '2026-12-11', descricao: null, mensagem_origem: 'Marcos: manda o orçamento' },
      { projeto: 'Injection', cliente: 'Cliente A', pediu: 'Marcos Brito' },
    )
    expect(q).toContain('projeto Injection / cliente Cliente A (id t1)')
    expect(q).toContain('Pediu: Marcos Brito')
    expect(q).toContain('Prazo: 11/12')
    expect(q).toContain('Mensagem original: Marcos: manda o orçamento')
  })
})
