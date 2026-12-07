export default function Carregando() {
  return (
    <div className="px-4 md:px-8 py-5 max-w-6xl animate-pulse" aria-busy="true" aria-label="Carregando">
      <div className="h-7 w-40 rounded bg-hover" />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mt-6">
        {Array.from({ length: 5 }, (_, i) => <div key={i} className="h-[72px] rounded-lg bg-card border border-line" />)}
      </div>
      <div className="mt-8 space-y-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-11 rounded bg-card" />)}</div>
    </div>
  )
}
