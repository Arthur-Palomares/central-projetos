import { cn } from '@/lib/utils'

/** Quadradinho com a sigla e a cor do projeto. */
export function Sigla({ sigla, cor, className }: { sigla: string; cor: string; className?: string }) {
  return (
    <span aria-hidden className={cn('inline-grid place-items-center size-5 rounded text-[9.5px] font-bold text-white shrink-0', className)}
      style={{ background: cor }}>
      {sigla}
    </span>
  )
}
