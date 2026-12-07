'use client'

import { Moon, Sun } from 'lucide-react'
import { useSyncExternalStore } from 'react'

type Tema = 'dark' | 'light'

/** O tema vive no atributo data-theme do <html>; o botão só lê e troca. */
function assinar(avisar: () => void) {
  const o = new MutationObserver(avisar)
  o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => o.disconnect()
}
const temaAtual = (): Tema => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
const temaServidor = (): Tema => 'dark'

export function ThemeToggle({ className }: { className?: string }) {
  const tema = useSyncExternalStore(assinar, temaAtual, temaServidor)
  function trocar() {
    const novo = tema === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = novo
    document.cookie = `tema=${novo}; path=/; max-age=31536000; samesite=lax`
  }
  return (
    <button type="button" onClick={trocar} className={className ?? 'icone-btn'}
      aria-label={tema === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'} title={tema === 'dark' ? 'Tema claro' : 'Tema escuro'}>
      {tema === 'dark' ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}
    </button>
  )
}
