import 'server-only'
import { unstable_cache, updateTag } from 'next/cache'

/** Tag wszystkich danych strony publicznej pobieranych z bazy (treści, menu, bolidy, wpisy, projekty). */
export const CMS_TAG = 'cms'

/**
 * Siatka bezpieczeństwa: dane odświeżają się same po 5 minutach, nawet gdy baza zmieni się
 * poza panelem (np. ręczne SQL, skrypt seed). Zmiany z panelu są widoczne od razu (updateTag).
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
 * Opakowuje zapytanie do bazy w trwały cache danych Next.js. Strony są renderowane
 * dynamicznie (nonce CSP), ale dzięki temu render nie odpytuje PostgreSQL przy każdej
 * odsłonie. Klucz cache tworzą `key` i argumenty funkcji.
 */
export function cmsCache<A extends unknown[], R>(key: string, query: (...args: A) => Promise<R>) {
  const cached = unstable_cache(query, ['cms', key], { tags: [CMS_TAG], revalidate: REVALIDATE_SECONDS })
  return async (...args: A): Promise<R> => reviveDates(await cached(...args))
}

/** Wywoływane w akcjach panelu po każdej zmianie danych: następne żądanie czyta już z bazy. */
export function invalidateCmsCache() {
  updateTag(CMS_TAG)
}
