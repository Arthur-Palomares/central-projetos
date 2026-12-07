// Cópia das miniaturas dos criativos (etapa 3.1).
//
// O link da miniatura que o Meta devolve expira em poucos dias. Enquanto ele vale, o app
// baixa a imagem e guarda no bucket privado "criativos" do Supabase. A tela mostra a cópia
// (link assinado) e, se ainda não houver cópia, o link do Meta.

import type { Criativo, Metricas } from './metricas.ts'

export type Armazem = {
  /** Envia (ou substitui) um arquivo no bucket "criativos". */
  enviar(caminho: string, bytes: ArrayBuffer, tipo: string): Promise<void>
}

const TIPOS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const MAX = 5 * 1024 * 1024

/** Caminho da cópia: <conta>/<anúncio>-<criativo>.<ext>. */
export function caminhoMiniatura(c: Pick<Criativo, 'conta_anuncio_id' | 'anuncio_id' | 'criativo_id'>, ext: string): string {
  const limpo = (s: string) => s.replace(/[^\w-]/g, '')
  return `${limpo(c.conta_anuncio_id)}/${limpo(c.anuncio_id)}-${limpo(c.criativo_id ?? 'x')}.${ext}`
}

/** Copia as miniaturas ainda sem cópia. Erro em uma não para as outras. */
export async function copiarMiniaturas(
  m: Pick<Metricas, 'marcarCopia'>,
  armazem: Armazem,
  lista: Criativo[],
  baixar: (url: string) => Promise<Response> = (u) => fetch(u),
): Promise<{ copiadas: number; falhas: string[] }> {
  let copiadas = 0
  const falhas: string[] = []
  for (const c of lista) {
    if (c.miniatura_path || !c.miniatura_url?.startsWith('https://')) continue
    try {
      const res = await baixar(c.miniatura_url)
      if (!res.ok) throw new Error(`o Meta respondeu ${res.status} (link expirado?)`)
      const tipo = (res.headers.get('content-type') ?? '').split(';')[0].trim()
      const ext = TIPOS[tipo]
      if (!ext) throw new Error(`tipo de arquivo inesperado: ${tipo || 'desconhecido'}`)
      const bytes = await res.arrayBuffer()
      if (bytes.byteLength > MAX) throw new Error('imagem maior que 5 MB')
      const caminho = caminhoMiniatura(c, ext)
      await armazem.enviar(caminho, bytes, tipo)
      await m.marcarCopia(c.id, caminho)
      copiadas++
    } catch (e) {
      falhas.push(`${c.anuncio_id}: ${e instanceof Error ? e.message : 'falhou'}`)
    }
  }
  return { copiadas, falhas }
}
