import Link from 'next/link'

export default function NaoEncontrado() {
  return (
    <div className="px-4 md:px-8 py-10">
      <h1 className="text-xl font-bold text-fg2">Não encontrado</h1>
      <p className="text-mut mt-1">Esta página não existe. <Link className="text-pri font-semibold" href="/">Voltar para Hoje</Link></p>
    </div>
  )
}
