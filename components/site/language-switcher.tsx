'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Check, ChevronDown, Globe } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LOCALE_LABELS, LOCALES, localizeHref, splitLocale, type Locale } from '@/lib/i18n/config'
import { useLocale, useT } from '@/components/site/i18n-provider'

/** Flaga języka (public/flags). Angielski = flaga brytyjska (en-GB). */
const FLAGS: Record<Locale, string> = { pl: '/flags/pl.svg', en: '/flags/gb.svg', de: '/flags/de.svg' }

function Flag({ locale }: { locale: Locale }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- mała ikona SVG, bez optymalizacji
    <img
      src={FLAGS[locale]}
      alt=""
      width={20}
      height={15}
      className="h-[15px] w-5 shrink-0 rounded-[2px] object-cover ring-1 ring-white/20"
    />
  )
}

/**
 * Wybór języka: ikona globusa z bieżącym językiem, po kliknięciu menu z flagami.
 * Osobne od menu głównego (także na telefonie). Zwykłe linki zamiast next/link,
 * bo każdy język ma własny układ główny (<html lang>), więc i tak przeładowuje stronę.
 */
export function LanguageSwitcher({ className, align = 'right' }: { className?: string; align?: 'left' | 'right' }) {
  const t = useT()
  const current = useLocale()
  const { path } = splitLocale(usePathname() || '/')
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t('Zmień język')}: ${LOCALE_LABELS[current].name}`}
        className={cn(
          'flex h-10 items-center gap-1 rounded-[3px] px-1.5 font-heading text-[13px] font-semibold text-white transition-colors hover:text-primary',
          open && 'text-primary',
        )}
      >
        <Globe className="size-5" aria-hidden="true" />
        <span aria-hidden="true">{LOCALE_LABELS[current].short}</span>
        <ChevronDown className={cn('size-3.5 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        <ul
          id={menuId}
          aria-label={t('Wybór języka')}
          className={cn(
            'absolute top-full z-[110] mt-2 min-w-[170px] overflow-hidden rounded-[4px] border-t-4 border-primary bg-header py-1 shadow-xl',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {LOCALES.map((locale) => {
            const active = locale === current
            return (
              <li key={locale}>
                <a
                  href={localizeHref(path, locale)}
                  hrefLang={locale}
                  lang={locale}
                  aria-current={active ? 'true' : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-4 py-2.5 font-heading text-sm transition-colors hover:bg-white/10',
                    active ? 'text-primary' : 'text-white/85 hover:text-primary',
                  )}
                >
                  <Flag locale={locale} />
                  <span className="w-6 font-semibold">{LOCALE_LABELS[locale].short}</span>
                  <span className="flex-1">{LOCALE_LABELS[locale].name}</span>
                  {active && <Check className="size-4" aria-hidden="true" />}
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
