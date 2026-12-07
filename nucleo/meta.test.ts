import { describe, expect, it } from 'vitest'
import { linhasDoMeta } from './meta.ts'

const linha = (o: Record<string, unknown>) => ({
  date_start: '2026-12-01', date_stop: '2026-12-01', amount_spent: { value: '7.87', unit: 'BRL' },
  impressions: '221', clicks: '11', id: 'a1', name: 'Anúncio 1', campaign_id: 'c1', campaign_name: 'Camp',
  adset_id: 's1', adset_name: 'Conj', effective_status: 'ACTIVE',
  results: { indicator: 'conversions:offsite_conversion.fb_pixel_lead', values: [{ attribution_windows: ['default'], value: '3' }] },
  ...o,
})

describe('linhasDoMeta', () => {
  it('converte a resposta do conector (texto JSON dentro de ad_entities) em linhas por anúncio', () => {
    const r = linhasDoMeta({ ad_entities: JSON.stringify([linha({})]) })
    expect(r).toEqual([{
      data: '2026-12-01', campanha_id: 'c1', campanha_nome: 'Camp', conjunto_id: 's1', conjunto_nome: 'Conj',
      anuncio_id: 'a1', anuncio_nome: 'Anúncio 1', status: 'ACTIVE', investimento: 7.87, impressoes: 221, cliques: 11,
      resultados: { 'conversions:offsite_conversion.fb_pixel_lead': 3 },
    }])
  })

  it('"Not available" fica sem resultado; dia sem gasto, sem impressão e sem resultado é pulado', () => {
    const r = linhasDoMeta([
      linha({ results: { indicator: 'actions:lead', value: 'Not available' } }),
      linha({ date_start: '2026-12-02', amount_spent: { value: '0' }, impressions: '0', clicks: '0', results: { indicator: 'actions:lead', value: 'Not available' } }),
    ])
    expect(r).toHaveLength(1)
    expect(r[0].resultados).toEqual({})
  })

  it('usa a janela "default" quando vem mais de uma, e recusa linha sem ids', () => {
    const r = linhasDoMeta([linha({ results: { indicator: 'lead', values: [{ attribution_windows: ['7d_click'], value: '9' }, { attribution_windows: ['default'], value: '4' }] } })])
    expect(r[0].resultados).toEqual({ lead: 4 })
    expect(() => linhasDoMeta([linha({ adset_id: undefined })])).toThrow(/campaign_id, adset_id e id/)
  })

  it('junta várias respostas e recusa anúncio repetido no mesmo dia', () => {
    const r = linhasDoMeta([linha({})], [linha({ id: 'a2' })])
    expect(r.map((l) => l.anuncio_id)).toEqual(['a1', 'a2'])
    expect(() => linhasDoMeta([linha({})], [linha({})])).toThrow(/repetido/)
  })
})
