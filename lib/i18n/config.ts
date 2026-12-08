/*
 * Wersje językowe strony publicznej. Treści powstają po polsku w CMS; pozostałe języki
 * są tłumaczone automatycznie (lib/i18n/translate.ts) i można je poprawić w panelu
 * (Tłumaczenia). Polski jest pod adresami bez prefiksu (/bolidy), pozostałe języki
 * pod /en/…, /de/… (next.config.mjs przepisuje adresy polskie na /pl/…).
 *
 * Plik bez zależności serwerowych: używają go też komponenty klienckie i proxy.
 */

export const DEFAULT_LOCALE = 'pl'

/** Kolejność = kolejność w przełączniku języka. Usunięcie języka z listy wyłącza jego adresy. */
export const LOCALES = ['pl', 'en', 'de'] as const

export type Locale = (typeof LOCALES)[number]

/** Języki tłumaczone automatycznie (wszystkie poza polskim). */
export const TRANSLATED_LOCALES = LOCALES.filter((l) => l !== DEFAULT_LOCALE) as Exclude<Locale, 'pl'>[]

export const LOCALE_LABELS: Record<Locale, { short: string; name: string; og: string; intl: string }> = {
  pl: { short: 'PL', name: 'Polski', og: 'pl_PL', intl: 'pl-PL' },
  en: { short: 'EN', name: 'English', og: 'en_GB', intl: 'en-GB' },
  de: { short: 'DE', name: 'Deutsch', og: 'de_DE', intl: 'de-DE' },
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value)
}

/** Ostatni człon ścieżki z kropką to plik (obraz, PDF), nie podstrona. */
const FILE_PATH = /\/[^/?#]*\.[a-z0-9]{2,5}(?:[?#].*)?$/i

/** Ścieżki, których język nie dotyczy: panel, API, pliki statyczne. */
function isLocaleIndependent(path: string): boolean {
  return /^\/(?:admin|login|api|_next|images|docs|uploads|flags)(?:[/?#]|$)/.test(path) || FILE_PATH.test(path)
}

/** Rozdziela adres na język i ścieżkę bez prefiksu języka. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const match = /^\/([a-z]{2})(?=\/|$|\?|#)(.*)$/.exec(pathname)
  if (match && isLocale(match[1]) && match[1] !== DEFAULT_LOCALE) {
    return { locale: match[1], path: match[2] || '/' }
  }
  return { locale: DEFAULT_LOCALE, path: pathname || '/' }
}

/**
 * Link wewnętrzny w wersji danego języka: `/bolidy` → `/en/bolidy`. Linki zewnętrzne,
 * kotwice, pliki i ścieżki panelu zostają bez zmian, tak samo jak wszystko po polsku.
 */
export function localizeHref(href: string, locale: Locale): string {
  if (!href.startsWith('/') || href.startsWith('//')) return href
  const { path } = splitLocale(href)
  if (locale === DEFAULT_LOCALE || isLocaleIndependent(path)) return path
  if (path === '/') return `/${locale}`
  if (/^\/[?#]/.test(path)) return `/${locale}${path.slice(1)}`
  return `/${locale}${path}`
}
