/*
 * Spójne tłumaczenia krótkich napisów. Usługa tłumaczy każdy tekst osobno, więc
 * „Zespół 2025/2026” i „Zespół 2023/2024” potrafiły wyjść jako „Team 2025/2026”
 * i „The 2023/2024 Team”. Dlatego:
 *  1. Słownik (GLOSSARY): stałe napisy zawsze tłumaczone tak samo, bez usługi.
 *  2. Szablony: krótkie teksty różniące się tylko liczbami/latami mają jedno
 *     tłumaczenie wzorcowe, a liczby wstawiamy z powrotem w to samo miejsce.
 *
 * Plik bez zależności serwerowych (testy: tests/i18n-consistency.test.ts).
 */

/** Liczby, lata, zakresy i daty: 2025/2026, 13., 1 750, 0,5, 12.01.2018. */
const NUMBER = /\d+(?:[.,/:–-]\d+)*/g

/** Szablony stosujemy tylko do krótkich napisów (menu, nagłówki, etykiety). */
const MAX_TEMPLATE_LENGTH = 80

/**
 * Stałe tłumaczenia. Klucz to cały polski tekst; `#` zastępuje liczbę lub rok.
 * Edytowalna lista: dopisz napis, a przy następnym tłumaczeniu zostanie użyty.
 * Tłumaczeń już zapisanych w bazie nie zmienia (popraw je w panelu albo usuń).
 */
export const GLOSSARY: Record<string, { en: string; de: string }> = {
  'Strona główna': { en: 'Home', de: 'Startseite' },
  Zespół: { en: 'Team', de: 'Team' },
  'Zespół #': { en: 'Team #', de: 'Team #' },
  Bolid: { en: 'Vehicle', de: 'Fahrzeug' },
  'Bolid Eco Arrow': { en: 'Eco Arrow vehicle', de: 'Fahrzeug Eco Arrow' },
  Bolidy: { en: 'Vehicles', de: 'Fahrzeuge' },
  Projekty: { en: 'Projects', de: 'Projekte' },
  Partnerzy: { en: 'Partners', de: 'Partner' },
  'Partnerzy #': { en: 'Partners #', de: 'Partner #' },
  Kontakt: { en: 'Contact', de: 'Kontakt' },
  'Dołącz do nas': { en: 'Join us', de: 'Machen Sie mit' },
  'Dołącz do nas!': { en: 'Join us!', de: 'Machen Sie mit!' },
  'O nas': { en: 'About us', de: 'Über uns' },
  'Nasze bolidy': { en: 'Our vehicles', de: 'Unsere Fahrzeuge' },
  'Zostań partnerem': { en: 'Become a partner', de: 'Werden Sie Partner' },
}

export function templateOf(text: string): { template: string; numbers: string[] } {
  const numbers = text.match(NUMBER) ?? []
  return { template: text.replace(NUMBER, '#'), numbers }
}

