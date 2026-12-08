'use client'

import { useT } from '@/components/site/i18n-provider'
import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Lightbox } from './lightbox'
import { FillImage } from './smart-image'

export type CarouselProps = {
  images: string[]
  alt: string
  effect?: 'fade' | 'slide'
  autoplay?: boolean
  autoplaySpeed?: number
  className?: string
  imageClassName?: string
  sizes?: string
  showArrows?: boolean
  showDots?: boolean
  forceControls?: boolean
  priority?: boolean
  /** Klik w zdjęcie otwiera powiększony podgląd (domyślnie włączone). */
  zoomable?: boolean
}

/** Karuzela w stylu Elementor/Swiper: fade lub slide, autoplay 5 s, strzałki i kropki. */
export function Carousel({
  images,
  alt,
  effect = 'fade',
  autoplay = true,
  autoplaySpeed = 5000,
  className,
  imageClassName = 'aspect-video',
  sizes = '(min-width: 1024px) 652px, 100vw',
  showArrows = true,
  showDots = true,
  forceControls = false,
  priority = false,
  zoomable = true,
}: CarouselProps) {
  const t = useT()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [zoomed, setZoomed] = useState<number | null>(null)
  // Slajdy, których obraz jest już w DOM. Na start tylko bieżący i sąsiedzi: w trybie
  // fade wszystkie slajdy leżą w widoku, więc lazy-loading nie wstrzymałby pobierania
  // całej galerii naraz. Raz wczytany slajd zostaje, żeby nie migał przy powrocie.
  const [mounted, setMounted] = useState<ReadonlySet<number>>(() => new Set([0, 1, images.length - 1]))
  const count = images.length

  if (count > 0) {
    const near = [index, (index + 1) % count, (index - 1 + count) % count]
    if (!near.every((i) => mounted.has(i))) setMounted(new Set([...mounted, ...near]))
  }

  const goTo = useCallback(
    (next: number) => {
      if (count === 0) return
      setIndex(((next % count) + count) % count)
    },
    [count],
  )

  useEffect(() => {
    if (!autoplay || paused || zoomed !== null || count < 2) return
    const id = window.setInterval(() => setIndex((current) => (current + 1) % count), autoplaySpeed)
    return () => window.clearInterval(id)
  }, [autoplay, paused, zoomed, count, autoplaySpeed])

  if (count === 0) return null

  return (
    <div
      data-reveal
      className={cn('relative w-full select-none', className)}
      role="region"
      aria-roledescription="karuzela"
      aria-label={alt}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false)
      }}
    >
      <div className={cn('relative overflow-hidden bg-neutral-100', imageClassName)}>
        {images.map((src, slideIndex) => {
          const active = slideIndex === index
          return (
            <div
              key={`${src}-${slideIndex}`}
              className={cn(
                'absolute inset-0',
                effect === 'fade'
                  ? 'transition-opacity duration-1000 ease-in-out'
                  : 'transition-transform duration-1000 ease-in-out',
                active ? 'z-10' : 'z-0',
              )}
              style={
                effect === 'slide'
                  ? { transform: `translateX(${(slideIndex - index) * 100}%)` }
                  : { opacity: active ? 1 : 0 }
              }
              aria-hidden={!active}
            >
              {mounted.has(slideIndex) && (
                <FillImage
                  src={src}
                  alt={active ? `${alt} – zdjęcie ${slideIndex + 1} z ${count}` : ''}
                  sizes={sizes}
                  priority={priority && slideIndex === 0}
                />
              )}
            </div>
          )
        })}

        {zoomable && (
          <button
            type="button"
            onClick={() => setZoomed(index)}
            aria-label={`Powiększ zdjęcie ${index + 1} z ${count}`}
            className="group absolute inset-0 z-[15] cursor-zoom-in focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          >
            <span className="absolute bottom-2.5 right-2.5 flex size-8 items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <Expand className="size-4" aria-hidden="true" />
            </span>
          </button>
        )}

        {showArrows && (count > 1 || forceControls) && (
          <>
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              aria-label={t('Poprzednie zdjęcie')}
              className="absolute left-2.5 top-1/2 z-20 flex size-[25px] -translate-y-1/2 items-center justify-center text-[#ededed]/90 drop-shadow transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <ChevronLeft className="size-[25px]" strokeWidth={2.25} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              aria-label={t('Następne zdjęcie')}
              className="absolute right-2.5 top-1/2 z-20 flex size-[25px] -translate-y-1/2 items-center justify-center text-[#ededed]/90 drop-shadow transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <ChevronRight className="size-[25px]" strokeWidth={2.25} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {showDots && (count > 1 || forceControls) && (
        <div className="flex h-[30px] items-center justify-center gap-3" role="tablist" aria-label={`Wybierz zdjęcie: ${alt}`}>
          {images.map((src, dotIndex) => (
            <button
              key={`dot-${src}-${dotIndex}`}
              type="button"
              role="tab"
              aria-selected={dotIndex === index}
              aria-label={`Zdjęcie ${dotIndex + 1}`}
              onClick={() => goTo(dotIndex)}
              className={cn(
                'size-1.5 rounded-full transition-all duration-300',
                dotIndex === index ? 'scale-100 bg-black' : 'bg-black/30 hover:bg-black/60',
              )}
            />
          ))}
        </div>
      )}

      {zoomable && (
        <Lightbox
          images={images}
          alt={alt}
          index={zoomed}
          onIndexChange={(next) => {
            setZoomed(next)
            if (next !== null) goTo(next)
          }}
        />
      )}
    </div>
  )
}
