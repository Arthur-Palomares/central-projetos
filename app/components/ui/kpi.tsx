import Link from 'next/link'
import { cn } from '@/lib/utils'

type Tom = 'bad' | 'acc' | 'ok'
const COR_DETALHE: Record<Tom, string> = { bad: 'text-bad', acc: 'text-acc', ok: 'text-ok' }

export function Kpi({ rotulo, valor, tom, detalhe, detalheTom, href, className }: {
  rotulo: string; valor: number | string; tom?: Tom; detalhe?: string; detalheTom?: Tom; href?: string; className?: string
}) {
  const cor = tom === 'bad' ? 'text-bad' : tom === 'acc' ? 'text-acc' : tom === 'ok' ? 'text-ok' : 'text-fg2'
  const corpo = (
    <>
      <div className="text-[10.5px] uppercase tracking-wide text-mut font-semibold">{rotulo}</div>
      <div className={cn('num text-2xl font-semibold leading-tight', cor)}>{valor}</div>
      {detalhe && <div className={cn('text-[11.5px] truncate', detalheTom ? COR_DETALHE[detalheTom] : 'text-mut')}>{detalhe}</div>}
    </>
  )
  const cls = cn('cartao px-3 py-2.5 min-w-0 block', className)
  return href ? <Link href={href} className={cn(cls, 'hover:bg-hover')}>{corpo}</Link> : <div className={cls}>{corpo}</div>
}
