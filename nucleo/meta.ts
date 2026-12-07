// Converte a resposta do conector do Meta Ads (ads_get_ad_entities, level ad,
// time_increment "1") nas linhas de gravar_metricas. Só leitura: nada aqui fala com o Meta.

import type { EntradaMetrica } from './metricas.ts'

type Resultado = { indicator?: string; value?: string; values?: { attribution_windows?: string[]; value?: string }[] }
type LinhaMeta = {
  date_start?: string
  id?: string; name?: string
  campaign_id?: string; campaign_name?: string
  adset_id?: string; adset_name?: string
  effective_status?: string
  amount_spent?: { value?: string } | string
  impressions?: string; clicks?: string
  results?: Resultado
}
/** A resposta como vem do conector ({ ad_entities: "<json>" }) ou já a lista. */
export type RespostaMeta = { ad_entities: string | LinhaMeta[] } | LinhaMeta[]

const num = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function valorResultado(r?: Resultado): number | null {
  if (!r?.indicator || r.indicator === 'mixed') return null
  const bruto = r.values?.length
    ? (r.values.find((v) => v.attribution_windows?.includes('default')) ?? r.values[0]).value
    : r.value
  const n = Number(bruto)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function linhasDoMeta(...respostas: RespostaMeta[]): EntradaMetrica[] {
  const saida: EntradaMetrica[] = []
  const vistos = new Set<string>()
  for (const resp of respostas) {
    const lista: LinhaMeta[] = Array.isArray(resp)
      ? resp
      : typeof resp.ad_entities === 'string' ? JSON.parse(resp.ad_entities) : resp.ad_entities
    for (const l of lista) {
      if (!l.campaign_id || !l.adset_id || !l.id) {
        throw new Error('Linha do Meta sem campaign_id, adset_id e id: peça esses campos no nível de anúncio.')
      }
      const investimento = num(typeof l.amount_spent === 'object' ? l.amount_spent?.value : l.amount_spent)
      const impressoes = num(l.impressions)
      const res = valorResultado(l.results)
      if (!investimento && !impressoes && res == null) continue
      const chave = `${l.date_start}|${l.id}`
      if (vistos.has(chave)) throw new Error(`Anúncio ${l.id} repetido no dia ${l.date_start}.`)
      vistos.add(chave)
      saida.push({
        data: l.date_start, campanha_id: l.campaign_id, campanha_nome: l.campaign_name ?? null,
        conjunto_id: l.adset_id, conjunto_nome: l.adset_name ?? null,
        anuncio_id: l.id, anuncio_nome: l.name ?? null, status: l.effective_status ?? null,
        investimento, impressoes, cliques: num(l.clicks),
        resultados: res == null ? {} : { [l.results!.indicator!]: res },
      })
    }
  }
  return saida
}
