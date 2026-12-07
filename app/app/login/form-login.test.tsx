import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('./acoes', () => ({
  entrarComSenha: vi.fn(async (s: unknown) => s),
  enviarCodigo: vi.fn(async (s: unknown) => s),
  confirmarCodigo: vi.fn(async (s: unknown) => s),
}))

import { FormLogin } from './form-login'

describe('tela de login', () => {
  it('abre direto em e-mail e senha, prontos para o gerenciador de senhas do celular', () => {
    render(<FormLogin volta="/" erroLink={false} />)
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('autocomplete', 'username')
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password')
    expect(screen.getByLabelText('Senha')).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.queryByText('Receber código por e-mail')).not.toBeInTheDocument()
  })

  it('"Esqueci a senha" leva ao código por e-mail, e dá para voltar', () => {
    render(<FormLogin volta="/" erroLink={false} />)
    fireEvent.click(screen.getByRole('button', { name: /Esqueci a senha/ }))
    expect(screen.getByRole('button', { name: 'Receber código por e-mail' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para e-mail e senha' }))
    expect(screen.getByLabelText('Senha')).toBeInTheDocument()
  })

  it('link de e-mail vencido: já abre no código, com o aviso', () => {
    render(<FormLogin volta="/" erroLink />)
    expect(screen.getByRole('alert')).toHaveTextContent('O link não funcionou')
  })
})
