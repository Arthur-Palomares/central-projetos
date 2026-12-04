// Datas da Central: tudo em America/Sao_Paulo, no formato AAAA-MM-DD.

export const FUSO = 'America/Sao_Paulo'
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

const fmtISO = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Data de hoje em São Paulo, AAAA-MM-DD. */
export function hojeSP(agora: Date = new Date()): string {
  return fmtISO.format(agora)
}

function paraUTC(d: string): Date {
  return new Date(`${d}T00:00:00Z`)
}

export function dataValida(d: unknown): d is string {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
  const x = paraUTC(d)
  return !Number.isNaN(x.getTime()) && x.toISOString().slice(0, 10) === d
}

export function somarDias(d: string, n: number): string {
  const x = paraUTC(d)
  x.setUTCDate(x.getUTCDate() + n)
  return x.toISOString().slice(0, 10)
}

/** Segunda-feira da semana de `d` (semana começa na segunda). */
export function segundaDaSemana(d: string): string {
  const dow = paraUTC(d).getUTCDay() // 0 = domingo
  return somarDias(d, dow === 0 ? -6 : 1 - dow)
}

/** "sex 04/12" */
export function fmtCurta(d: string): string {
  const x = paraUTC(d)
  return `${DIAS[x.getUTCDay()]} ${d.slice(8, 10)}/${d.slice(5, 7)}`
}

export type TomPrazo = 'normal' | 'hoje' | 'atrasada'

export function rotuloPrazo(prazo: string | null | undefined, hoje: string): { texto: string; tom: TomPrazo } {
  if (!prazo) return { texto: 'sem prazo', tom: 'normal' }
  if (prazo === hoje) return { texto: 'hoje', tom: 'hoje' }
  if (prazo === somarDias(hoje, 1)) return { texto: 'amanhã', tom: 'normal' }
  if (prazo === somarDias(hoje, -1)) return { texto: 'ontem', tom: 'atrasada' }
  return { texto: fmtCurta(prazo), tom: prazo < hoje ? 'atrasada' : 'normal' }
}
