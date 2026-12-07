'use server'

// Server actions do app. Cada uma é uma camada fina sobre nucleo/dados.ts (as mesmas
// regras do Conector MCP), rodando como o Arthur logado (RLS). Erros voltam como valor,
// porque em produção o Next esconde a mensagem de erros lançados.

import { revalidatePath } from 'next/cache'
import type { CamposRelatorio, MudancaTarefa, NovaTarefa } from '@nucleo/dados.ts'
import { criarSincTrello } from '@nucleo/sinc-trello.ts'
import { criarWhatsapp } from '@nucleo/whatsapp.ts'
import { dados, ehDono, exigirSessao, metricas } from '@/lib/sessao'
import { supabaseServidor } from '@/lib/supabase/server'
import { trelloDoApp } from '@/lib/trello'

export type Resultado<T = undefined> = { ok: true; valor?: T } | { ok: false; erro: string }

async function executar<T>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    const valor = await fn()
    revalidatePath('/', 'layout')
    return { ok: true, valor }
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.' }
  }
}

// ------------------------------------------------------------- tarefas

export async function criarTarefa(i: NovaTarefa) {
  return executar(async () => (await (await dados()).criarTarefa(i, 'manual')).id)
}

export async function atualizarTarefa(id: string, m: MudancaTarefa) {
  return executar(async () => { await (await dados()).atualizarTarefa(id, m) })
}

export async function concluirTarefa(id: string, concluida: boolean) {
  return executar(async () => { await (await dados()).atualizarTarefa(id, { status: concluida ? 'concluida' : 'a_fazer' }) })
}

export async function apagarTarefa(id: string) {
  return executar(async () => { await (await dados()).apagarTarefa(id) })
}

// ------------------------------------------------------------- retornos

export async function criarRetorno(i: { tipo: string; assunto: string; projeto: string; cliente?: string | null; pessoa?: string | null; prazo?: string | null }) {
  return executar(async () => (await (await dados()).criarRetorno(i)).id)
}

export async function resolverRetorno(id: string, resolvido: boolean) {
  return executar(async () => { await (await dados()).resolverRetorno(id, resolvido) })
}

// ------------------------------------------------------------- caixa de entrada

export async function capturar(i: { texto: string; projeto?: string | null; pessoa?: string | null; origem?: string }) {
  return executar(async () => (await (await dados()).capturar(i)).id)
}

export async function classificarItem(
  id: string,
  destino: 'tarefa' | 'retorno' | 'descartar',
  d: NovaTarefa & { tipo?: string; assunto?: string; pessoa?: string | null } = {},
) {
  return executar(async () => (await (await dados()).classificarItemCaixa(id, destino, d)).id)
}

// ------------------------------------------------------------- relatórios

export async function abrirOuCriarRelatorio(i: { projeto: string; cliente?: string | null; semana?: string }) {
  return executar(async () => (await (await dados()).abrirOuCriarRelatorio(i)).relatorio.id)
}

export async function salvarRelatorio(id: string, campos: CamposRelatorio) {
  return executar(async () => { await (await dados()).salvarRelatorio({ id, ...campos }, 'manual') })
}

export async function marcarEnviado(id: string, enviado: boolean) {
  return executar(async () => { await (await dados()).marcarEnviado(id, enviado) })
}

export async function anexarLink(relatorioId: string, a: { tipo: 'pdf' | 'html'; nome?: string; url: string }) {
  return executar(async () => { await (await dados()).anexar(relatorioId, a, 'manual') })
}

/** Registra um PDF que o navegador já enviou ao Storage (bucket privado "relatorios"). */
export async function registrarPdf(relatorioId: string, caminho: string, nome: string) {
  return executar(async () => {
    if (!caminho.startsWith(`${relatorioId}/`) || caminho.includes('..')) throw new Error('Caminho do arquivo inválido.')
    await (await dados()).anexar(relatorioId, { tipo: 'pdf', nome, storage_path: caminho }, 'manual')
  })
}

export async function removerAnexo(id: string) {
  return executar(async () => {
    const a = await (await dados()).removerAnexo(id)
    await apagarArquivos(a.storage_path ? [a.storage_path] : [])
  })
}

