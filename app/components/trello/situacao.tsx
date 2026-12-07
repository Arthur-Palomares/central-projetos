import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import type { SituacaoTrello } from '@nucleo/sinc-trello.ts'
import { cn } from '@/lib/utils'

/** Frase curta da última sincronização: "Sincronizado em 05/12 às 06:07 (2 novas)." */
export function textoSituacao(s: SituacaoTrello): string {
  if (s.nunca) return 'Ainda não sincronizou.'
  if (s.erro) return `A sincronização de ${s.quando} falhou: ${s.erro}`
  const partes = [
    s.criadas && `${s.criadas} nova${s.criadas === 1 ? '' : 's'}`,
    s.atualizadas && `${s.atualizadas} atualizada${s.atualizadas === 1 ? '' : 's'}`,
    s.fechadas && `${s.fechadas} fechada${s.fechadas === 1 ? '' : 's'}`,
  ].filter(Boolean)
  return `Sincronizado em ${s.quando} (${partes.length ? partes.join(', ') : 'nada novo'}).${s.velha ? ' Faz mais de 36 h.' : ''}`
}

/** Aviso da tela Hoje: só aparece quando a sincronização falhou ou parou. */
export function AvisoTrello({ s }: { s: SituacaoTrello | null }) {
  if (!s || s.nunca || s.tom === 'ok') return null
  return (
    <div role="alert" className={cn('cartao flex items-start gap-2.5 px-3.5 py-2.5 mt-4 text-[13px]', s.tom === 'erro' ? 'border-bad/50 bg-bad-bg' : 'border-acc/50 bg-acc-bg')}>
      <AlertTriangle className={cn('size-4 mt-0.5 shrink-0', s.tom === 'erro' ? 'text-bad' : 'text-acc')} aria-hidden />
      <p className="min-w-0">
        <b className="text-fg2">Trello:</b> {textoSituacao(s)}{' '}
        <Link href="/ajustes" className="text-pri font-semibold whitespace-nowrap">Ver em Ajustes</Link>
      </p>
    </div>
  )
}
