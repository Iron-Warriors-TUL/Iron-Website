'use client'

import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { LOCALE_LABELS, LOCALES, localizeHref, splitLocale } from '@/lib/i18n/config'
import { useLocale, useT } from '@/components/site/i18n-provider'

/**
 * Przełącznik języka: ta sama podstrona w innym języku. Zwykły link zamiast next/link,
 * bo każdy język ma własny układ główny (<html lang>), więc i tak przeładowuje stronę.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useT()
  const current = useLocale()
  const { path } = splitLocale(usePathname() || '/')

  return (
    <ul aria-label={t('Wybór języka')} className={cn('flex items-center gap-1 font-heading text-[13px] font-semibold', className)}>
      {LOCALES.map((locale) => {
        const active = locale === current
        return (
          <li key={locale}>
            <a
              href={localizeHref(path, locale)}
              hrefLang={locale}
              lang={locale}
              aria-current={active ? 'true' : undefined}
              title={LOCALE_LABELS[locale].name}
              className={cn(
                'inline-flex h-8 min-w-8 items-center justify-center rounded-[3px] px-1.5 transition-colors',
                active ? 'bg-white/15 text-primary' : 'text-white/80 hover:text-primary',
              )}
            >
              {LOCALE_LABELS[locale].short}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
