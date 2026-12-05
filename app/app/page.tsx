import { fmtLonga, hojeSP } from '@nucleo/datas.ts'

export default function Inicio() {
  return <main className="p-6">Central · {fmtLonga(hojeSP())}</main>
}
