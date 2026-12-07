import 'server-only'
import { revalidateTag, unstable_cache, updateTag } from 'next/cache'
import { after } from 'next/server'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'

/** Tag wszystkich danych strony publicznej pobieranych z bazy (treści, menu, bolidy, wpisy, projekty). */
export const CMS_TAG = 'cms'

/**
 * Siatka bezpieczeństwa: dane i gotowe strony publiczne (ISR) odświeżają się same po
 * 5 minutach, nawet gdy baza zmieni się poza panelem (np. ręczne SQL, skrypt seed).
 * Zmiany z panelu są widoczne od razu (updateTag unieważnia dane i strony z tagiem CMS_TAG).
 * Ta sama wartość jest w `revalidate` w app/[lang]/layout.tsx.
 */
const REVALIDATE_SECONDS = 300

const DATE_KEYS = ['createdAt', 'updatedAt', 'publishedAt'] as const

/** Cache Next.js zapisuje wyniki jako JSON, więc pola dat wracają jako tekst. Przywracamy Date. */
function reviveDates<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => reviveDates(item)) as T
  if (!value || typeof value !== 'object') return value
  const row = value as Record<string, unknown>
  if (!DATE_KEYS.some((key) => typeof row[key] === 'string')) return value
  const copy: Record<string, unknown> = { ...row }
  for (const key of DATE_KEYS) {
    if (typeof copy[key] === 'string') copy[key] = new Date(copy[key] as string)
  }
  return copy as T
}

/**
 * Build obrazu Dockera nie ma dostępu do bazy (Dockerfile ustawia IW_BUILD_WITHOUT_DB=1).
 * Wtedy zapytania zwracają wartość zastępczą, żeby prerender stron się udał, a
 * scripts/drop-build-prerender.mjs usuwa tak wygenerowane strony z wyniku buildu:
 * każda powstaje od nowa, z prawdziwymi danymi, przy pierwszym żądaniu.
 */
const buildWithoutDb =
  process.env.IW_BUILD_WITHOUT_DB === '1' && process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD

/**
 * Opakowuje zapytanie do bazy w trwały cache danych Next.js. Strony publiczne są
 * statyczne (ISR) i oznaczone tagiem CMS_TAG, więc zapis w panelu odświeża i dane, i HTML.
 * Klucz cache tworzą `key` i argumenty funkcji. `buildFallback` – wynik przy buildzie bez bazy.
 */
export function cmsCache<A extends unknown[], R>(
  key: string,
  query: (...args: A) => Promise<R>,
  buildFallback: R,
) {
  if (buildWithoutDb) return async (..._args: A): Promise<R> => buildFallback
  const cached = unstable_cache(query, ['cms', key], { tags: [CMS_TAG], revalidate: REVALIDATE_SECONDS })
  return async (...args: A): Promise<R> => reviveDates(await cached(...args))
}

/** Wywoływane w akcjach panelu po każdej zmianie danych: następne żądanie czyta już z bazy. */
export function invalidateCmsCache() {
  updateTag(CMS_TAG)
  scheduleTranslations()
}

/**
 * Po odesłaniu odpowiedzi tłumaczy nowe i zmienione teksty na pozostałe języki
 * (lib/i18n/translate.ts), a potem odświeża strony, żeby pokazały tłumaczenia.
 * Bez klucza usługi tłumaczeń nic nie robi.
 */
function scheduleTranslations() {
  if (!process.env.DEEPL_API_KEY && !process.env.AZURE_TRANSLATOR_KEY) return
  after(async () => {
    try {
      const { runTranslationSync } = await import('@/lib/i18n/translate')
      const result = await runTranslationSync()
      if (result.error) console.error('[i18n] tłumaczenie przerwane:', result.error)
      const translated = Object.values(result.translated).reduce((sum, n) => sum + (n ?? 0), 0)
      if (translated > 0) revalidateTag(CMS_TAG, 'max')
    } catch (error) {
      console.error('[i18n] błąd tłumaczenia', error)
    }
  })
}
