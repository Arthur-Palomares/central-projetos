import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Relatorio } from '@nucleo/tipos.ts'
import { CamposRelatorio } from './campos'

const base: Relatorio = {
  id: 'rel1', projeto_id: 'p-inj', cliente_id: 'c-a', semana: '2026-11-30',
  investimento: 1250.5, resultados: 48, tipo_resultado: 'leads', custo_por_resultado: 26.05, variacao_pct: -12.5,
  feito: 'Pausamos o conjunto frio\nNovo criativo', proxima: 'Testar público semelhante', atencao: null, resumo: null,
  status: 'rascunho', enviado_em: null,
}

type Props = React.ComponentProps<typeof CamposRelatorio>

function montar(r: Partial<Relatorio> = {}, onSalvar: Props['onSalvar'] = vi.fn(async () => ({ ok: true as const }))) {
  render(<CamposRelatorio rel={{ ...base, ...r }} onSalvar={onSalvar} />)
  return onSalvar
}

describe('CamposRelatorio', () => {
  it('mostra os números no formato brasileiro', () => {
    montar()
    expect(screen.getByLabelText('Investimento (R$)')).toHaveValue('1.250,50')
    expect(screen.getByLabelText('Resultados')).toHaveValue('48')
    expect(screen.getByLabelText('Custo por resultado (R$)')).toHaveValue('26,05')
    expect(screen.getByLabelText('Variação do custo (%)')).toHaveValue('-12,5')
  })

  it('ao sair do campo, salva só o que mudou', async () => {
    const onSalvar = montar()
    const inv = screen.getByLabelText('Investimento (R$)')
    await userEvent.clear(inv)
    await userEvent.type(inv, '2000')
    await userEvent.tab()
    expect(onSalvar).toHaveBeenCalledTimes(1)
    expect(onSalvar).toHaveBeenCalledWith({ investimento: '2000' })
  })

  it('sair do campo sem mudar nada não salva', async () => {
    const onSalvar = montar()
    await userEvent.click(screen.getByLabelText('O que fizemos'))
    await userEvent.tab()
    expect(onSalvar).not.toHaveBeenCalled()
  })

  it('relatório enviado fica travado e explica como editar', () => {
    montar({ status: 'enviado', enviado_em: '2026-12-04T15:00:00Z' })
    expect(screen.getByLabelText('Investimento (R$)')).toBeDisabled()
    expect(screen.getByLabelText('Próxima semana')).toBeDisabled()
    expect(screen.getByText(/Volte para rascunho para editar/)).toBeInTheDocument()
  })

  it('mostra o erro do salvamento sem perder o que foi digitado', async () => {
    const onSalvar = vi.fn(async () => ({ ok: false as const, erro: 'investimento inválido.' }))
    montar({}, onSalvar)
    const inv = screen.getByLabelText('Investimento (R$)')
    await userEvent.clear(inv)
    await userEvent.type(inv, 'abc')
    await userEvent.tab()
    expect(await screen.findByRole('alert')).toHaveTextContent('investimento inválido.')
    expect(inv).toHaveValue('abc')
  })
})
