'use client'

import { useT } from '@/components/site/i18n-provider'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export type TimelineYear = { id: string; label: string }

/** Odległość od góry okna (nagłówek 100 px + zapas), od której rok uznajemy za bieżący. */
const ACTIVE_OFFSET = 200

/**
 * Oś czasu z latami projektów: na komputerze pionowa kolumna obok listy, na telefonie
 * pasek pod nagłówkiem. Przyklejona przy przewijaniu, podświetla rok widoczny na ekranie,
 * a klik przewija do pierwszego projektu z danego roku.
 */
export function ProjectTimeline({ years }: { years: TimelineYear[] }) {
  const t = useT()
  const [active, setActive] = useState(years[0]?.id ?? '')
  const listRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      let current = years[0]?.id ?? ''
      for (const year of years) {
        const el = document.getElementById(year.id)
        if (el && el.getBoundingClientRect().top - ACTIVE_OFFSET <= 0) current = year.id
      }
      // Na samym dole strony ostatni rok może nie dojechać do górnej krawędzi.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        const last = years[years.length - 1]
        const lastEl = last && document.getElementById(last.id)
        if (lastEl && lastEl.getBoundingClientRect().top < window.innerHeight) current = last.id
      }
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [years])

  // Na telefonie pasek przewija się w poziomie: bieżący rok zawsze ma być widoczny.
  useEffect(() => {
    const list = listRef.current
    const item = list?.querySelector<HTMLElement>(`[data-year="${active}"]`)
    if (!list || !item || list.scrollWidth <= list.clientWidth) return
    const left = item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2
    list.scrollTo({ left, behavior: 'smooth' })
  }, [active])

  return (
    <nav
      aria-label={t('Lata realizacji projektów')}
      className="sticky top-[100px] z-20 -mx-[10px] mb-6 border-b border-[#e3e5e8] bg-white/95 backdrop-blur-sm lg:top-[130px] lg:mx-0 lg:mb-0 lg:self-start lg:border-0 lg:bg-transparent lg:backdrop-blur-none"
    >
      <ol
        ref={listRef}
        className="flex gap-2 overflow-x-auto px-[10px] py-3 [scrollbar-width:none] lg:relative lg:flex-col lg:gap-0 lg:overflow-visible lg:px-0 lg:py-0"
      >
        {/* Pionowa linia osi czasu (tylko na komputerze). */}
        <span aria-hidden="true" className="absolute bottom-[14px] left-[7px] top-[14px] hidden w-[2px] bg-[#d9d9d9] lg:block" />
        {years.map((year) => {
          const isActive = year.id === active
          return (
            <li key={year.id} data-year={year.id} className="shrink-0">
              <a
                href={`#${year.id}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={(event) => {
                  const target = document.getElementById(year.id)
                  if (!target) return
                  event.preventDefault()
                  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  // Bez nowych wpisów w historii przy każdym kliknięciu.
                  history.replaceState(history.state, '', `#${year.id}`)
                }}
                className={cn(
                  'group flex items-center whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors',
                  'lg:relative lg:gap-3 lg:rounded-none lg:border-0 lg:px-0 lg:py-[7px] lg:text-[15px]',
                  isActive
                    ? 'border-primary bg-primary text-white lg:bg-transparent lg:text-primary'
                    : 'border-[#d9d9d9] bg-white text-heading hover:border-primary hover:text-primary lg:bg-transparent',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative z-10 hidden size-4 shrink-0 rounded-full border-2 transition-colors lg:block',
                    isActive ? 'border-primary bg-primary' : 'border-[#b5b8bd] bg-white group-hover:border-primary',
                  )}
                />
                {year.label}
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
