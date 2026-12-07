import { describe, expect, it } from 'vitest'
import { caminhoMiniatura, copiarMiniaturas } from './miniaturas.ts'
import type { Criativo } from './metricas.ts'

const C = (x: Partial<Criativo>): Criativo => ({
  id: 'i', conta_anuncio_id: 'ca-1', anuncio_id: '140', criativo_id: 'k1', tipo: 'VIDEO', titulo: null, texto: null,
  miniatura_url: 'https://cdn/1.jpg', miniatura_path: null, link_facebook: null, link_instagram: null, ...x,
})

describe('copiarMiniaturas', () => {
  it('baixa, envia e marca; pula as que já têm cópia ou sem link https', async () => {
    const enviados: string[] = []
    const marcados: [string, string][] = []
    const r = await copiarMiniaturas(
      { marcarCopia: async (id, p) => { marcados.push([id, p]) } },
      { enviar: async (p, b, t) => { enviados.push(`${p} ${t} ${b.byteLength}`) } },
      [C({ id: 'a' }), C({ id: 'b', miniatura_path: 'ja/tem.jpg' }), C({ id: 'c', miniatura_url: '/demo/x.svg' })],
      async () => new Response(new Uint8Array(10), { headers: { 'content-type': 'image/jpeg' } }),
    )
    expect(r).toEqual({ copiadas: 1, falhas: [] })
    expect(enviados).toEqual(['ca-1/140-k1.jpg image/jpeg 10'])
    expect(marcados).toEqual([['a', 'ca-1/140-k1.jpg']])
  })
  it('link expirado ou arquivo estranho vira falha, sem parar as outras', async () => {
    let n = 0
    const r = await copiarMiniaturas(
      { marcarCopia: async () => {} },
      { enviar: async () => {} },
      [C({ id: 'a', anuncio_id: '1' }), C({ id: 'b', anuncio_id: '2' }), C({ id: 'c', anuncio_id: '3' })],
      async () => {
        n++
        if (n === 1) return new Response('x', { status: 403 })
        if (n === 2) return new Response('<html>', { headers: { 'content-type': 'text/html' } })
        return new Response(new Uint8Array(3), { headers: { 'content-type': 'image/png' } })
      },
    )
    expect(r.copiadas).toBe(1)
    expect(r.falhas).toEqual(['1: o Meta respondeu 403 (link expirado?)', '2: tipo de arquivo inesperado: text/html'])
  })
  it('caminho só com caracteres seguros', () => {
    expect(caminhoMiniatura({ conta_anuncio_id: 'ca/../1', anuncio_id: '14 0', criativo_id: null }, 'png')).toBe('ca1/140-x.png')
  })
})
