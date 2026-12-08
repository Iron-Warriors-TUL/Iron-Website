import { randomBytes } from 'node:crypto'

/*
 * Start serwera: sprawdzamy, czy każdy polski tekst strony publicznej ma tłumaczenie
 * na wszystkie języki, i brakujące tłumaczymy (DeepL albo Microsoft Translator).
 *
 * Tłumaczenie korzysta z modułów App Routera (dane CMS, cache stron), których nie da
 * się załadować w instrumentation.ts. Dlatego po starcie serwer wysyła żądanie sam do
 * siebie: app/api/internal/translations/route.ts. Klucz żądania jest losowany przy
 * każdym starcie i znany tylko temu procesowi.
 */

export const INTERNAL_TOKEN_ENV = 'IW_INTERNAL_TOKEN'

/** Jak długo czekamy, aż serwer zacznie odpowiadać. */
const WAIT_FOR_SERVER_MS = 5 * 60_000

export function translateOnStartup() {
  if (process.env.IW_BUILD_WITHOUT_DB === '1' || process.env.IW_SKIP_STARTUP_TRANSLATIONS === '1') return

  const token = randomBytes(32).toString('hex')
  process.env[INTERNAL_TOKEN_ENV] = token
  const url = `http://127.0.0.1:${process.env.PORT || '3000'}/api/internal/translations`

  // Bez await: register() musi się skończyć, zanim serwer zacznie przyjmować żądania.
  void (async () => {
    const deadline = Date.now() + WAIT_FOR_SERVER_MS
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 2000))
      try {
        const response = await fetch(url, { method: 'POST', headers: { 'x-iw-internal': token } })
        if (!response.ok) console.error(`[i18n] start: tłumaczenie zwróciło HTTP ${response.status}`)
        return
      } catch {
        // serwer jeszcze nie słucha
      }
    }
    console.error('[i18n] start: serwer nie odpowiedział, tłumaczenia nie sprawdzono')
  })()
}
