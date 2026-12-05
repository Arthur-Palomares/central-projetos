'use client'

import { useState, useTransition } from 'react'
import { Lock } from 'lucide-react'
import { fmtDM, hojeSP } from '@nucleo/datas.ts'
import type { Relatorio } from '@nucleo/tipos.ts'

type Campo = 'investimento' | 'resultados' | 'tipo_resultado' | 'custo_por_resultado' | 'variacao_pct' | 'feito' | 'proxima' | 'atencao'
type Resultado = { ok: true } | { ok: false; erro: string }

const fmt = (n: number | null, min: number, max: number) =>
  n == null ? '' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max })

/** Valor de cada campo como aparece no formulário (números no formato brasileiro). */
function exibir(r: Relatorio, c: Campo): string {
  switch (c) {
    case 'investimento': return fmt(r.investimento, 2, 2)
    case 'custo_por_resultado': return fmt(r.custo_por_resultado, 2, 2)
    case 'resultados': return fmt(r.resultados, 0, 2)
    case 'variacao_pct': return fmt(r.variacao_pct, 0, 2)
    default: return r[c] ?? ''
  }
}

/**
 * Campos do relatório. Salva cada campo ao sair dele, mandando só o que mudou;
 * custo por resultado e variação são calculados pelo núcleo quando ficam em branco.
 */
export function CamposRelatorio({ rel, onSalvar }: { rel: Relatorio; onSalvar: (c: Partial<Record<Campo, string>>) => Promise<Resultado> }) {
  const [erro, setErro] = useState<string | null>(null)
  const [estado, setEstado] = useState<'' | 'salvando' | 'salvo'>('')
  const [, iniciar] = useTransition()
  const travado = rel.status === 'enviado'

  function salvar(c: Campo, valor: string) {
    if (valor.trim() === exibir(rel, c).trim()) return
    setErro(null)
    setEstado('salvando')
    iniciar(async () => {
      const r = await onSalvar({ [c]: valor })
      if (r.ok) setEstado('salvo')
      else { setErro(r.erro); setEstado('') }
    })
  }

  // A chave inclui o valor do servidor: quando ele muda (ex.: custo recalculado), o campo é recriado com o novo valor.
  const chave = (c: Campo) => `${c}:${exibir(rel, c)}`
  const props = (c: Campo) => ({
    id: `rel-${c}`,
    name: c,
    defaultValue: exibir(rel, c),
    disabled: travado,
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => salvar(c, e.currentTarget.value),
  })

  return (
    <div className="space-y-3">
      {travado && (
        <p className="flex items-center gap-2 text-[13px] text-mut cartao px-3 py-2">
          <Lock className="size-4 shrink-0" aria-hidden />
          Marcado como enviado{rel.enviado_em ? ` em ${fmtDM(hojeSP(new Date(rel.enviado_em)))}` : ''}. Volte para rascunho para editar.
        </p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <label className="rotulo" htmlFor="rel-investimento">Investimento (R$)</label>
          <input key={chave('investimento')} {...props('investimento')} inputMode="decimal" className="campo num" placeholder="1.250,00" />
        </div>
        <div>
          <label className="rotulo" htmlFor="rel-resultados">Resultados</label>
          <input key={chave('resultados')} {...props('resultados')} inputMode="decimal" className="campo num" placeholder="48" />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className="rotulo" htmlFor="rel-tipo_resultado">Tipo de resultado</label>
          <input key={chave('tipo_resultado')} {...props('tipo_resultado')} list="rel-tipos" className="campo" placeholder="leads" />
          <datalist id="rel-tipos">{['leads', 'vendas', 'mensagens', 'cadastros', 'agendamentos'].map((t) => <option key={t} value={t} />)}</datalist>
        </div>
        <div>
          <label className="rotulo" htmlFor="rel-custo_por_resultado">Custo por resultado (R$)</label>
          <input key={chave('custo_por_resultado')} {...props('custo_por_resultado')} inputMode="decimal" className="campo num" placeholder="calculado" />
        </div>
        <div>
          <label className="rotulo" htmlFor="rel-variacao_pct">Variação do custo (%)</label>
          <input key={chave('variacao_pct')} {...props('variacao_pct')} inputMode="decimal" className="campo num" placeholder="vs. semana anterior" />
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <div>
          <label className="rotulo" htmlFor="rel-feito">O que fizemos</label>
          <textarea key={chave('feito')} {...props('feito')} rows={6} className="campo" placeholder="Um item por linha" />
        </div>
        <div>
          <label className="rotulo" htmlFor="rel-proxima">Próxima semana</label>
          <textarea key={chave('proxima')} {...props('proxima')} rows={6} className="campo" placeholder="Um item por linha" />
        </div>
      </div>
      <div>
        <label className="rotulo" htmlFor="rel-atencao">Ponto de atenção <span className="font-normal">(opcional)</span></label>
        <textarea key={chave('atencao')} {...props('atencao')} rows={2} className="campo" placeholder="Algo que o cliente precisa saber ou decidir" />
      </div>
      <div className="min-h-5 text-[12px]">
        {erro ? <p className="text-bad" role="alert">{erro}</p>
          : <p className="text-mut" role="status">{estado === 'salvando' ? 'Salvando…' : estado === 'salvo' ? 'Salvo.' : 'Salva sozinho ao sair de cada campo.'}</p>}
      </div>
    </div>
  )
}
