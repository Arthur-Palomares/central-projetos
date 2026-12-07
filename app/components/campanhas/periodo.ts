import { dataValida, diasEntre, somarDias } from '@nucleo/datas.ts'

export type Atalho = { chave: string; rotulo: string; de: string; ate: string }

/** Atalhos de período, todos terminando ontem (o dia de hoje ainda não fechou). */
export function atalhosPeriodo(hoje: string): Atalho[] {
  const ontem = somarDias(hoje, -1)
  const iniMes = `${hoje.slice(0, 8)}01`
  const fimMesPassado = somarDias(iniMes, -1)
  const iniMesPassado = `${fimMesPassado.slice(0, 8)}01`
  const lista: Atalho[] = [
    { chave: '7', rotulo: '7 dias', de: somarDias(ontem, -6), ate: ontem },
    { chave: '14', rotulo: '14 dias', de: somarDias(ontem, -13), ate: ontem },
    { chave: '30', rotulo: '30 dias', de: somarDias(ontem, -29), ate: ontem },
  ]
  if (iniMes <= ontem) lista.push({ chave: 'mes', rotulo: 'Este mês', de: iniMes, ate: ontem })
  lista.push({ chave: 'mes-passado', rotulo: 'Mês passado', de: iniMesPassado, ate: fimMesPassado })
  return lista
}

export type Periodo = { de: string; ate: string; comparar: boolean; atalho: string | null; aviso: string | null }

/** Lê ?de=&ate=&cmp= da URL. Período inválido volta para os 7 dias, com aviso. */
export function lerPeriodo(q: { de?: string; ate?: string; cmp?: string }, hoje: string): Periodo {
  const atalhos = atalhosPeriodo(hoje)
  const comparar = q.cmp !== '0'
  let de = q.de
  let ate = q.ate
  let aviso: string | null = null
  if (de || ate) {
    if (!dataValida(de) || !dataValida(ate) || de! > ate! || ate! > hoje) {
      aviso = 'Período inválido: mostrando os últimos 7 dias.'
      de = undefined
      ate = undefined
    } else if (diasEntre(de!, ate!) > 399) {
      aviso = 'Período longo demais (máximo 400 dias): mostrando os últimos 7 dias.'
      de = undefined
      ate = undefined
    }
  }
  if (!de || !ate) ({ de, ate } = atalhos[0])
  const atalho = atalhos.find((a) => a.de === de && a.ate === ate)?.chave ?? null
  return { de: de!, ate: ate!, comparar, atalho, aviso }
}
