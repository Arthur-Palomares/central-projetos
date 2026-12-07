/** Monta "/caminho?a=1&b=2" mudando só alguns parâmetros (null tira o parâmetro). */
export function comParams(caminho: string, atuais: Record<string, string | undefined>, mudar: Record<string, string | null>) {
  const u = new URLSearchParams()
  for (const [k, v] of Object.entries(atuais)) if (v != null && v !== '') u.set(k, v)
  for (const [k, v] of Object.entries(mudar)) {
    if (v == null) u.delete(k)
    else u.set(k, v)
  }
  const s = u.toString()
  return s ? `${caminho}?${s}` : caminho
}
