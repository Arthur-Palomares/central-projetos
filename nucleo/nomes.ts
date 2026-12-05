// Achar projeto, cliente ou pessoa pelo que o Arthur (ou o Claude) escreveu.

export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function distancia(a: string, b: string): number {
  const m = a.length
  const n = b.length
  let ant = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    ant = cur
  }
  return ant[n]
}

type ComNome = { slug?: string | null; nome: string }

function chaves(i: ComNome): string[] {
  return [i.slug, i.nome].filter((x): x is string => !!x).map(normalizar)
}

function rotuloItem(i: ComNome): string {
  return i.slug ? `${i.nome} (${i.slug})` : i.nome
}

/**
 * Acha um item por slug ou nome, ignorando acento e caixa.
 * Ordem: igual → começo único → contém único. Senão devolve erro com opções e sugestão.
 */
export function acharPorNome<T extends ComNome>(
  itens: T[],
  termo: string,
  tipo: string,
): { ok: T } | { erro: string } {
  const q = normalizar(termo)
  const Tipo = tipo[0].toUpperCase() + tipo.slice(1)
  const opcoes = itens.map(rotuloItem).join(', ') || '(nenhum cadastrado)'
  if (!q) return { erro: `${Tipo} vazio. Opções: ${opcoes}.` }

  const iguais = itens.filter((i) => chaves(i).includes(q))
  if (iguais.length === 1) return { ok: iguais[0] }

  for (const teste of [
    (k: string) => k.startsWith(q),
    (k: string) => k.includes(q),
  ]) {
    const achados = itens.filter((i) => chaves(i).some(teste))
    if (achados.length === 1) return { ok: achados[0] }
    if (achados.length > 1) {
      return { erro: `${Tipo} "${termo}" bate com mais de um: ${achados.map(rotuloItem).join(', ')}. Seja mais específico.` }
    }
  }

  let melhor: T | undefined
  let menor = Infinity
  for (const i of itens) {
    for (const k of chaves(i)) {
      const d = distancia(q, k)
      if (d < menor) { menor = d; melhor = i }
    }
  }
  const sugestao = melhor && menor <= Math.max(3, Math.ceil(q.length / 2)) ? ` Você quis dizer ${melhor.nome}?` : ''
  return { erro: `${Tipo} "${termo}" não encontrado.${sugestao} Opções: ${opcoes}.` }
}
