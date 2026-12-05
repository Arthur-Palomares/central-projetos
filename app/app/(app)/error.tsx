'use client'

export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="px-4 md:px-8 py-10 max-w-lg">
      <h1 className="text-xl font-bold text-fg2">Não deu para carregar</h1>
      <p className="text-mut mt-1 text-sm">{error.message || 'Erro inesperado.'}</p>
      <button className="btn mt-4" onClick={reset}>Tentar de novo</button>
    </div>
  )
}
