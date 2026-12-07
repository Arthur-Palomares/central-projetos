import path from 'node:path'
import type { NextConfig } from 'next'

// O app importa as regras de ../nucleo (compartilhadas com o script e o Conector),
// por isso a raiz do Turbopack é a do repositório.
const raiz = path.join(__dirname, '..')

const nextConfig: NextConfig = {
  // Tudo aqui depende do login e do dia em São Paulo: renderização dinâmica comum,
  // sem Cache Components.
  turbopack: {
    root: raiz,
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  outputFileTracingRoot: raiz,
  poweredByHeader: false,
}

export default nextConfig
