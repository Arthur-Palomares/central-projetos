'use client'

import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

export function ThemeToggle({ className }: { className?: string }) {
  const [tema, setTema] = useState<'dark' | 'light'>('dark')
  useEffect(() => {
    setTema(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
  }, [])
  function trocar() {
    const novo = tema === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = novo
    document.cookie = `tema=${novo}; path=/; max-age=31536000; samesite=lax`
    setTema(novo)
  }
  return (
    <button type="button" onClick={trocar} className={className ?? 'icone-btn'}
      aria-label={tema === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'} title={tema === 'dark' ? 'Tema claro' : 'Tema escuro'}>
      {tema === 'dark' ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}
    </button>
  )
}
