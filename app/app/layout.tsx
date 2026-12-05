import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import '@fontsource/fira-sans/400.css'
import '@fontsource/fira-sans/500.css'
import '@fontsource/fira-sans/600.css'
import '@fontsource/fira-sans/700.css'
import '@fontsource/fira-code/400.css'
import '@fontsource/fira-code/500.css'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Central', template: '%s · Central' },
  description: 'Central de Projetos do Arthur: demandas, retornos e relatórios.',
  applicationName: 'Central',
  appleWebApp: { capable: true, title: 'Central', statusBarStyle: 'black-translucent' },
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#191919' },
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
  ],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tema = (await cookies()).get('tema')?.value === 'light' ? 'light' : 'dark'
  return (
    <html lang="pt-BR" data-theme={tema}>
      <body className="min-h-dvh">{children}</body>
    </html>
  )
}