/** Wstawia liczby po kolei w miejsca `#`. */
function fill(template: string, numbers: string[]): string {
  let i = 0
  return template.replace(/#/g, () => numbers[i++] ?? '#')
}

/** Tłumaczenie ze słownika albo null. */
export function glossaryLookup(text: string, locale: string): string | null {
  const exact = GLOSSARY[text.trim()]
  if (exact && (locale === 'en' || locale === 'de')) return exact[locale]
  const { template, numbers } = templateOf(text.trim())
  const entry = numbers.length > 0 ? GLOSSARY[template] : undefined
  if (entry && (locale === 'en' || locale === 'de')) return fill(entry[locale], numbers)
  return null
}

/**
 * Tłumaczenie tekstu na podstawie tłumaczenia wzorca z tego samego szablonu:
 * liczby wzorca muszą wystąpić w jego tłumaczeniu dosłownie i w tej samej kolejności,
 * inaczej null (wtedy tekst tłumaczymy osobno).
 */
export function deriveFromTemplate(
  pattern: { source: string; text: string },
  target: string,
): string | null {
  const from = templateOf(pattern.source)
  const to = templateOf(target)
  if (from.template !== to.template || from.numbers.length !== to.numbers.length) return null
  let out = ''
  let rest = pattern.text
  for (let i = 0; i < from.numbers.length; i++) {
    const at = rest.indexOf(from.numbers[i])
    if (at < 0) return null
    out += rest.slice(0, at) + to.numbers[i]
    rest = rest.slice(at + from.numbers[i].length)
  }
  return out + rest
}

/** Czy tekst należy tłumaczyć przez szablon (krótki, z liczbą). */
export function isTemplated(text: string): boolean {
  return text.length <= MAX_TEMPLATE_LENGTH && templateOf(text).numbers.length > 0
}

/**
 * Tłumaczy teksty spójnie: słownik, potem szablony (wzorce z `known` — już zapisanych
 * tłumaczeń — albo pierwszy tekst grupy), resztę przez `translate`.
 * Zwraca tłumaczenia w kolejności `texts`.
 */
export async function translateConsistently(
  texts: string[],
  locale: string,
  translate: (texts: string[]) => Promise<string[]>,
  known: { source: string; text: string }[] = [],
): Promise<string[]> {
  const result = new Map<string, string>()
  const patterns = new Map<string, { source: string; text: string }>()
  for (const row of known) {
    if (!isTemplated(row.source)) continue
    const key = templateOf(row.source).template
    if (!patterns.has(key)) patterns.set(key, row)
  }

  const direct: string[] = []
  const waiting: string[] = []
  const representatives = new Map<string, string>()
  for (const text of new Set(texts)) {
    const fixed = glossaryLookup(text, locale)
    if (fixed !== null) {
      result.set(text, fixed)
      continue
    }
    if (!isTemplated(text)) {
      direct.push(text)
      continue
    }
    const key = templateOf(text).template
    const pattern = patterns.get(key)
    const derived = pattern ? deriveFromTemplate(pattern, text) : null
    if (derived !== null) {
      result.set(text, derived)
    } else if (!representatives.has(key)) {
      representatives.set(key, text)
      direct.push(text)
    } else {
      waiting.push(text)
    }
  }

  const translateInto = async (list: string[]) => {
    if (list.length === 0) return
    const out = await translate(list)
    list.forEach((text, i) => result.set(text, out[i]))
  }
  await translateInto(direct)

  const fallback: string[] = []
  for (const text of waiting) {
    const rep = representatives.get(templateOf(text).template)!
    const derived = deriveFromTemplate({ source: rep, text: result.get(rep)! }, text)
    if (derived !== null) result.set(text, derived)
    else fallback.push(text)
  }
  await translateInto(fallback)

  return texts.map((text) => result.get(text)!)
}

/**
 * Glosariusz przekazywany do DeepL (wszystkie odmiany słowa). Wpływa na całe zdania,
 * nie tylko na krótkie napisy: „bolid” to u nas pojazd, nie wyścigówka.
 */
export const DEEPL_TERMS: Record<string, Record<string, string>> = {
  en: {
    bolid: 'vehicle',
    bolidy: 'vehicles',
    bolidu: 'vehicle',
    bolidów: 'vehicles',
    bolidem: 'vehicle',
    bolidzie: 'vehicle',
    bolidami: 'vehicles',
    bolidach: 'vehicles',
    bolidom: 'vehicles',
    Bolid: 'Vehicle',
    Bolidy: 'Vehicles',
  },
  de: {
    bolid: 'Fahrzeug',
    bolidy: 'Fahrzeuge',
    bolidu: 'Fahrzeugs',
    bolidów: 'Fahrzeuge',
    bolidem: 'Fahrzeug',
    bolidzie: 'Fahrzeug',
    bolidami: 'Fahrzeugen',
    bolidach: 'Fahrzeugen',
    bolidom: 'Fahrzeugen',
    Bolid: 'Fahrzeug',
    Bolidy: 'Fahrzeuge',
  },
}
