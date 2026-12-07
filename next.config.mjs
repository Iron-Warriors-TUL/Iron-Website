/** @type {import('next').NextConfig} */
const nextConfig = {
  // Nie ujawniaj nagłówka X-Powered-By.
  poweredByHeader: false,
  // Bez pływającego panelu narzędzi Next.js w trybie dev (błędy kompilacji nadal są pokazywane).
  devIndicators: false,
  experimental: {
    serverActions: {
      bodySizeLimit: '5mb',
    },
  },
  images: {
    // Tylko WebP: kodowanie AVIF jest wielokrotnie wolniejsze, a każdy nowy rozmiar obrazu
    // jest generowany przy pierwszym żądaniu. Na serwerze z jednym rdzeniem (limit w
    // docker-compose.yml) AVIF wyraźnie wydłużał pierwsze wyświetlenia stron.
    formats: ['image/webp'],
    // Największy wariant 3072 px: pełne zdjęcia (np. w powiększeniu) mają ok. 3000 px
    // na dłuższym boku. Bez 3840 px, bo każdy dodatkowy rozmiar to kolejne warianty do
    // wygenerowania i przechowania w cache.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2560, 3072],
    // 85 dla zdjęć (components/site/smart-image.tsx): przy 75 zdjęcia były wyraźnie
    // przekompresowane. Next.js 16 przyjmuje tylko jakości z tej listy.
    qualities: [75, 85],
    // Zoptymalizowane obrazy trzymamy w cache 30 dni (domyślnie 4 h). Nazwy plików z CMS
    // są unikalne, a zmiana pliku w public/images i tak wymaga nowego wdrożenia.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Brak zdalnych wzorców: obrazy CMS są serwowane z tej samej domeny
    // (/images, /api/media, /api/uploads). Zapobiega to użyciu optymalizatora
    // Next.js jako otwartego proxy/SSRF do dowolnych hostów.
    remotePatterns: [],
    // Tylko katalogi i trasy z obrazami, bez query stringa (ochrona przed enumeracją
    // wariantów). Optymalizator nie może więc pobrać żadnej innej trasy aplikacji
    // (np. /api/* z danymi czy panelu) i podać jej dalej.
    localPatterns: [
      { pathname: '/images/**', search: '' },
      { pathname: '/flags/**', search: '' },
      { pathname: '/api/media/cms/**', search: '' },
      { pathname: '/api/uploads/**', search: '' },
      { pathname: '/api/video-poster/**', search: '' },
    ],
  },
  async redirects() {
    // Krótki adres logowania do panelu.
    return [{ source: '/login', destination: '/admin/login', permanent: false }]
  },
  async rewrites() {
    // Maski adresów zgodne z docelowym serwisem WordPress.
    return [
      { source: '/zespol-:year', destination: '/zespol/:year' },
      { source: '/partnerzy-:year', destination: '/partnerzy/:year' },
      { source: '/rada-kol-naukowych-pl', destination: '/projekty/rada-kol' },
      { source: '/projekty-:slug', destination: '/projekty/:slug' },
      { source: '/eco-arrow-3', destination: '/bolidy/eco-arrow-3' },
      { source: '/eco-arrow-2-electric', destination: '/bolidy/eco-arrow-2-electric' },
      { source: '/eco-arrow-2', destination: '/bolidy/eco-arrow-2' },
      { source: '/eco-arrow-1', destination: '/bolidy/eco-arrow-1' },
    ]
  },
  async headers() {
    // CSP z nonce jest ustawiany w proxy.ts (wymaga dynamicznego renderowania).
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        // Pliki z public/images. Next.js domyślnie wysyła dla nich max-age=0, przez co
        // przeglądarka sprawdza je przy każdej wizycie. Zoptymalizowane wersje
        // (/_next/image) mają własny cache (images.minimumCacheTTL).
        source: '/images/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
      {
        source: '/flags/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }],
      },
      {
        source: '/admin/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
    ]
  },
}

export default nextConfig
