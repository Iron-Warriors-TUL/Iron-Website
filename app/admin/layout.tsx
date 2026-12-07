import type { Metadata } from 'next'
import '../globals.css'
import { exo } from '@/lib/fonts'

export const metadata: Metadata = {
  title: { default: 'Panel – Iron Warriors', template: '%s – Iron Warriors' },
  robots: { index: false, follow: false, nocache: true },
  icons: { icon: '/images/logo-iron-warriors-svg.svg' },
}

export const dynamic = 'force-dynamic'

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl" className={exo.variable}>
      <body className="antialiased">
        <div className="min-h-dvh bg-background">{children}</div>
      </body>
    </html>
  )
}
