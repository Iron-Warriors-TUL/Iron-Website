import type { Metadata } from 'next'
import './globals.css'
import { exo } from '@/lib/fonts'

export const metadata: Metadata = {
  title: 'Nie znaleziono strony – Iron Warriors',
  robots: { index: false },
}

/**
 * 404 dla adresów, które nie pasują do żadnej trasy (np. /a/b/c). Strona publiczna ma
 * osobny układ dla każdego języka (app/[lang]), a panel własny, więc nie ma wspólnego
 * układu, z którego dałoby się zbudować tę stronę.
 */
export default function GlobalNotFound() {
  return (
    <html lang="pl" className={exo.variable}>
      <body className="antialiased">
        <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-primary">Błąd 404 · Error 404</p>
          <h1 className="text-balance text-4xl font-bold md:text-6xl">Nie znaleziono strony</h1>
          <p className="max-w-md text-muted-foreground">Page not found · Seite nicht gefunden</p>
          {/* Zwykły link: ta strona nie ma układu z kontekstem języka. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/"
            className="rounded-sm bg-primary px-6 py-3 text-sm font-bold uppercase tracking-wide text-primary-foreground transition-opacity hover:opacity-90"
          >
            Wróć na stronę główną
          </a>
        </main>
      </body>
    </html>
  )
}
