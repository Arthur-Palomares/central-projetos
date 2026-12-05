import type { Cadastro } from '@nucleo/dados.ts'
import type { Tarefa } from '@nucleo/tipos.ts'
import { LinhaTarefa } from './linha-tarefa'

/** Seção de lista de tarefas com título e contador. */
export function SecaoTarefas({ titulo, tarefas, cadastro, hoje, hrefTarefa, selecionada, vazio, comProjeto = true }: {
  titulo: string
  tarefas: Tarefa[]
  cadastro: Cadastro
  hoje: string
  hrefTarefa: (id: string) => string
  selecionada?: string
  vazio?: string
  comProjeto?: boolean
}) {
  if (!tarefas.length && !vazio) return null
  return (
    <section>
      <h2 className="titulo-secao">{titulo}<span className="contador">{tarefas.length}</span></h2>
      {tarefas.length ? (
        <div>
          {tarefas.map((t) => {
            const p = cadastro.proj.get(t.projeto_id)
            return (
              <LinhaTarefa key={t.id} tarefa={t} hoje={hoje} href={hrefTarefa(t.id)} selecionada={selecionada === t.id}
                info={{
                  projeto: comProjeto && p ? { nome: p.nome, sigla: p.sigla, cor: p.cor } : undefined,
                  cliente: t.cliente_id ? cadastro.cli.get(t.cliente_id)?.nome : null,
                  pediu: cadastro.nomePessoa(t.pediu_id),
                }} />
            )
          })}
        </div>
      ) : (
        <p className="vazio">{vazio}</p>
      )}
    </section>
  )
}
