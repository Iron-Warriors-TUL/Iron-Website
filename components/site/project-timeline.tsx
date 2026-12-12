'use client'

import { useT } from '@/components/site/i18n-provider'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export type TimelineYear = { id: string; label: string }

/** Odległość od góry okna (nagłówek 100 px + zapas), od której rok uznajemy za bieżący. */
const ACTIVE_OFFSET = 200

/**
 * Oś czasu z latami projektów: na komputerze pionowa kolumna obok listy, na telefonie
 * „kompas” pod nagłówkiem (wybrany rok na środku, sąsiednie lata zanikają ku krawędziom).
 * Przyklejona przy przewijaniu, podświetla rok widoczny na ekranie, a klik przewija do
 * pierwszego projektu z danego roku.
 */
export function ProjectTimeline({ years }: { years: TimelineYear[] }) {
  const t = useT()
  const [active, setActive] = useState(years[0]?.id ?? '')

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

  return (
    <nav
      aria-label={t('Lata realizacji projektów')}
      className="sticky top-[100px] z-20 -mx-[10px] mb-6 border-b border-[#e3e5e8] bg-white/95 backdrop-blur-sm lg:top-[130px] lg:mx-0 lg:mb-0 lg:self-start lg:border-0 lg:bg-transparent lg:backdrop-blur-none"
    >
      <MobileCompass years={years} active={active} />
      <ol className="relative hidden flex-col lg:flex">
        {/* Pionowa linia osi czasu (tylko na komputerze). */}
        <span aria-hidden="true" className="absolute bottom-[14px] left-[7px] top-[14px] w-[2px] bg-[#d9d9d9]" />
        {years.map((year) => {
          const isActive = year.id === active
          return (
            <li key={year.id}>
              <a
                href={`#${year.id}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={(event) => {
                  if (scrollToYear(year.id)) event.preventDefault()
                }}
                className={cn(
                  'group relative flex items-center gap-3 whitespace-nowrap py-[7px] text-[15px] font-semibold transition-colors',
                  isActive ? 'text-primary' : 'text-heading hover:text-primary',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative z-10 size-4 shrink-0 rounded-full border-2 transition-colors',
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

/** Przewija stronę do pierwszego projektu z danego roku, bez nowego wpisu w historii. */
function scrollToYear(id: string) {
  const target = document.getElementById(id)
  if (!target) return false
  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  history.replaceState(history.state, '', `#${id}`)
  return true
}

/** Liczba od roku w etykiecie („2024–2025” → 2024), do ułożenia osi chronologicznie. */
const yearNumber = (label: string) => Number.parseInt(label, 10) || 0

/**
 * Telefon i tablet: „kompas”. Linia z podziałkami u góry, pod każdym znacznikiem rok.
 * Wybrany rok stoi na środku (pomarańczowe kółko na linii), a sąsiednie lata maleją
 * i zanikają ku krawędziom. Przesunięcie palcem po osi przewija stronę do roku, a
 * przewijanie strony przesuwa oś. Lata od lewej: od najstarszego do najnowszego.
 */
function MobileCompass({ years, active }: { years: TimelineYear[]; active: string }) {
  const t = useT()
  const trackRef = useRef<HTMLDivElement>(null)
  /** Rok, do którego strona właśnie jedzie po swipe/kliknięciu: po drodze oś się nie cofa. */
  const pending = useRef<string | null>(null)
  /** Oś przesuwana z kodu (nie palcem): wtedy nie przewijamy strony. */
  const programmatic = useRef(false)
  const ordered = [...years].sort((a, b) => yearNumber(a.label) - yearNumber(b.label))
  const longest = Math.max(...ordered.map((year) => year.label.length))
  // Zakresy lat („2024–2025”) potrzebują szerszego miejsca i mniejszego powiększenia.
  const itemWidth = longest > 4 ? 124 : 92
  const maxScale = longest > 4 ? 1.3 : 1.6

  // Rozmiar i przezroczystość lat zależą od odległości od środka osi.
  const paint = () => {
    const track = trackRef.current
    if (!track) return
    const center = track.scrollLeft + track.clientWidth / 2
    track.querySelectorAll<HTMLElement>('[data-year]').forEach((item) => {
      const d = Math.abs(item.offsetLeft + item.offsetWidth / 2 - center) / item.offsetWidth
      const label = item.querySelector<HTMLElement>('[data-label]')
      if (!label) return
      const scale = maxScale - Math.min(d, 1) * (maxScale - 1) - Math.max(0, Math.min(d, 2) - 1) * 0.12
      label.style.transform = `scale(${scale})`
      label.style.opacity = String(Math.max(0, 1 - d * 0.38))
      label.classList.toggle('text-primary', d < 0.5)
      label.classList.toggle('font-extrabold', d < 0.5)
    })
  }

  const centerOn = (id: string, behavior: ScrollBehavior) => {
    const track = trackRef.current
    const item = track?.querySelector<HTMLElement>(`[data-year="${id}"]`)
    if (!track || !item) return
    const left = item.offsetLeft + item.offsetWidth / 2 - track.clientWidth / 2
    if (Math.abs(track.scrollLeft - left) < 1) return
    programmatic.current = true
    track.scrollTo({ left, behavior })
  }

  // Strona przewinięta → oś pokazuje bieżący rok na środku.
  useEffect(() => {
    if (pending.current) {
      if (pending.current !== active) return
      pending.current = null
    }
    centerOn(active, 'smooth')
  }, [active])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    centerOn(active, 'instant')
    paint()
    let frame = 0
    let settle = 0
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0
        paint()
      })
      window.clearTimeout(settle)
      // Koniec przesuwania osi: najbliższy środka rok staje się wybranym.
      settle = window.setTimeout(() => {
        if (programmatic.current) {
          programmatic.current = false
          return
        }
        const center = track.scrollLeft + track.clientWidth / 2
        let best: HTMLElement | null = null
        let bestDistance = Infinity
        track.querySelectorAll<HTMLElement>('[data-year]').forEach((item) => {
          const d = Math.abs(item.offsetLeft + item.offsetWidth / 2 - center)
          if (d < bestDistance) {
            bestDistance = d
            best = item
          }
        })
        const id = (best as HTMLElement | null)?.dataset.year
        if (id && scrollToYear(id)) {
          pending.current = id
          window.setTimeout(() => {
            pending.current = null
          }, 1500)
        }
      }, 150)
    }
    const onResize = () => {
      centerOn(active, 'instant')
      paint()
    }
    track.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    return () => {
      track.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      if (frame) cancelAnimationFrame(frame)
      window.clearTimeout(settle)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [years])

  const pad = `calc(50% - ${itemWidth / 2}px)`
  return (
    <div className="relative h-[74px] overflow-hidden lg:hidden">
      {/* Linia osi, zanikająca ku krawędziom. */}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-5 h-[2px] -translate-y-1/2 bg-[linear-gradient(90deg,transparent,#d9d9d9_22%,#d9d9d9_78%,transparent)]"
      />
      {/* Znacznik wybranego roku. */}
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-5 z-10 size-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_0_4px_#fff]"
      />
      <div
        ref={trackRef}
        className="relative flex h-full snap-x snap-mandatory overflow-x-auto [mask-image:linear-gradient(90deg,transparent,#000_18%,#000_82%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <span aria-hidden="true" className="shrink-0" style={{ flexBasis: pad }} />
        {ordered.map((year, index) => (
          <a
            key={year.id}
            href={`#${year.id}`}
            data-year={year.id}
            aria-current={year.id === active ? 'true' : undefined}
            aria-label={`${t('Lata realizacji projektów')}: ${year.label}`}
            onClick={(event) => {
              if (!scrollToYear(year.id)) return
              event.preventDefault()
              pending.current = year.id
              centerOn(year.id, 'smooth')
              window.setTimeout(() => {
                pending.current = null
              }, 1500)
            }}
            className="relative flex shrink-0 snap-center items-end justify-center pb-[11px] [-webkit-tap-highlight-color:transparent]"
            style={{ flexBasis: itemWidth }}
          >
            {/* Znacznik roku na linii i drobna podziałka między latami. */}
            <span aria-hidden="true" className="absolute left-1/2 top-5 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#b5b8bd]" />
            {index < ordered.length - 1 && (
              <span aria-hidden="true" className="absolute -right-px top-5 h-1.5 w-px -translate-y-1/2 bg-[#d9d9d9]" />
            )}
            <span
              data-label
              className="origin-bottom whitespace-nowrap text-sm font-semibold text-foreground will-change-transform"
            >
              {year.label}
            </span>
          </a>
        ))}
        <span aria-hidden="true" className="shrink-0" style={{ flexBasis: pad }} />
      </div>
    </div>
  )
}
