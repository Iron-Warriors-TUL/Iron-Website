import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

/**
 * Postery filmów w tle: pierwsza klatka filmu YouTube (od sekundy startowej), wycinana
 * na serwerze przez yt-dlp (adres strumienia) i ffmpeg (jedna klatka). Dzięki temu
 * przed startem odtwarzacza widać dokładnie ten obraz, od którego film zacznie grać.
 *
 * Generowanie działa w tle i tylko dla filmów, które strona faktycznie renderuje
 * (identyfikatory pochodzą z CMS, nie z adresu żądania), więc nie da się nim
 * sterować z zewnątrz. Do czasu wygenerowania klatki używany jest poster z CMS.
 * Brak narzędzi lub błąd (np. YouTube blokuje serwer) = zostaje poster z CMS.
 */

const run = promisify(execFile)

const YTDLP = process.env.YTDLP_PATH || 'yt-dlp'
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg'
export const VIDEO_POSTER_DIR = process.env.VIDEO_POSTER_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), '.next', 'cache', 'video-posters')

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/
/** Nazwa pliku: <id filmu>-<sekunda startu>.jpg – jednoznacznie opisuje klatkę, więc plik jest niezmienny. */
export const POSTER_FILE = /^[A-Za-z0-9_-]{11}-\d{1,5}\.jpg$/

const TIMEOUT_MS = 90_000
/** Po nieudanej próbie nie ponawiamy jej przy każdym wyświetleniu strony. */
const RETRY_AFTER_MS = 60 * 60 * 1000

type State = { queue: Promise<void>; pending: Set<string>; failedAt: Map<string, number> }
const globalState = globalThis as unknown as { videoPosters?: State }
const state: State = (globalState.videoPosters ??= { queue: Promise.resolve(), pending: new Set(), failedAt: new Map() })

async function generate(videoId: string, start: number, file: string) {
  const target = path.join(VIDEO_POSTER_DIR, file)
  const temp = `${target}.${process.pid}.tmp.jpg`
  await mkdir(VIDEO_POSTER_DIR, { recursive: true })
  const { stdout } = await run(
    YTDLP,
    // YouTube wymaga środowiska JS do odszyfrowania strumieni; Node jest zawsze dostępny tam, gdzie działa aplikacja.
    ['--js-runtimes', 'node', '--quiet', '--no-warnings', '--no-playlist', '--get-url', '-f', 'bv*[height<=1080][ext=mp4]/bv*[height<=1080]/bv*/b', '--', `https://www.youtube.com/watch?v=${videoId}`],
    { timeout: TIMEOUT_MS, windowsHide: true },
  )
  const streamUrl = stdout.split(/\r?\n/).find((line) => line.startsWith('https://'))
  if (!streamUrl) throw new Error('yt-dlp nie zwrócił adresu strumienia')
  try {
    await run(
      FFMPEG,
      // -protocol_whitelist: ffmpeg otwiera wyłącznie połączenie HTTPS do adresu z yt-dlp,
      // bez plików lokalnych (file:), playlist wskazujących inne protokoły itp.
      ['-v', 'error', '-y', '-protocol_whitelist', 'https,tls,tcp', '-ss', String(start), '-i', streamUrl, '-frames:v', '1', '-vf', "scale='min(1920,iw)':-2", '-q:v', '3', temp],
      { timeout: TIMEOUT_MS, windowsHide: true },
    )
    await rename(temp, target)
  } finally {
    await rm(temp, { force: true })
  }
}

/**
 * Zwraca adres wygenerowanej klatki albo null, jeśli jeszcze jej nie ma. W tym drugim
 * przypadku zleca wygenerowanie w tle (jedno naraz), żeby kolejne wyświetlenia ją miały.
 */
export function getVideoPoster(videoId: string, start = 0): string | null {
  if (process.env.VIDEO_POSTERS === 'off' || !VIDEO_ID.test(videoId)) return null
  const second = Math.min(Math.max(Math.floor(Number(start) || 0), 0), 99_999)
  const file = `${videoId}-${second}.jpg`
  if (existsSync(path.join(VIDEO_POSTER_DIR, file))) return `/api/video-poster/${file}`

  const failedAt = state.failedAt.get(file)
  if (state.pending.has(file) || (failedAt && Date.now() - failedAt < RETRY_AFTER_MS)) return null
  state.pending.add(file)
  state.queue = state.queue
    .then(() => generate(videoId, second, file))
    .then(() => {
      state.failedAt.delete(file)
    })
    .catch((error: unknown) => {
      state.failedAt.set(file, Date.now())
      console.warn(`[video-poster] Nie udało się pobrać klatki ${file}: ${error instanceof Error ? error.message.split('\n')[0] : error}`)
    })
    .finally(() => state.pending.delete(file))
  return null
}
