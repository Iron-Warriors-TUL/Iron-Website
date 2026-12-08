import { randomBytes } from 'node:crypto'

/*
 * Start serwera: teksty strony publicznej, które nie mają jeszcze żadnego tłumaczenia,
 * tłumaczymy raz (DeepL albo Microsoft Translator) i zapisujemy w bazie. Tekstów już
 * przetłumaczonych nie wysyłamy ponownie, więc kolejne starty nic nie kosztują.
 *
 * Tłumaczenie korzysta z modułów App Routera (dane CMS, cache stron), których nie da
 * się załadować w instrumentation.ts. Dlatego po starcie serwer wysyła żądania sam do
 * siebie: app/api/internal/translations/route.ts. Klucz żądań jest losowany przy
 * każdym starcie i znany tylko temu procesowi.
 */

export const INTERNAL_TOKEN_ENV = 'IW_INTERNAL_TOKEN'

/** Jak długo czekamy, aż serwer zacznie odpowiadać. */
const WAIT_FOR_SERVER_MS = 5 * 60_000
/** Jedna runda ma limit znaków (lib/i18n/translate.ts); tyle rund najwyżej. */
const MAX_ROUNDS = 20

type Round = { provider: string | null; sources: number; translated: number; missing: number; error: string | null }

export function translateOnStartup() {
  if (process.env.IW_BUILD_WITHOUT_DB === '1' || process.env.IW_SKIP_STARTUP_TRANSLATIONS === '1') return

  const token = randomBytes(32).toString('hex')
  process.env[INTERNAL_TOKEN_ENV] = token
  const url = `http://127.0.0.1:${process.env.PORT || '3000'}/api/internal/translations`
  const call = async (): Promise<Round> => {
    const response = await fetch(url, { method: 'POST', headers: { 'x-iw-internal': token } })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return (await response.json()) as Round
  }

  // Bez await: register() musi się skończyć, zanim serwer zacznie przyjmować żądania.
  void (async () => {
    let round: Round | null = null
    const deadline = Date.now() + WAIT_FOR_SERVER_MS
    while (!round && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 2000))
      try {
        round = await call()
      } catch (error) {
        if (!(error instanceof TypeError)) {
          console.error('[i18n] start: błąd sprawdzania tłumaczeń', error)
          return
        }
        // TypeError = serwer jeszcze nie słucha
      }
    }
    if (!round) return console.error('[i18n] start: serwer nie odpowiedział, tłumaczeń nie sprawdzono')

    let total = round.translated
    for (let i = 1; i < MAX_ROUNDS && !round.error && round.provider && round.missing > 0 && round.translated > 0; i++) {
      try {
        round = await call()
      } catch (error) {
        console.error('[i18n] start: błąd tłumaczenia', error)
        return
      }
      total += round.translated
    }

    if (round.error) console.error(`[i18n] start: tłumaczenie przerwane (${round.error}); brakuje ${round.missing}`)
    else if (!round.provider && round.missing > 0) {
      console.warn(
        `[i18n] start: ${round.missing} tłumaczeń brakuje, a nie ma DEEPL_API_KEY ani AZURE_TRANSLATOR_KEY — /en i /de pokażą polski tekst`,
      )
    } else if (round.missing > 0) console.warn(`[i18n] start: przetłumaczono ${total}, nadal brakuje ${round.missing}`)
    else console.log(`[i18n] start: wszystkie teksty (${round.sources}) mają tłumaczenia; nowo przetłumaczonych: ${total}`)
  })()
}
