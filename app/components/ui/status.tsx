import { ROTULO_STATUS, type Status } from '@nucleo/tipos.ts'
import { cn } from '@/lib/utils'

export const COR_STATUS: Record<Status, string> = {
  a_fazer: 'bg-hover text-mut',
  em_andamento: 'bg-acc-bg text-acc',
  aguardando: 'bg-pri-bg text-pri',
  concluida: 'bg-ok-bg text-ok',
}

export function StatusTag({ status, className }: { status: Status; className?: string }) {
  return <span className={cn('tag', COR_STATUS[status], className)}>{ROTULO_STATUS[status]}</span>
}
