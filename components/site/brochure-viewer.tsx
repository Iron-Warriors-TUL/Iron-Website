'use client'

import { useT } from '@/components/site/i18n-provider'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react'
import { FillImage } from './smart-image'
import { Lightbox } from './lightbox'

type BrochureViewerProps = {
  /** Strony broszury w kolejności czytania (okładka pierwsza). */
  pages: string[]
  title: string
}

const arrowClass =
  'flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-heading text-heading transition-colors hover:border-primary hover:bg-primary hover:text-white disabled:pointer-events-none disabled:opacity-30'

/**
 * Broszura jako pasek stron do przewijania (na telefonie jedna strona, na komputerze trzy
 * obok siebie, jak rozłożona ulotka). Klik w stronę otwiera ją w powiększeniu. Strony są
 * obrazami, więc nie potrzeba przeglądarki PDF ani dodatkowych bibliotek.
 */
export function BrochureViewer({ pages, title }: BrochureViewerProps) {
  const t = useT()
  const stripRef = useRef<HTMLOListElement>(null)
  const [zoomed, setZoomed] = useState<number | null>(null)
  const [edges, setEdges] = useState({ start: true, end: false })

  const updateEdges = useCallback(() => {
    const strip = stripRef.current
    if (!strip) return
    setEdges({
      start: strip.scrollLeft <= 4,
      end: strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4,
    })
  }, [])

  useEffect(() => {
    updateEdges()
    window.addEventListener('resize', updateEdges)
    return () => window.removeEventListener('resize', updateEdges)
  }, [updateEdges])

  const scrollByPage = (direction: 1 | -1) => {
    const strip = stripRef.current
    const page = strip?.querySelector<HTMLElement>('li')
    if (!strip || !page) return
    const gap = parseFloat(getComputedStyle(strip).columnGap) || 0
    strip.scrollBy({ left: direction * (page.offsetWidth + gap), behavior: 'smooth' })
  }

  if (pages.length === 0) return null

  return (
    <div className="w-full" role="region" aria-roledescription="broszura" aria-label={title}>
      <ol
        ref={stripRef}
        onScroll={updateEdges}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]"
      >
        {pages.map((src, index) => (
          <li
            key={src}
            className="w-[78%] shrink-0 snap-start sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)]"
          >
            <button
              type="button"
              onClick={() => setZoomed(index)}
              aria-label={`${title} – strona ${index + 1} z ${pages.length}, powiększ`}
              className="group relative block aspect-[1134/2382] w-full cursor-zoom-in overflow-hidden rounded-[6px] bg-[#191e44] shadow-[0_4px_18px_rgba(0,0,0,0.25)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <FillImage
                src={src}
                alt=""
                sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 80vw"
                className="object-contain"
              />
              <span
                aria-hidden="true"
                className="absolute right-2 top-2 flex size-9 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                <Expand className="size-4" />
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex items-center justify-center gap-4">
        <button type="button" onClick={() => scrollByPage(-1)} disabled={edges.start} aria-label={t('Poprzednia strona')} className={arrowClass}>
          <ChevronLeft className="size-6" aria-hidden="true" />
        </button>
        <p className="text-sm text-[#868990]">{t('Kliknij stronę, aby ją powiększyć')}</p>
        <button type="button" onClick={() => scrollByPage(1)} disabled={edges.end} aria-label={t('Następna strona')} className={arrowClass}>
          <ChevronRight className="size-6" aria-hidden="true" />
        </button>
      </div>

      <Lightbox images={pages} alt={title} index={zoomed} onIndexChange={setZoomed} />
    </div>
  )
}

