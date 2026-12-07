import 'server-only'
import { createClient } from '@supabase/supabase-js'
import type { Criativo } from '@nucleo/metricas.ts'
import type { Armazem } from '@nucleo/miniaturas.ts'
import { supabaseServidor } from './supabase/server'
import { supabaseUrl } from './supabase/env'
import type { CriativoTela } from './criativos-tipos'

const BUCKET = 'criativos'

/** Armazém com a sessão do Arthur (RLS do bucket: só o dono). */
export async function armazemSessao(): Promise<Armazem> {
  const sb = await supabaseServidor()
  return {
    async enviar(caminho, bytes, tipo) {
      const { error } = await sb.storage.from(BUCKET).upload(caminho, bytes, { contentType: tipo, upsert: true })
      if (error) throw new Error(error.message)
    },
  }
}

/** Armazém do agendamento diário (chave secreta do servidor). */
export function armazemServico(): Armazem | null {
  const chave = process.env.SUPABASE_SECRET_KEY
  if (!chave) return null
  const sb = createClient(supabaseUrl(), chave, { auth: { persistSession: false } })
  return {
    async enviar(caminho, bytes, tipo) {
      const { error } = await sb.storage.from(BUCKET).upload(caminho, bytes, { contentType: tipo, upsert: true })
      if (error) throw new Error(error.message)
    },
  }
}

export type { CriativoTela } from './criativos-tipos'

/** anúncio → o que a tela mostra. A cópia guardada vem por link assinado (1 h). */
export async function criativosTela(lista: Criativo[], demo: boolean): Promise<Record<string, CriativoTela>> {
  const assinados = new Map<string, string>()
  const caminhos = lista.map((c) => c.miniatura_path).filter((p): p is string => !!p)
  if (!demo && caminhos.length) {
    const { data } = await (await supabaseServidor()).storage.from(BUCKET).createSignedUrls(caminhos, 3600)
    for (const x of data ?? []) if (x.path && x.signedUrl) assinados.set(x.path, x.signedUrl)
  }
  const r: Record<string, CriativoTela> = {}
  for (const c of lista) {
    r[c.anuncio_id] = {
      src: (c.miniatura_path && assinados.get(c.miniatura_path)) || c.miniatura_url,
      tipo: c.tipo, titulo: c.titulo, texto: c.texto, facebook: c.link_facebook, instagram: c.link_instagram,
    }
  }
  return r
}
