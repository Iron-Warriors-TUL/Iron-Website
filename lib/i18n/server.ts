import 'server-only'
import { createHash } from 'node:crypto'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { lang as rootLang } from 'next/root-params'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { translations } from '@/lib/db/schema'
import { cmsCache } from '@/lib/cms-cache'
import { DEFAULT_LOCALE, isLocale, localizeHref, LOCALES, type Locale } from '@/lib/i18n/config'
import { translateDeep } from '@/lib/i18n/strings'
import { makeT, UI_TEXTS, type UiDictionary, type UiText } from '@/lib/i18n/ui'

export function sourceHash(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

/*
 * Język bieżącej strony. Układ i strony w app/[lang] ustawiają go na początku renderowania
 * (initLocale), a komponenty i funkcje danych czytają przez getLocale, bez przekazywania
 * w propsach. React `cache` daje osobną wartość dla każdego żądania. Poza stroną
 * publiczną (panel, API) nikt go nie ustawia: wtedy polski, czyli dane bez tłumaczenia.
 */
const localeStore = cache((): { current: Locale } => ({ current: DEFAULT_LOCALE }))

/** Ustawia język żądania z parametru [lang]; zwraca go (nieznany język = 404). */
export async function initLocale(params: Promise<{ lang: string }> | { lang: string }): Promise<Locale> {
  const { lang } = await params
  if (!isLocale(lang)) notFound()
  localeStore().current = lang
  return lang
}

export async function getLocale(): Promise<Locale> {
  // Na stronie publicznej język daje parametr [lang] układu głównego (next/root-params);
  // w panelu i API go nie ma, wtedy wartość z initLocale albo domyślny polski.
  try {
    const value = await rootLang()
    if (isLocale(value)) return value
  } catch {
    // poza app/[lang]
  }
  return localeStore().current
}

const readTranslations = cmsCache(
  'translations',
  async (locale: string): Promise<[string, string][]> => {
    const rows = await db
      .select({ hash: translations.sourceHash, text: translations.text })
      .from(translations)
      .where(eq(translations.locale, locale))
    return rows.map((row) => [row.hash, row.text])
  },
  [],
)

/** Słownik akapitów danego języka: polski tekst → tłumaczenie (raz na żądanie). */
const getLookup = cache(async (locale: Locale) => {
  const map = new Map(await readTranslations(locale))
  return (unit: string) => map.get(sourceHash(unit))
})

/** Dane z bazy w języku bieżącej strony. Brakujące tłumaczenia = tekst polski. */
export async function localize<T>(value: T): Promise<T> {
  const locale = await getLocale()
  if (locale === DEFAULT_LOCALE) return value
  return translateDeep(value, await getLookup(locale))
}

/** Stałe napisy strony w danym języku (przekazywane też komponentom klienckim). */
export const getUiDictionary = cache(async (locale: Locale): Promise<UiDictionary> => {
  if (locale === DEFAULT_LOCALE) return {}
  const lookup = await getLookup(locale)
  const dictionary: UiDictionary = {}
  for (const text of UI_TEXTS) {
    const translated = lookup(text)
    if (translated) dictionary[text] = translated
  }
  return dictionary
})

/** Funkcja tłumacząca stałe napisy w komponentach serwerowych. */
export async function getT() {
  return makeT(await getUiDictionary(await getLocale()))
}

/**
 * Adres kanoniczny i wersje językowe podstrony (hreflang), żeby wyszukiwarki łączyły
 * /bolidy, /en/bolidy i /de/bolidy jako tę samą stronę. `path` bez prefiksu języka.
 */
export async function alternatesFor(path: string) {
  const locale = await getLocale()
  const languages: Record<string, string> = { 'x-default': path }
  for (const l of LOCALES) languages[l] = localizeHref(path, l)
  return { canonical: localizeHref(path, locale), languages }
}

/** Metadane podstrony: tytuł w języku strony i wersje językowe. */
export async function pageMetadata(title: UiText, path: string) {
  const t = await getT()
  return { title: t(title), alternates: await alternatesFor(path) }
}
