// Usuwa z wyniku `next build` strony ISR wygenerowane bez dostępu do bazy.
//
// Build obrazu Dockera nie łączy się z PostgreSQL (IW_BUILD_WITHOUT_DB=1, zob. lib/cms-cache.ts),
// więc strony publiczne prerenderowane przy buildzie mają puste dane zastępcze. Bez ich plików
// Next.js traktuje każdą taką stronę jak brak w cache: pierwsze żądanie renderuje ją z bazy
// (blokująco, nikt nie zobaczy pustej wersji), a wynik trafia do cache ISR.
//
// Usuwane są tylko trasy z okresowym odświeżaniem (initialRevalidateSeconds > 0), czyli
// strony korzystające z danych CMS. Strony w pełni statyczne (np. 404, robots.txt) zostają.
import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'

const distDir = path.resolve(process.argv[2] ?? '.next')
const manifestPath = path.join(distDir, 'prerender-manifest.json')
const appDir = path.join(distDir, 'server', 'app')

if (!existsSync(manifestPath)) {
  console.error(`Brak ${manifestPath}: najpierw uruchom next build.`)
  process.exit(1)
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const dropped = []

for (const [route, info] of Object.entries(manifest.routes)) {
  if (typeof info.initialRevalidateSeconds !== 'number' || info.initialRevalidateSeconds <= 0) continue
  const base = path.join(appDir, route === '/' ? 'index' : route.slice(1))
  for (const suffix of ['.html', '.rsc', '.meta', '.segments']) {
    rmSync(base + suffix, { recursive: true, force: true })
  }
  dropped.push(route)
}

// Kopie promowane już do cache tras (powstają dopiero w runtime, ale na wszelki wypadek).
rmSync(path.join(distDir, 'server', 'route-cache'), { recursive: true, force: true })

console.log(`Usunięto prerender ${dropped.length} stron ISR: ${dropped.join(', ') || '(brak)'}`)
