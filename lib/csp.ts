/**
 * Content-Security-Policy w dwóch wariantach (ustawiana w proxy.ts).
 *
 * Panel CMS: nonce generowany per żądanie. Next.js odczytuje go z nagłówka CSP żądania
 * i dodaje do swoich skryptów i stylów, więc nie wykona się żaden skrypt inline bez nonce.
 * Panel i tak jest renderowany dynamicznie (sesja, dane konta).
 *
 * Strona publiczna: stała polityka bez nonce, dzięki czemu strony są generowane
 * statycznie i trzymane w cache (ISR). Next.js wstawia dane strony (RSC) jako skrypty
 * inline o treści zależnej od strony i od zawartości CMS, więc nie da się ich opisać
 * hashami: script-src dopuszcza 'unsafe-inline'. Ryzyko ograniczają:
 *  - strona publiczna nie przyjmuje i nie wyświetla danych od odwiedzających,
 *  - treść z CMS jest zawsze escapowana przez Reacta (brak dangerouslySetInnerHTML),
 *  - Trusted Types blokują wstrzyknięcie kodu przez DOM (innerHTML, eval, src skryptu),
 *  - skrypty zewnętrzne tylko z własnej domeny, bez eval, object-src 'none'.
 * Style: bez 'unsafe-inline' dla elementów <style>; jedyny styl inline ma hash.
 */

/** Jedyny element <style> strony publicznej (`<noscript>` w app/[lang]/layout.tsx). */
export const NOSCRIPT_STYLE = '.iw-splash{display:none}'
/** SHA-256 z NOSCRIPT_STYLE (sprawdzane w tests/csp.test.ts). */
export const NOSCRIPT_STYLE_HASH = 'sha256-jWYeMic0N63bfokRoNW69adPrTIq0XUTu/Lz3KRqFcY='

/** Polityka Trusted Types używana przez runtime Next.js do ładowania chunków. */
const TRUSTED_TYPES_POLICIES = 'nextjs#bundler'

function sharedDirectives(isDev: boolean) {
  return [
    "default-src 'self'",
    // Atrybuty style (np. pozycja animacji, rozmiary obrazów) nie przyjmują nonce ani hashy.
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://maps.google.com https://www.google.com",
    `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ]
}

export function panelCsp(nonce: string, isDev: boolean) {
  return [
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    // W trybie dev Next.js wstrzykuje style bez nonce (HMR, nakładka błędów).
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    ...sharedDirectives(isDev),
  ].join('; ')
}

export function publicCsp(isDev: boolean) {
  return [
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'${NOSCRIPT_STYLE_HASH}'`}`,
    // W trybie dev React i HMR używają eval/innerHTML, więc Trusted Types tylko w produkcji.
    ...(isDev ? [] : ["require-trusted-types-for 'script'", `trusted-types ${TRUSTED_TYPES_POLICIES}`]),
    ...sharedDirectives(isDev),
  ].join('; ')
}
