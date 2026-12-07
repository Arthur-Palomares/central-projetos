import 'server-only'
import { criarTrello, type Trello } from '@nucleo/trello.ts'
import { trelloDemo } from './demo'
import { modoDemo } from './supabase/env'

// O Trello só é lido pelo servidor do app, com TRELLO_API_KEY e TRELLO_TOKEN da Vercel.

export function trelloConfigurado(): boolean {
  return modoDemo() || Boolean(process.env.TRELLO_API_KEY?.trim() && process.env.TRELLO_TOKEN?.trim())
}

/** O cliente do Trello do app, ou null se as variáveis não estão configuradas. */
export function trelloDoApp(): Trello | null {
  if (modoDemo()) return trelloDemo()
  if (!trelloConfigurado()) return null
  return criarTrello({ chave: process.env.TRELLO_API_KEY, token: process.env.TRELLO_TOKEN })
}
