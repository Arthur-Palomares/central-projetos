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

/** "05/12" */
export function fmtDM(d: string): string {
  return `${d.slice(8, 10)}/${d.slice(5, 7)}`
}

/** Dias de `de` até `ate` (positivo se `ate` vem depois). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((paraUTC(ate).getTime() - paraUTC(de).getTime()) / 864e5)
}

const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "sábado, 5 de dezembro" */
export function fmtLonga(d: string): string {
  const x = paraUTC(d)
  return `${DIAS_LONGOS[x.getUTCDay()]}, ${x.getUTCDate()} de ${MESES[x.getUTCMonth()]}`
}

/** Próxima sexta-feira depois de hoje (se hoje é sexta, a da semana que vem). */
export function proximaSexta(hoje: string): string {
  const dow = paraUTC(hoje).getUTCDay()
  return somarDias(hoje, ((5 - dow + 7) % 7) || 7)
}

/** Atalhos de prazo do formulário de tarefa: Hoje · Amanhã · Sexta · +1 semana. */
export function atalhosPrazo(hoje: string): { rotulo: string; data: string }[] {
  return [
    { rotulo: 'Hoje', data: hoje },
    { rotulo: 'Amanhã', data: somarDias(hoje, 1) },
    { rotulo: 'Sexta', data: proximaSexta(hoje) },
    { rotulo: '+1 semana', data: somarDias(hoje, 7) },
  ]
}

/** Hora (0–23) em São Paulo, para "Bom dia / Boa tarde / Boa noite". */
export function horaSP(agora: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, hour: '2-digit', hourCycle: 'h23' }).format(agora))
}

/** "04/12 às 06:07" em São Paulo, a partir de um instante ISO. */
export function fmtDataHoraSP(iso: string): string {
  const d = new Date(iso)
  const hm = new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)
  return `${fmtDM(hojeSP(d))} às ${hm}`
}
