import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { SituacaoTrello } from '@nucleo/sinc-trello.ts'
import { AvisoTrello, textoSituacao } from './situacao'

const base: SituacaoTrello = { tom: 'ok', nunca: false, quando: '05/12 às 06:07', erro: null, velha: false, criadas: 2, atualizadas: 1, fechadas: 0 }

describe('situação do Trello', () => {
  it('texto: contagens da última sincronização', () => {
    expect(textoSituacao(base)).toBe('Sincronizado em 05/12 às 06:07 (2 novas, 1 atualizada).')
    expect(textoSituacao({ ...base, criadas: 0, atualizadas: 0 })).toBe('Sincronizado em 05/12 às 06:07 (nada novo).')
  })

  it('Hoje: sem aviso quando está tudo certo ou ainda não sincronizou', () => {
    const { container, rerender } = render(<AvisoTrello s={base} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<AvisoTrello s={{ ...base, tom: 'aviso', nunca: true, quando: null }} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<AvisoTrello s={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('Hoje: perdeu acesso → alerta com o erro e link para Ajustes', () => {
    render(<AvisoTrello s={{ ...base, tom: 'erro', erro: 'IQuattro Dev: Sem acesso no Trello (401).' }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('A sincronização de 05/12 às 06:07 falhou: IQuattro Dev: Sem acesso no Trello (401).')
    expect(screen.getByRole('link', { name: 'Ver em Ajustes' })).toHaveAttribute('href', '/ajustes')
  })

  it('Hoje: sincronização parada há mais de 36 h → aviso', () => {
    render(<AvisoTrello s={{ ...base, tom: 'aviso', velha: true }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Faz mais de 36 h.')
  })
})
