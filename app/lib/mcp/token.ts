import { createHash, timingSafeEqual } from 'node:crypto'

const MINIMO = 32
const resumo = (s: string) => createHash('sha256').update(s, 'utf8').digest()

/**
 * O token pedido bate com CENTRAL_MCP_TOKEN? Compara o sha256 dos dois em tempo constante.
 * Sem token configurado, ou com menos de 32 caracteres, nada passa.
 */
export function tokenValido(pedido: string | undefined): boolean {
  const certo = process.env.CENTRAL_MCP_TOKEN?.trim()
  if (!certo || certo.length < MINIMO || !pedido) return false
  return timingSafeEqual(resumo(pedido), resumo(certo))
}
