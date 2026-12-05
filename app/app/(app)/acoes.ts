'use server'

// Server actions do app. Cada uma é uma camada fina sobre nucleo/dados.ts (as mesmas
// regras do Conector MCP), rodando como o Arthur logado (RLS). Erros voltam como valor,
// porque em produção o Next esconde a mensagem de erros lançados.

import { revalidatePath } from 'next/cache'
import type { CamposRelatorio, MudancaTarefa, NovaTarefa } from '@nucleo/dados.ts'
import { dados, exigirSessao } from '@/lib/sessao'
import { supabaseServidor } from '@/lib/supabase/server'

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
