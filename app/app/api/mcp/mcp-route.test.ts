// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const TOKEN = 'a'.repeat(64)
const URL_BASE = 'http://localhost/api/mcp'

let id = 0
function pedido(token: string, metodo: string, params: Record<string, unknown> = {}) {
  return new Request(`${URL_BASE}/${token}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-06-18',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method: metodo, params }),
  })
}

/** Lê a resposta JSON-RPC, venha como JSON ou como evento SSE. */
async function ler(r: Response) {
  const txt = await r.text()
  const json = txt.trim().startsWith('{') ? txt : txt.split('\n').find((l) => l.startsWith('data:'))?.slice(5) ?? '{}'
  return JSON.parse(json)
}

async function chamar(token: string, metodo: string, params: Record<string, unknown> = {}) {
  const { POST } = await import('./[token]/route')
  return POST(pedido(token, metodo, params), { params: Promise.resolve({ token }) })
}

const INIT = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'teste', version: '1' } }

describe('rota do Conector (/api/mcp/[token])', () => {
  beforeEach(() => {
    process.env.CENTRAL_MCP_TOKEN = TOKEN
    process.env.CENTRAL_DEMO = '1'
  })
  afterEach(() => {
    delete process.env.CENTRAL_MCP_TOKEN
    delete process.env.CENTRAL_DEMO
  })

  it('token errado: 404 e nenhuma ferramenta roda', async () => {
    const r = await chamar('b'.repeat(64), 'tools/list')
    expect(r.status).toBe(404)
  })

  it('token vazio ou de outro tamanho: 404', async () => {
    expect((await chamar('', 'tools/list')).status).toBe(404)
    expect((await chamar(TOKEN.slice(1), 'tools/list')).status).toBe(404)
  })

  it('sem CENTRAL_MCP_TOKEN configurado (ou curto demais): 404 sempre', async () => {
    delete process.env.CENTRAL_MCP_TOKEN
    expect((await chamar(TOKEN, 'tools/list')).status).toBe(404)
    process.env.CENTRAL_MCP_TOKEN = 'curto'
    expect((await chamar('curto', 'tools/list')).status).toBe(404)
  })

  it('token certo: lista as ferramentas', async () => {
    const init = await chamar(TOKEN, 'initialize', INIT)
    expect(init.status).toBe(200)
    const r = await chamar(TOKEN, 'tools/list')
    expect(r.status).toBe(200)
    const nomes = (await ler(r)).result.tools.map((t: { name: string }) => t.name).sort()
    expect(nomes).toEqual([
      'atualizar_tarefa', 'classificar_item_caixa', 'criar_retorno', 'criar_tarefa', 'gravar_criativos', 'gravar_metricas', 'ler_whatsapp', 'listar_caixa',
      'listar_contas_anuncio', 'listar_conversas_whatsapp', 'listar_retornos', 'listar_tarefas', 'mandar_para_caixa', 'resolver_retorno', 'resumo_do_dia', 'salvar_relatorio', 'sincronizar_trello',
      'ver_metricas', 'ver_projeto', 'ver_relatorio',
    ])
  })

  it('criar_tarefa grava com origem claude e aparece no resumo', async () => {
    const r = await ler(await chamar(TOKEN, 'tools/call', {
      name: 'criar_tarefa', arguments: { titulo: 'Revisar orçamento (teste MCP)', projeto: 'injection', cliente: 'Cliente A', prazo: '2030-01-04' },
    }))
    expect(r.result.isError).toBeFalsy()
    expect(r.result.content[0].text).toMatch(/^Tarefa criada: Revisar orçamento \(teste MCP\) · Injection › Cliente A/)
    const lista = await ler(await chamar(TOKEN, 'tools/call', { name: 'listar_tarefas', arguments: { projeto: 'injection' } }))
    expect(lista.result.content[0].text).toContain('Revisar orçamento (teste MCP)')
  })

  it('sincronizar_trello (modo demonstração): cards novos entram na caixa, e a segunda vez não duplica', async () => {
    const r1 = await ler(await chamar(TOKEN, 'tools/call', { name: 'sincronizar_trello', arguments: {} }))
    expect(r1.result.isError).toBeFalsy()
    expect(r1.result.content[0].text).toMatch(/^Trello sincronizado \(@arthur\.demo\): 2 sugestões novas na caixa/)
    const r2 = await ler(await chamar(TOKEN, 'tools/call', { name: 'sincronizar_trello', arguments: {} }))
    expect(r2.result.content[0].text).toMatch(/nada novo/)
    const caixa = await ler(await chamar(TOKEN, 'tools/call', { name: 'listar_caixa', arguments: { projeto: 'iquattro' } }))
    expect(caixa.result.content[0].text).toContain('Corrigir checkout no Safari')
  })

  it('métricas (modo demonstração): lista a conta, lê a semana e grava sem duplicar', async () => {
    const contas = await ler(await chamar(TOKEN, 'tools/call', { name: 'listar_contas_anuncio', arguments: {} }))
    expect(contas.result.content[0].text).toContain('CA - IQuattro (demo) (Meta 000000000000001) · IQuattro › IQuattro')
    const m = await ler(await chamar(TOKEN, 'tools/call', { name: 'ver_metricas', arguments: { cliente: 'iquattro', projeto: 'iquattro' } }))
    expect(m.result.isError).toBeFalsy()
    expect(m.result.content[0].text).toMatch(/investidos · \d+ leads · R\$ [\d.,]+ por lead/)
    expect(m.result.content[0].text).toContain('ThruPlays (não conta como lead)')
    const ontem = new Date(Date.now() - 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
    const args = { conta: '000000000000001', de: ontem, ate: ontem, linhas: [{ data: ontem, campanha_id: 'dc1', conjunto_id: 'dc1-1', anuncio_id: 'dc1-1-a', investimento: 12.5, resultados: { 'actions:offsite_conversion.fb_pixel_lead': 2 } }] }
    await chamar(TOKEN, 'tools/call', { name: 'gravar_metricas', arguments: args })
    const g = await ler(await chamar(TOKEN, 'tools/call', { name: 'gravar_metricas', arguments: args }))
    expect(g.result.content[0].text).toContain('1 linha, 1 campanha, 1 anúncio, R$ 12,50, 2 leads.')
  })

  it('erro de regra volta como isError com a mensagem do núcleo', async () => {
    const r = await ler(await chamar(TOKEN, 'tools/call', {
      name: 'criar_tarefa', arguments: { titulo: 'Não pode', projeto: 'legion', cliente: 'Cliente A' },
    }))
    expect(r.result.isError).toBe(true)
    expect(r.result.content[0].text).toBe('O cliente Cliente A é da Injection, não da Legion Elite.')
  })
})
