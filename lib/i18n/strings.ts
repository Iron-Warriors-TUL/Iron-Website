/*
 * Które teksty z bazy tłumaczymy i jak. Treść wpisów CMS to JSON (pola, bloki, tabele);
 * przechodzimy go rekurencyjnie i tłumaczymy tylko teksty dla ludzi. Adresy, ścieżki
 * zdjęć, identyfikatory, kolory i nazwy własne zostają bez zmian, bo kod strony je
 * porównuje albo używa jako linków.
 *
 * Jednostką tłumaczenia jest akapit (tekst między pustymi liniami), tak jak w edytorze
 * treści: linia z samym zdjęciem zostaje nietknięta, a zmiana jednego akapitu wymaga
 * przetłumaczenia tylko jego.
 */

/** Pola, których wartości nigdy nie tłumaczymy (końcówka nazwy pola, bez wielkości liter). */
const SKIP_KEY_SUFFIXES = [
  'href',
  'url',
  'src',
  'image',
  'images',
  'imageurls',
  'photo',
  'logo',
  'icon',
  'background',
  'videoid',
  'videostart',
  'videoend',
  'slug',
  'id',
  'key',
  'code',
  'color',
  'overlay',
  'type',
  'variant',
  'layout',
  'align',
  'level',
  'columns',
  'height',
  'width',
  'pdf',
  'email',
  'phone',
  'date',
  'at',
  'period',
  'year',
  'name',
  'pages',
  'theme',
  'category',
]

export function isSkippedKey(key: string | undefined): boolean {
  if (!key) return false
  const lower = key.toLowerCase()
  return SKIP_KEY_SUFFIXES.some((suffix) => {
    if (lower === suffix) return true
    if (!lower.endsWith(suffix)) return false
    // Tylko cały człon nazwy: ctaHref, cover_image (nie np. „format” dla „at”).
    const start = key.length - suffix.length
    return /[A-Z]/.test(key.charAt(start)) || key.charAt(start - 1) === '_'
  })
}

const LETTER = /\p{L}/u
const URL_LIKE = /^(?:https?:|mailto:|tel:|\/|#|www\.)/i
const EMAIL = /^\S+@\S+\.\S+$/
const IDENTIFIER = /^[a-z0-9]+(?:[-_:.][a-z0-9]+)*$/
const HEX_COLOR = /^#[0-9a-f]{3,8}$/i
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/
const IMAGE_LINE = /^(?:!\[[^\]]*\]\(\S+\)|\S+\.(?:jpe?g|png|webp|avif|gif|svg)(?:[?#]\S*)?)$/i

/** Czy akapit to tekst do przetłumaczenia. */
export function isTranslatableUnit(text: string): boolean {
  const value = text.trim()
  if (value.length < 2 || !LETTER.test(value)) return false
  if (URL_LIKE.test(value) || EMAIL.test(value) || HEX_COLOR.test(value) || ISO_DATE.test(value)) return false
  if (IDENTIFIER.test(value) || IMAGE_LINE.test(value)) return false
  if (/^[A-Z]{2,3}$/.test(value)) return false
  return true
}

const PARAGRAPH_SPLIT = /(\n[ \t]*\n\s*)/
const CELL_SPLIT = /([ \t]*\|[ \t]*|\n)/

/**
 * Dzieli tekst na kawałki do tłumaczenia, zachowując separatory (parzyste indeksy =
 * treść, nieparzyste = separator). Zwykły tekst dzielimy na akapity. Akapit z kreskami
 * „|” to tabela z edytora (np. „Zarząd|zarzad” w każdej linii): tłumaczymy każdą komórkę
 * osobno, żeby nie zmienić identyfikatorów ani układu kolumn.
 */
function splitPieces(text: string): string[] {
  const pieces: string[] = []
  splitParagraphs(text).forEach((part, index) => {
    if (index % 2 === 1 || !part.includes('|')) {
      pieces.push(part)
      return
    }
    const cells = part.split(CELL_SPLIT)
    // Komórki dokładamy tak, by zachować naprzemienność treść/separator.
    pieces.push(cells[0])
    for (let i = 1; i < cells.length; i += 2) {
      pieces.push(cells[i], cells[i + 1] ?? '')
    }
  })
  return pieces
}

function splitParagraphs(text: string): string[] {
  return text.split(PARAGRAPH_SPLIT)
}

/** Tłumaczy jeden tekst kawałek po kawałku. Brak tłumaczenia = tekst oryginalny. */
export function translateText(text: string, lookup: (unit: string) => string | undefined): string {
  if (!LETTER.test(text)) return text
  return splitPieces(text)
    .map((part, index) => {
      if (index % 2 === 1) return part
      const trimmed = part.trim()
      if (!isTranslatableUnit(trimmed)) return part
      const translated = lookup(trimmed)
      if (!translated) return part
      const start = part.indexOf(trimmed)
      return `${part.slice(0, start)}${translated}${part.slice(start + trimmed.length)}`
    })
    .join('')
}

/** Kawałki do przetłumaczenia z jednego tekstu. */
export function textUnits(text: string): string[] {
  return splitPieces(text)
    .filter((_, index) => index % 2 === 0)
    .map((part) => part.trim())
    .filter(isTranslatableUnit)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** Zwraca kopię danych z przetłumaczonymi tekstami (Date, Map itp. bez zmian). */
export function translateDeep<T>(value: T, lookup: (unit: string) => string | undefined, key?: string): T {
  if (typeof value === 'string') {
    return (isSkippedKey(key) ? value : translateText(value, lookup)) as T
  }
  if (Array.isArray(value)) {
    if (isSkippedKey(key)) return value
    return value.map((item) => translateDeep(item, lookup)) as T
  }
  if (isPlainObject(value)) {
    if (isSkippedKey(key)) return value
    const copy: Record<string, unknown> = {}
    for (const [childKey, child] of Object.entries(value)) copy[childKey] = translateDeep(child, lookup, childKey)
    return copy as T
  }
  return value
}

/** Zbiera akapity do przetłumaczenia (te same reguły co translateDeep). */
export function collectUnits(value: unknown, out: Set<string>, key?: string): Set<string> {
  if (isSkippedKey(key)) return out
  if (typeof value === 'string') {
    for (const unit of textUnits(value)) out.add(unit)
  } else if (Array.isArray(value)) {
    for (const item of value) collectUnits(item, out)
  } else if (isPlainObject(value)) {
    for (const [childKey, child] of Object.entries(value)) collectUnits(child, out, childKey)
  }
  return out
}
