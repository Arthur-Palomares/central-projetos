'use client'

import { useRef, useState, useTransition } from 'react'
import { ExternalLink, FileText, Link2, Paperclip, Trash2 } from 'lucide-react'
import { fmtDM, hojeSP } from '@nucleo/datas.ts'
import type { Anexo } from '@nucleo/tipos.ts'
import { anexarLink, linkPdf, registrarPdf, removerAnexo } from '@/app/(app)/acoes'
import { supabaseNavegador } from '@/lib/supabase/browser'

const LIMITE_MB = 20

/** Nome de arquivo seguro para o Storage: sem acentos, espaços ou barras. */
export function nomeSeguro(nome: string): string {
  const limpo = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
  return (limpo || 'relatorio.pdf').slice(-80)
}

/** Anexos do relatório: PDF (Storage privado, abre por link temporário) ou link HTML. */
export function AnexosRelatorio({ relId, anexos, demo }: { relId: string; anexos: Anexo[]; demo: boolean }) {
  const [erro, setErro] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [pendente, iniciar] = useTransition()
  const linkRef = useRef<HTMLInputElement>(null)

  async function abrirPdf(caminho: string) {
    setErro(null)
    const janela = window.open('', '_blank') // aberta já no clique, para o navegador não bloquear
    const r = await linkPdf(caminho)
    if (r.ok && r.valor) { if (janela) { janela.opener = null; janela.location.href = r.valor } else window.location.assign(r.valor) }
    else { janela?.close(); setErro(r.ok ? 'Não deu para abrir o PDF.' : r.erro) }
  }

  async function enviarPdf(f: File) {
    setErro(null)
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) { setErro('Só dá para anexar PDF.'); return }
    if (f.size > LIMITE_MB * 1024 * 1024) { setErro(`O PDF passa de ${LIMITE_MB} MB.`); return }
    setEnviando(true)
    try {
      const caminho = `${relId}/${crypto.randomUUID()}-${nomeSeguro(f.name)}`
      const sb = supabaseNavegador()
      const { error } = await sb.storage.from('relatorios').upload(caminho, f, { contentType: 'application/pdf', upsert: false })
      if (error) { setErro('Não deu para enviar o PDF. Tente de novo.'); return }
      const r = await registrarPdf(relId, caminho, f.name)
      if (!r.ok) { await sb.storage.from('relatorios').remove([caminho]); setErro(r.erro) }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section>
      <h2 className="titulo-secao">Anexos<span className="contador">{anexos.length}</span></h2>
      {anexos.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {anexos.map((a) => (
            <li key={a.id} className="flex items-center gap-2.5 py-2 px-1">
              <FileText className="size-5 text-mut shrink-0" aria-hidden />
              <div className="min-w-0 mr-auto">
                <p className="text-[13.5px] text-fg2 truncate">{a.nome}</p>
                <p className="text-[12px] text-mut">
                  {a.tipo.toUpperCase()} · {a.origem === 'automacao' ? 'gerado pela automação' : 'anexado por você'} · {fmtDM(hojeSP(new Date(a.criado_em)))}
                </p>
              </div>
              {a.url ? (
                <a className="btn btn-sm" href={a.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" aria-hidden />Abrir</a>
              ) : a.storage_path ? (
                <button type="button" className="btn btn-sm" onClick={() => abrirPdf(a.storage_path!)}><ExternalLink className="size-4" aria-hidden />Abrir</button>
              ) : null}
              <button type="button" className={confirmar === a.id ? 'btn btn-sm btn-perigo' : 'icone-btn'} disabled={pendente}
                aria-label={confirmar === a.id ? 'Confirmar remoção do anexo' : `Remover ${a.nome}`}
                onClick={() => {
                  if (confirmar !== a.id) { setConfirmar(a.id); return }
                  iniciar(async () => { const r = await removerAnexo(a.id); setConfirmar(null); if (!r.ok) setErro(r.erro) })
                }}>
                <Trash2 className="size-4" aria-hidden />{confirmar === a.id && 'Remover'}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="vazio">Os PDFs e as páginas HTML que a automação do Claude gerar para este relatório aparecem aqui.</p>}

      <div className="flex flex-wrap items-center gap-2 mt-3">
        <label className={`btn btn-sm focus-within:ring-2 focus-within:ring-pri ${demo || enviando ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}
          title={demo ? 'No modo demonstração não há envio de arquivos.' : undefined}>
          <Paperclip className="size-4" aria-hidden />{enviando ? 'Enviando…' : 'Anexar PDF'}
          <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={demo || enviando}
            onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) void enviarPdf(f) }} />
        </label>
        <form className="flex flex-1 min-w-[min(100%,260px)] gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const url = linkRef.current?.value.trim() ?? ''
            if (!url) return
            setErro(null)
            iniciar(async () => {
              const r = await anexarLink(relId, { tipo: 'html', url })
              if (r.ok) { if (linkRef.current) linkRef.current.value = '' } else setErro(r.erro)
            })
          }}>
          <label htmlFor="ax-link" className="sr-only">Link do relatório em HTML</label>
          <input id="ax-link" ref={linkRef} type="url" inputMode="url" className="campo flex-1 min-w-0" placeholder="Link do relatório em HTML (https://…)" />
          <button className="btn btn-sm shrink-0" disabled={pendente}><Link2 className="size-4" aria-hidden />Adicionar</button>
        </form>
      </div>
      {erro && <p className="text-sm text-bad mt-2" role="alert">{erro}</p>}
    </section>
  )
}
