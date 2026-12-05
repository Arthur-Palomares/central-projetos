import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Cliente, Projeto, Tarefa } from '@nucleo/tipos.ts'
import { PainelTarefa } from './painel-tarefa'

const inj: Projeto = { id: 'p-inj', slug: 'injection', nome: 'Injection', sigla: 'IN', cor: '#7C3AED', ordem: 3 }
const clientes: Cliente[] = [
  { id: 'c-a', slug: 'injection-a', nome: 'Cliente A', projeto_id: 'p-inj' },
  { id: 'c-b', slug: 'injection-b', nome: 'Cliente B', projeto_id: 'p-inj' },
  { id: 'c-x', slug: 'outro', nome: 'Cliente de Outro Projeto', projeto_id: 'p-leg' },
]
const base: Tarefa = {
  id: 't1', titulo: 'Ajustar layout', projeto_id: 'p-inj', cliente_id: 'c-a', status: 'a_fazer',
  prazo: '2026-12-04', pediu_id: null, origem: 'manual', descricao: null,
}

function montar(t: Partial<Tarefa> = {}, extra: Partial<React.ComponentProps<typeof PainelTarefa>> = {}) {
  const props = {
    tarefa: { ...base, ...t }, projeto: inj, clientes, pediu: 'Marcos Brito', hoje: '2026-12-04', linkFechar: '/',
    onConcluir: vi.fn(), onSalvar: vi.fn(async () => ({ ok: true as const })), onApagar: vi.fn(),
    ...extra,
  }
  render(<PainelTarefa {...props} />)
  return props
}

describe('PainelTarefa', () => {
  it('tarefa do Trello com origem_url mostra "Abrir no Trello"', () => {
    montar({ origem: 'trello', origem_url: 'https://trello.com/c/abc' })
    const link = screen.getByRole('link', { name: /Abrir no Trello/ })
    expect(link).toHaveAttribute('href', 'https://trello.com/c/abc')
  })

  it('sem origem_url não mostra o link do Trello', () => {
    montar({ origem: 'whatsapp' })
    expect(screen.queryByRole('link', { name: /Abrir no Trello/ })).toBeNull()
  })

  it('"Marcar como feita" chama onConcluir(id)', async () => {
    const p = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Marcar como feita' }))
    expect(p.onConcluir).toHaveBeenCalledWith('t1')
  })

  it('a troca de cliente só oferece clientes do projeto (e Geral)', () => {
    montar()
    const sel = screen.getByLabelText('Cliente')
    const opcoes = within(sel).getAllByRole('option').map((o) => o.textContent)
    expect(opcoes).toEqual(['Geral do projeto', 'Cliente A', 'Cliente B'])
  })

  it('mudar o status salva na hora', async () => {
    const p = montar()
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'aguardando')
    expect(p.onSalvar).toHaveBeenCalledWith('t1', { status: 'aguardando' })
  })

  it('atalho de prazo "Amanhã" grava a data certa', async () => {
    const p = montar()
    await userEvent.click(screen.getByRole('button', { name: 'Amanhã' }))
    expect(p.onSalvar).toHaveBeenCalledWith('t1', { prazo: '2026-12-05' })
  })

  it('mostra a mensagem original e o link "Perguntar ao Claude"', () => {
    montar({ mensagem_origem: 'Arthur, consegue ver isso?' })
    expect(screen.getByText('Arthur, consegue ver isso?')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Perguntar ao Claude/ }).getAttribute('href')).toMatch(/^https:\/\/claude\.ai\/new\?q=/)
  })
})
