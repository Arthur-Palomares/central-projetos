#!/usr/bin/env -S npx tsx
// Plano B de acesso do Claude à base da Central (e uso pelo Arthur no PC).
//   npx tsx scripts/central.ts <comando> [opções]      (ou: npm run central -- <comando>)
// Variáveis: SUPABASE_URL e, fora da nuvem, SUPABASE_SECRET_KEY.

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { criarCentral } from '../nucleo/central.ts'
import { linhasDoMeta } from '../nucleo/meta.ts'
import { criarClienteRest, type Rest } from '../nucleo/supabase-rest.ts'

export const AJUDA = `Central de Projetos · acesso à base (Supabase)

Uso: npx tsx scripts/central.ts <comando> [opções]

  resumo                       Abertas por projeto, atrasadas e de hoje
  tarefas [--projeto X] [--cliente Y] [--status a_fazer,aguardando] [--ate AAAA-MM-DD] [--todas]
  criar-tarefa --titulo "..." --projeto X [--cliente Y] [--prazo AAAA-MM-DD]
               [--descricao "..."] [--pediu Nome] [--status a_fazer]
  atualizar-tarefa <id> [--status feito] [--prazo AAAA-MM-DD | --sem-prazo]
               [--titulo "..."] [--descricao "..."] [--cliente Y|geral]
  apagar-tarefa <id> --confirmo
  projeto <X>                  Projeto, clientes, tarefas abertas e retornos
  retornos [--projeto X] [--todos]
  criar-retorno --tipo prometido|sem_resposta --assunto "..." --projeto X
               [--cliente Y] [--pessoa Nome] [--prazo AAAA-MM-DD]
  resolver-retorno <id>
  caixa [--projeto X]          Itens novos da caixa de entrada
  mandar-caixa --texto "..." [--projeto X] [--cliente Y] [--pessoa Nome]
               [--origem whatsapp|claude|reuniao] [--ref wa:...]
               Sugestão para o Arthur triar (não vira tarefa sozinha). Com --ref, não duplica.
  whatsapp --projeto X | --conversa Nome [--desde AAAA-MM-DD]
               Mensagens das conversas liberadas (só leitura). Padrão: desde ontem.
  conversas-whatsapp           Conversas que a ponte vê e quais estão liberadas
  metricas --cliente Y | --conta Z [--projeto X] [--de AAAA-MM-DD] [--ate AAAA-MM-DD] [--campanha nome]
               Com --campanha, abre os conjuntos e anúncios da campanha.
  contas                       Contas de anúncio, resultado principal e até que dia há números
  gravar-metricas --arquivo dados.json
               Grava números de anúncio. O JSON tem { conta, de, ate, linhas: [...] }
               (mesmo formato da ferramenta gravar_metricas; uma linha por anúncio e dia).
               Substitui o período: não duplica.
  gravar-meta --conta Z --de AAAA-MM-DD --ate AAAA-MM-DD resposta1.json [resposta2.json ...]
               Lê respostas salvas do conector do Meta (ads_get_ad_entities, level ad,
               time_increment "1", campos id, name, campaign_id, campaign_name, adset_id,
               adset_name, effective_status, amount_spent, results, impressions, clicks)
               e grava como gravar-metricas. Até 93 dias por vez.
  gravar-criativos --arquivo criativos.json
               O JSON tem { conta, itens: [{ anuncio_id, criativo_id, tipo, titulo, texto,
               miniatura_url, link_facebook, link_instagram }] }.

Projetos: iquattro, dominit, injection, legion (aceita nome, sem acento).
Status: a_fazer, em_andamento (fazendo), aguardando, concluida (feito).`

export type Args = { comando: string; posicionais: string[]; flags: Record<string, string | true> }

export function lerArgs(argv: string[]): Args {
  const posicionais: string[] = []
  const flags: Record<string, string | true> = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const [k, ...resto] = a.slice(2).split('=')
      if (resto.length) flags[k] = resto.join('=')
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) flags[k] = argv[++i]
      else flags[k] = true
    } else posicionais.push(a)
  }
  const comando = flags.ajuda || flags.help ? 'ajuda' : (posicionais.shift() ?? 'ajuda')
  delete flags.ajuda
  delete flags.help
  return { comando, posicionais, flags }
}

function texto(flags: Args['flags'], k: string): string | undefined {
  const v = flags[k]
  return typeof v === 'string' ? v : undefined
}

function exigir(v: string | undefined, nome: string): string {
  if (!v) throw new Error(`Falta ${nome}.\n\n${AJUDA}`)
  return v
}

