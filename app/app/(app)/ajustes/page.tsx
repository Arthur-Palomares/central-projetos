import type { Metadata } from 'next'
import { LogOut } from 'lucide-react'
import { fmtDataHoraSP, fmtDM } from '@nucleo/datas.ts'
import { nomeConta, rotuloTipo } from '@nucleo/metricas.ts'
import { criarSincTrello, situacaoTrello } from '@nucleo/sinc-trello.ts'
import { ContasAnuncio, type ContaAjuste } from '@/components/campanhas/contas'
import { sair } from '@/app/login/acoes'
import { QuadrosTrello } from '@/components/trello/quadros'
import { SincronizarAgora } from '@/components/trello/sincronizar'
import { textoSituacao } from '@/components/trello/situacao'
import { leve } from '@/lib/cadastro'
import { dados, exigirSessao, metricas } from '@/lib/sessao'
import { trelloConfigurado } from '@/lib/trello'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Ajustes' }

export default async function Ajustes() {
  const s = await exigirSessao()
  const sinc = criarSincTrello(s.rest)
  const [cad, quadros, ultima] = await Promise.all([(await dados()).cadastro(), sinc.quadros(), sinc.ultima()])
  const configurado = trelloConfigurado()
  const sit = situacaoTrello(ultima, quadros.some((q) => q.ativo))
  const m = await metricas()
  const contas: ContaAjuste[] = await Promise.all((await m.contas({ todas: true })).map(async (c) => {
    const vistos = await m.tiposVistos(c.id)
    const tipos = [...vistos, ...c.resultado_principal.filter((t) => !vistos.some((v) => v.tipo === t)).map((t) => ({ tipo: t, rotulo: rotuloTipo(t) }))]
    return {
      id: c.id,
      nome: nomeConta(c),
      plataforma: c.plataforma === 'meta' ? 'Meta' : 'Google',
      onde: [cad.proj.get(c.projeto_id)?.nome ?? '?', cad.cli.get(c.cliente_id)?.nome ?? '?'].filter((x, i, a) => a.indexOf(x) === i).join(' · '),
      ativo: c.ativo,
      principal: c.resultado_principal,
      rotulo: c.rotulo_resultado,
      coletado: c.coletado_ate
        ? `números até ${fmtDM(c.coletado_ate)}${c.coletado_em ? `, puxados em ${fmtDataHoraSP(c.coletado_em)}` : ''}`
        : 'ainda sem números',
      tipos,
    }
  }))
  const usuario = ultima?.detalhe?.usuario
  const avisos = ultima?.detalhe?.avisos ?? []

  return (
    <div className="px-4 md:px-8 py-5 max-w-3xl">
      <h1 className="text-2xl font-bold text-fg2">Ajustes</h1>

      <h2 className="titulo-secao">Trello</h2>
      <p className="text-mut text-sm">
        Os cards dos quadros escolhidos aqui entram sozinhos na Caixa de entrada como sugestões, 1 vez por dia (por volta das 6h) ou quando você
        tocar em &ldquo;Sincronizar agora&rdquo;. A Central só lê o Trello: nada muda lá.
      </p>

      {!configurado && (
        <div role="status" className="cartao border-acc/50 bg-acc-bg px-3.5 py-2.5 mt-3 text-[13px]">
          O Trello ainda não está ligado. Falta cadastrar <code className="num">TRELLO_API_KEY</code> e <code className="num">TRELLO_TOKEN</code> nas
          variáveis da Vercel. O passo a passo está na lista de pendências (docs/pendencias-arthur.md).
        </div>
      )}

      <div className="cartao px-3.5 py-3 mt-3 space-y-2">
        <p className={cn('text-[13px]', sit?.tom === 'erro' ? 'text-bad' : sit?.tom === 'aviso' ? 'text-acc' : 'text-fg')}>
          {sit ? textoSituacao(sit) : 'Nenhum quadro escolhido ainda.'}
          {usuario && <span className="text-mut"> · conectado como @{usuario}</span>}
        </p>
        {avisos.map((a) => <p key={a} className="text-[12.5px] text-mut">{a}</p>)}
        <SincronizarAgora desligado={!configurado} />
      </div>

      <h3 className="text-[13px] font-semibold text-fg2 mt-5 mb-2">Quadros</h3>
      <QuadrosTrello quadros={quadros} cadastro={leve(cad)} configurado={configurado} />
      <p className="text-[12px] text-mut mt-2">
        Ficam de fora os cards em listas com nome de &ldquo;concluído&rdquo; (concluído, done, feito, finalizado, entregue). Card fechado no Trello não conclui
        a tarefa aqui: ela só ganha a marca &ldquo;Fechado no Trello&rdquo;.
      </p>

      <h2 className="titulo-secao" id="contas-anuncio">Contas de anúncio</h2>
      <p className="text-mut text-sm mb-3">
        Os números entram pela rotina da manhã do Claude, que só lê o Meta. Aqui você escolhe o que conta como resultado: o custo por resultado usa
        só os tipos marcados. Campanhas de outro tipo (vídeo, visita ao perfil) continuam aparecendo, mas fora da conta.
      </p>
      <ContasAnuncio contas={contas} />

      <h2 className="titulo-secao md:hidden">Conta</h2>
      <form action={sair} className="md:hidden">
        <button className="btn"><LogOut className="size-4" aria-hidden />Sair</button>
      </form>
    </div>
  )
}
