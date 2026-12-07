import type { Cadastro } from '@nucleo/dados.ts'
import type { Cliente, Pessoa, Projeto } from '@nucleo/tipos.ts'

/** Parte serializável do cadastro, para passar a componentes de cliente. */
export type CadastroLeve = { projetos: Projeto[]; clientes: Cliente[]; pessoas: Pessoa[] }

export function leve(c: Cadastro): CadastroLeve {
  return { projetos: c.projetos, clientes: c.clientes, pessoas: c.pessoas }
}
