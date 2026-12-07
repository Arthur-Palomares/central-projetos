import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { fmtDM } from '@nucleo/datas.ts'
import { nomeConta, type SituacaoConta } from '@nucleo/metricas.ts'

/** Aviso da tela Hoje: conta ativa sem número novo há mais de 2 dias. */
export function AvisoAnuncios({ situacoes }: { situacoes: SituacaoConta[] }) {
  const velhas = situacoes.filter((s) => s.velha)
  if (!velhas.length) return null
  return (
    <div role="alert" className="cartao flex items-start gap-2.5 px-3.5 py-2.5 mt-4 text-[13px] border-acc/50 bg-acc-bg">
      <AlertTriangle className="size-4 mt-0.5 shrink-0 text-acc" aria-hidden />
      <p className="min-w-0">
        <b className="text-fg2">Anúncios:</b>{' '}
        {velhas.map((s) => (s.nunca
          ? `${nomeConta(s.conta)} ainda sem números`
          : `${nomeConta(s.conta)} sem números novos desde ${fmtDM(s.conta.coletado_ate!)}`)).join('; ')}
        . A rotina da manhã do Claude puxa do Meta; confira se ela rodou.{' '}
        <Link href="/campanhas" className="text-pri font-semibold whitespace-nowrap">Ver Campanhas</Link>
      </p>
    </div>
  )
}
