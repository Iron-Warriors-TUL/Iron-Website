'use client'

import { useT } from '@/components/site/i18n-provider'
import { useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { FillImage } from './smart-image'

type LightboxProps = {
  images: string[]
  alt: string
  /** Indeks otwartego zdjęcia albo null, gdy podgląd jest zamknięty. */
  index: number | null
  onIndexChange: (index: number | null) => void
}

const controlClass =
  'flex size-11 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'

/**
 * Powiększony podgląd zdjęcia na cały ekran. Oparty o natywny <dialog> (blokada fokusu
 * i Escape bez dodatkowych bibliotek). Strzałki ← → przełączają zdjęcia, klik w tło
 * zamyka podgląd.
 */
export function Lightbox({ images, alt, index, onIndexChange }: LightboxProps) {
  const t = useT()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const open = index !== null
  const count = images.length

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
    // Bez przewijania strony pod podglądem.
    document.documentElement.style.overflow = open ? 'hidden' : ''
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [open])

  useEffect(() => {
    if (!open || count < 2) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') onIndexChange(((index ?? 0) - 1 + count) % count)
      if (event.key === 'ArrowRight') onIndexChange(((index ?? 0) + 1) % count)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, index, count, onIndexChange])

  const go = (step: number) => onIndexChange((((index ?? 0) + step) % count + count) % count)

  return (
    <dialog
      ref={dialogRef}
      aria-label={`${alt} – podgląd zdjęcia`}
      onClose={() => onIndexChange(null)}
      onClick={(event) => {
        // Klik w tło (poza zdjęciem i przyciskami) zamyka podgląd.
        if (event.target === event.currentTarget || (event.target as HTMLElement).dataset.backdrop) onIndexChange(null)
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-black/90 p-0 text-white backdrop:bg-black/70"
    >
      {open && (
        <div data-backdrop="true" className="relative flex h-full w-full items-center justify-center p-4 sm:p-12">
          <div data-backdrop="true" className="relative h-full w-full">
            <FillImage
              key={images[index]}
              src={images[index]}
              alt={`${alt} – zdjęcie ${index + 1} z ${count}`}
              sizes="100vw"
              className="object-contain"
              priority
            />
          </div>

          <button type="button" onClick={() => onIndexChange(null)} aria-label={t('Zamknij podgląd')} className={`${controlClass} absolute right-3 top-3`}>
            <X className="size-6" aria-hidden="true" />
          </button>

          {count > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label={t('Poprzednie zdjęcie')} className={`${controlClass} absolute left-3 top-1/2 -translate-y-1/2`}>
                <ChevronLeft className="size-7" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label={t('Następne zdjęcie')} className={`${controlClass} absolute right-3 top-1/2 -translate-y-1/2`}>
                <ChevronRight className="size-7" aria-hidden="true" />
              </button>
              <p className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-sm">
                {index + 1} / {count}
              </p>
            </>
          )}
        </div>
      )}
    </dialog>
  )
}
