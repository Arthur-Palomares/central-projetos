import { rotuloPrazo } from '@nucleo/datas.ts'
import { cn } from '@/lib/utils'

/** Prazo com cor: atrasada em vermelho, hoje em âmbar. */
export function Prazo({ prazo, hoje, concluida, className }: { prazo: string | null; hoje: string; concluida?: boolean; className?: string }) {
  const r = rotuloPrazo(prazo, hoje)
  const tom = concluida ? 'text-mut' : r.tom === 'atrasada' ? 'text-bad font-semibold' : r.tom === 'hoje' ? 'text-acc font-semibold' : 'text-mut'
  return <span className={cn('num text-[12px] whitespace-nowrap', tom, className)}>{r.texto}</span>
}