export async function executar({ comando, posicionais, flags }: Args, rest: Rest, agora?: () => Date): Promise<string> {
  const c = criarCentral(rest, agora)
  const f = (k: string) => texto(flags, k)
  switch (comando) {
    case 'ajuda':
      return AJUDA
    case 'resumo':
      return c.resumo()
    case 'tarefas':
      return c.listarTarefas({ projeto: f('projeto'), cliente: f('cliente'), status: f('status'), ate: f('ate'), todas: !!flags.todas })
    case 'criar-tarefa':
      return c.criarTarefa({
        titulo: exigir(f('titulo'), '--titulo'),
        projeto: exigir(f('projeto'), '--projeto'),
        cliente: f('cliente'),
        prazo: f('prazo'),
        descricao: f('descricao'),
        pediu: f('pediu'),
        status: f('status'),
      })
    case 'atualizar-tarefa':
      return c.atualizarTarefa(exigir(posicionais[0], 'o id da tarefa'), {
        status: f('status'),
        prazo: f('prazo'),
        semPrazo: !!flags['sem-prazo'],
        titulo: f('titulo'),
        descricao: f('descricao'),
        cliente: f('cliente'),
      })
    case 'apagar-tarefa':
      if (!flags.confirmo) throw new Error('Para apagar, repita com --confirmo (apagar não tem volta).')
      return c.apagarTarefa(exigir(posicionais[0], 'o id da tarefa'))
    case 'projeto':
      return c.verProjeto(exigir(posicionais[0] ?? f('projeto'), 'o projeto'))
    case 'retornos':
      return c.listarRetornos({ projeto: f('projeto'), todos: !!flags.todos })
    case 'criar-retorno':
      return c.criarRetorno({
        tipo: exigir(f('tipo'), '--tipo'),
        assunto: exigir(f('assunto'), '--assunto'),
        projeto: exigir(f('projeto'), '--projeto'),
        cliente: f('cliente'),
        pessoa: f('pessoa'),
        prazo: f('prazo'),
      })
    case 'resolver-retorno':
      return c.resolverRetorno(exigir(posicionais[0], 'o id do retorno'))
    case 'caixa':
      return c.listarCaixa({ projeto: f('projeto') })
    case 'mandar-caixa':
      return c.mandarParaCaixa({
        texto: exigir(f('texto'), '--texto'), projeto: f('projeto'), cliente: f('cliente'), pessoa: f('pessoa'),
        origem: f('origem'), origem_ref: f('ref'),
      })
    case 'whatsapp':
      return c.lerWhatsapp({ projeto: f('projeto'), conversa: f('conversa'), desde: f('desde') })
    case 'conversas-whatsapp':
      return c.conversasWhatsapp()
    case 'metricas':
      return c.verMetricas({ cliente: f('cliente'), conta: f('conta'), projeto: f('projeto'), de: f('de'), ate: f('ate'), campanha: f('campanha') })
    case 'contas':
      return c.listarContasAnuncio()
    case 'gravar-metricas': {
      const arquivo = exigir(f('arquivo'), '--arquivo')
      let dados: Parameters<typeof c.gravarMetricas>[0]
      try {
        dados = JSON.parse(readFileSync(arquivo, 'utf8'))
      } catch (e) {
        throw new Error(`Não consegui ler o JSON de ${arquivo}: ${(e as Error).message}`)
      }
      return c.gravarMetricas(dados)
    }
    case 'gravar-meta': {
      if (!posicionais.length) throw new Error('Diga os arquivos com as respostas do Meta.')
      const respostas = posicionais.map((arq) => {
        try {
          return JSON.parse(readFileSync(arq, 'utf8'))
        } catch (e) {
          throw new Error(`Não consegui ler o JSON de ${arq}: ${(e as Error).message}`)
        }
      })
      return c.gravarMetricas({
        conta: exigir(f('conta'), '--conta'), de: exigir(f('de'), '--de'), ate: exigir(f('ate'), '--ate'),
        linhas: linhasDoMeta(...respostas),
      })
    }
    case 'gravar-criativos': {
      const arquivo = exigir(f('arquivo'), '--arquivo')
      let dados: Parameters<typeof c.gravarCriativos>[0]
      try {
        dados = JSON.parse(readFileSync(arquivo, 'utf8'))
      } catch (e) {
        throw new Error(`Não consegui ler o JSON de ${arquivo}: ${(e as Error).message}`)
      }
      return c.gravarCriativos(dados)
    }
    default:
      throw new Error(`Comando desconhecido: ${comando}\n\n${AJUDA}`)
  }
}

async function main() {
  const args = lerArgs(process.argv.slice(2))
  try {
    const rest =
      args.comando === 'ajuda'
        ? (null as unknown as Rest)
        : criarClienteRest({ url: process.env.SUPABASE_URL, chave: process.env.SUPABASE_SECRET_KEY })
    console.log(await executar(args, rest))
  } catch (e) {
    console.error(`Erro: ${(e as Error).message}`)
    process.exitCode = 1
  }
}

/**
 * Na nuvem, o acesso de rede passa por um proxy (HTTPS_PROXY) que injeta a chave do
 * Supabase. O fetch do Node só usa esse proxy com NODE_USE_ENV_PROXY=1, que precisa
 * estar ligado desde o início do processo: então o script se relança com ele.
 * No PC, sem proxy, nada muda.
 */
function relancarPeloProxy(): boolean {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy
  if (!proxy || process.env.NODE_USE_ENV_PROXY === '1') return false
  const r = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' },
  })
  if (r.error) throw r.error
  process.exitCode = r.status ?? 1
  return true
}

// Nos testes (vitest) só importamos as funções; fora deles, roda o comando.
if (!process.env.VITEST && !relancarPeloProxy()) void main()
