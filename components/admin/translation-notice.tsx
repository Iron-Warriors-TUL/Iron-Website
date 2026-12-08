'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Languages } from 'lucide-react'

/**
 * Pasek nad treścią panelu: po dodaniu lub zmianie tekstów, które nie mają jeszcze
 * tłumaczenia, proponuje przegląd z sugestiami DeepL. Ukryty na stronach tłumaczeń.
 */
export function TranslationNotice({ count, href }: { count: number; href: string }) {
  const pathname = usePathname()
  if (count === 0 || pathname.startsWith(href.replace(/\/nowe$/, ''))) return null
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-md border border-sky-500/40 bg-sky-500/10 px-4 py-3 text-sm">
      <Languages className="size-4 shrink-0 text-sky-600 dark:text-sky-300" aria-hidden="true" />
      <span className="flex-1">
        Brakuje tłumaczeń: <strong>{count}</strong> (EN/DE). Strona pokazuje w tych miejscach tekst polski. Możesz je
        przetłumaczyć teraz: dostaniesz propozycje z DeepL do zatwierdzenia lub poprawienia.
      </span>
      <Link href={href} className="rounded-sm bg-primary px-3 py-1.5 font-semibold text-primary-foreground hover:opacity-90">
        Przetłumacz
      </Link>
    </div>
  )
}
