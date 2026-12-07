import { createHash, timingSafeEqual } from 'node:crypto'

const resumo = (s: string) => createHash('sha256').update(s, 'utf8').digest()

/**
 * O segredo recebido bate com o configurado? Compara o sha256 dos dois em tempo constante.
 * Sem segredo configurado, ou com menos de `minimo` caracteres, nada passa.
 */
export function segredoConfere(recebido: string | null | undefined, configurado: string | undefined, minimo = 32): boolean {
  const certo = configurado?.trim()
  if (!certo || certo.length < minimo || !recebido) return false
  return timingSafeEqual(resumo(recebido), resumo(certo))
}