export async function apagarRelatorio(id: string) {
  return executar(async () => {
    const anexos = await (await dados()).apagarRelatorio(id)
    await apagarArquivos(anexos.map((a) => a.storage_path).filter((x): x is string => !!x))
  })
}

async function apagarArquivos(caminhos: string[]) {
  const s = await exigirSessao()
  if (!caminhos.length || s.demo) return
  await (await supabaseServidor()).storage.from('relatorios').remove(caminhos)
}

/** Link temporário (10 min) para abrir um PDF do bucket privado. */
export async function linkPdf(caminho: string): Promise<Resultado<string>> {
  try {
    const s = await exigirSessao()
    if (s.demo) return { ok: false, erro: 'No modo demonstração não há arquivos.' }
    const { data, error } = await (await supabaseServidor()).storage.from('relatorios').createSignedUrl(caminho, 600)
    if (error || !data) return { ok: false, erro: 'Não deu para abrir o PDF. Ele ainda existe?' }
    return { ok: true, valor: data.signedUrl }
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : 'Erro ao abrir o PDF.' }
  }
}

// ------------------------------------------------------------- Trello (só leitura no Trello)

/** O Trello é do Arthur: um login que não é o dono não lista quadros nem sincroniza. */
async function exigirDono() {
  const s = await exigirSessao()
  if (!(await ehDono())) throw new Error('Só o dono da Central mexe nos ajustes.')
  return s
}

function trelloOuErro() {
  const t = trelloDoApp()
  if (!t) throw new Error('O Trello ainda não está ligado: faltam TRELLO_API_KEY e TRELLO_TOKEN nas variáveis da Vercel.')
  return t
}

export type ResumoSinc = { criadas: number; atualizadas: number; fechadas: number; erro: string | null; avisos: string[] }

export async function sincronizarTrelloAgora(): Promise<Resultado<ResumoSinc>> {
  return executar(async () => {
    const s = await exigirDono()
    const r = await criarSincTrello(s.rest).sincronizar(trelloOuErro())
    return { criadas: r.criadas, atualizadas: r.atualizadas, fechadas: r.fechadas, erro: r.erro, avisos: r.avisos }
  })
}

/** Quadros que o token do Arthur enxerga, para escolher em Ajustes. */
export async function quadrosDoTrello(): Promise<Resultado<{ id: string; nome: string; url: string }[]>> {
  try {
    await exigirDono()
    const qs = await trelloOuErro().quadros()
    return { ok: true, valor: qs.map((q) => ({ id: q.id, nome: q.name, url: q.url })).sort((a, b) => a.nome.localeCompare(b.nome)) }
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : 'Não deu para ler os quadros do Trello.' }
  }
}

export async function salvarQuadroTrello(i: {
  quadro_id: string; nome: string; url?: string | null; projeto: string; cliente?: string | null; so_meus?: boolean; ativo?: boolean
}) {
  return executar(async () => {
    const s = await exigirDono()
    await criarSincTrello(s.rest).salvarQuadro(i)
  })
}

export async function removerQuadroTrello(id: string) {
  return executar(async () => {
    const s = await exigirDono()
    await criarSincTrello(s.rest).removerQuadro(id)
  })
}

// ------------------------------------------------------------- contas de anúncio (etapa 3)

/** Muda só a regra da conta na Central (resultado principal, rótulo, ativa). Nada muda no Meta. */
export async function salvarContaAnuncio(id: string, m: { resultado_principal?: string[]; rotulo_resultado?: string; ativo?: boolean }) {
  return executar(async () => { await (await metricas()).salvarConta(id, m) })
}

// ------------------------------------------------------------- WhatsApp (etapa 4)

export async function salvarConversaWhatsapp(
  id: string,
  m: { liberada?: boolean; projeto?: string | null; cliente?: string | null; pessoa?: string | null; avisar?: boolean },
) {
  return executar(async () => {
    const s = await exigirDono()
    await criarWhatsapp(s.rest).configurarConversa(id, m)
  })
}
