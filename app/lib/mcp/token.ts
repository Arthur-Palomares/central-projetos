import { segredoConfere } from '@/lib/segredo'

/** O token da URL do Conector bate com CENTRAL_MCP_TOKEN (32+ caracteres)? */
export function tokenValido(pedido: string | undefined): boolean {
  return segredoConfere(pedido, process.env.CENTRAL_MCP_TOKEN)
}
