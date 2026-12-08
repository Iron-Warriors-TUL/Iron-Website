'use client'

import { useEffect, useLayoutEffect } from 'react'
import { usePathname } from 'next/navigation'

/**
 * Animuje wejście strony przy każdej zmianie trasy. Elementy z data-reveal odsłania sam CSS
 * (animation-timeline: view() w app/globals.css), bez zmian w DOM przed hydratacją Reacta.
 */
export function PageMotion({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  // Każda podstrona (także po „Wstecz”/„Dalej” i odświeżeniu) startuje od góry,
  // żeby animacje przy przewijaniu i liczniki odpalały się od nowa.
  // Wyjątek: adres z kotwicą (#sekcja) przewija do wskazanego miejsca.
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  }, [])
  useLayoutEffect(() => {
    if (window.location.hash) return
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  // Adres z kotwicą otwarty od zera (link z innej strony, odświeżenie): przeglądarka
  // przewija, zanim treść i ekran ładowania się ułożą, więc przewijamy jeszcze raz.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (!id) return
    const scroll = () => document.getElementById(id)?.scrollIntoView({ block: 'start' })
    const frame = requestAnimationFrame(scroll)
    window.addEventListener('load', scroll, { once: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('load', scroll)
    }
  }, [pathname])

  return (
    <div key={pathname} className="iw-page">
      {children}
    </div>
  )
}
