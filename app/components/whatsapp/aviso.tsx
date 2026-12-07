import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { fmtDataHoraSP } from '@nucleo/datas.ts'
import type { SituacaoPonte } from '@nucleo/whatsapp.ts'

/** Texto da situação da ponte, para o Hoje e para Ajustes. null = ainda não instalada. */
export function textoPonte(s: SituacaoPonte | null): { texto: string; tom: 'ok' | 'aviso' } | null {
  if (!s || s.nunca) return null
  if (s.caida) {
    return {
      tom: 'aviso',
      texto: `a ponte está sem sinal desde ${fmtDataHoraSP(s.ultimoPulso!)}. A máquina no Google Cloud pode estar desligada: abra o console do Google Cloud e confira se a VM está ligada.`,
    }
  }
  if (s.desconectada) return { tom: 'aviso', texto: 'a ponte está no ar, mas o WhatsApp desconectou. Leia o QR de novo (passo a passo em Ajustes → WhatsApp).' }
  return { tom: 'ok', texto: `ponte conectada, último sinal em ${fmtDataHoraSP(s.ultimoPulso!)}.` }
}

/** Aviso da tela Hoje: ponte do WhatsApp caída ou desconectada. */
export function AvisoWhatsapp({ s }: { s: SituacaoPonte | null }) {
  const t = textoPonte(s)
  if (!t || t.tom === 'ok') return null
  return (
    <div role="alert" className="cartao flex items-start gap-2.5 px-3.5 py-2.5 mt-4 text-[13px] border-acc/50 bg-acc-bg">
      <AlertTriangle className="size-4 mt-0.5 shrink-0 text-acc" aria-hidden />
      <p className="min-w-0">
        <b className="text-fg2">WhatsApp:</b> {t.texto}{' '}
        <Link href="/ajustes#whatsapp" className="text-pri font-semibold whitespace-nowrap">Ver Ajustes</Link>
      </p>
    </div>
  )
}
