'use client'

import { useEffect, useRef } from 'react'

/**
 * Zapisuje wysokość stopki w zmiennej CSS `--footer-h` na <html>. Sekcja „Dołącz do nas”
 * (JoinCta) używa jej, żeby po przewinięciu do końca strony film i stopka razem
 * wypełniały ekran pod navbarem.
 */
export function FooterHeightVar() {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const footer = ref.current?.closest('footer')
    if (!footer) return
    const root = document.documentElement
    const update = () => root.style.setProperty('--footer-h', `${footer.offsetHeight}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(footer)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--footer-h')
    }
  }, [])

  return <span ref={ref} hidden />
}
