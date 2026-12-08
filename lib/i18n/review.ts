import 'server-only'
import { cache } from 'react'
import { inArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import { translations } from '@/lib/db/schema'
import { TRANSLATED_LOCALES, type Locale } from '@/lib/i18n/config'
import { sourceHash } from '@/lib/i18n/hash'
import { collectSources, getProvider, knownTemplated } from '@/lib/i18n/translate'
import { translateConsistently } from '@/lib/i18n/consistency'

/*
 * Przegląd nowych tekstów w panelu: które polskie teksty strony nie mają jeszcze
 * tłumaczenia i jakie tłumaczenie proponuje usługa (DeepL). Propozycje nie trafiają
 * do bazy, dopóki redaktor ich nie zatwierdzi (zapis jako tłumaczenie ręczne).
 */

export type TranslatedLocale = (typeof TRANSLATED_LOCALES)[number]
export type MissingText = { source: string; locales: TranslatedLocale[] }

/** Teksty bez tłumaczenia na co najmniej jeden język (raz na żądanie). */
export const getMissingTexts = cache(async (): Promise<MissingText[]> => {
  const sources = await collectSources()
  const hashes = sources.map(sourceHash)
  const have = new Map<string, Set<string>>()
  for (let i = 0; i < hashes.length; i += 1000) {
    const rows = await db
      .select({ hash: translations.sourceHash, locale: translations.locale })
      .from(translations)
      .where(inArray(translations.sourceHash, hashes.slice(i, i + 1000)))
    for (const row of rows) {
      if (!have.has(row.hash)) have.set(row.hash, new Set())
      have.get(row.hash)!.add(row.locale)
    }
  }
  const out: MissingText[] = []
  sources.forEach((source, index) => {
    const locales = TRANSLATED_LOCALES.filter((locale) => !have.get(hashes[index])?.has(locale))
    if (locales.length > 0) out.push({ source, locales })
  })
  return out
})

/** Ile tłumaczeń brakuje (tekst × język) — licznik w menu panelu. */
export async function countMissingTranslations(): Promise<number> {
  try {
    return (await getMissingTexts()).reduce((sum, item) => sum + item.locales.length, 0)
  } catch {
    return 0
  }
}

/*
 * Propozycje zapamiętane w pamięci procesu: odświeżenie strony przeglądu nie wysyła
 * tych samych tekstów do usługi drugi raz (i nie zużywa limitu znaków).
 */
const SUGGESTION_CACHE_LIMIT = 2000
const suggestionCache = new Map<string, string>()

function remember(key: string, value: string) {
  if (suggestionCache.size >= SUGGESTION_CACHE_LIMIT) {
    const oldest = suggestionCache.keys().next().value
    if (oldest !== undefined) suggestionCache.delete(oldest)
  }
  suggestionCache.set(key, value)
}

export type Suggestions = { provider: string | null; byLocale: Partial<Record<Locale, Map<string, string>>>; error?: string }

/** Propozycje tłumaczeń dla podanych tekstów. Bez klucza usługi: brak propozycji. */
export async function suggestTranslations(items: MissingText[]): Promise<Suggestions> {
  const provider = getProvider()
  const result: Suggestions = { provider: provider?.name ?? null, byLocale: {} }
  if (!provider) return result

  for (const locale of TRANSLATED_LOCALES) {
    const map = new Map<string, string>()
    result.byLocale[locale] = map
    const todo: string[] = []
    for (const item of items) {
      if (!item.locales.includes(locale)) continue
      const cached = suggestionCache.get(`${locale}:${sourceHash(item.source)}`)
      if (cached !== undefined) map.set(item.source, cached)
      else todo.push(item.source)
    }
    const known = todo.length > 0 ? await knownTemplated(locale) : []
    for (let i = 0; i < todo.length; i += 50) {
      const batch = todo.slice(i, i + 50)
      try {
        const out = await translateConsistently(batch, locale, (list) => provider.translate(list, locale), known)
        batch.forEach((source, index) => {
          map.set(source, out[index])
          remember(`${locale}:${sourceHash(source)}`, out[index])
        })
      } catch (error) {
        result.error = error instanceof Error ? error.message : String(error)
        return result
      }
    }
  }
  return result
}
