'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

/**
 * Animuje wejście strony przy każdej zmianie trasy i odsłania elementy
 * oznaczone data-reveal w miarę przewijania.
 */
export function PageMotion({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const rootRef = useRef<HTMLDivElement>(null)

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

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    root.classList.add('iw-reveal-ready')

    if (!('IntersectionObserver' in window)) {
      root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((item) => item.classList.add('is-visible'))
      return () => root.classList.remove('iw-reveal-ready')
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        })
      },
      { rootMargin: '0px 0px -40px 0px', threshold: 0.05 },
    )

    // Treść może dojść już po tym efekcie (strumieniowanie, Suspense, dane
    // z klienta). Bez ponownego skanu takie elementy zostałyby na opacity 0.
    const watched = new WeakSet<Element>()
    let index = 0
    const scan = () => {
      root.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-visible)').forEach((item) => {
        if (watched.has(item)) return
        watched.add(item)
        item.style.transitionDelay = `${Math.min(index++ % 6, 5) * 45}ms`
        observer.observe(item)
      })
    }
    scan()
    const mutations = new MutationObserver(scan)
    mutations.observe(root, { childList: true, subtree: true })

    return () => {
      mutations.disconnect()
      observer.disconnect()
      root.classList.remove('iw-reveal-ready')
    }
  }, [pathname])

  return (
    <div key={pathname} ref={rootRef} className="iw-page">
      {children}
    </div>
  )
}
