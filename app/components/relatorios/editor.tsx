'use client'

import type { Relatorio } from '@nucleo/tipos.ts'
import { salvarRelatorio } from '@/app/(app)/acoes'
import { CamposRelatorio } from './campos'

/** Campos do relatório ligados à server action. */
export function EditorRelatorio({ rel }: { rel: Relatorio }) {
  return <CamposRelatorio rel={rel} onSalvar={async (c) => { const r = await salvarRelatorio(rel.id, c); return r.ok ? { ok: true } : r }} />
}
