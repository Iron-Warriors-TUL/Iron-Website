import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { localizeHref, splitLocale } from '../lib/i18n/config'
import { collectUnits, isSkippedKey, isTranslatableUnit, textUnits, translateDeep, translateText } from '../lib/i18n/strings'

const dictionary: Record<string, string> = {
  'Nasze bolidy': 'Our vehicles',
  'Pierwszy akapit.': 'First paragraph.',
  'Drugi akapit.': 'Second paragraph.',
  Zarząd: 'Board',
  Mechanika: 'Mechanics',
  'Zespół 2024-2025': 'Team 2024-2025',
}
const lookup = (unit: string) => dictionary[unit]

describe('localizeHref', () => {
  it('dodaje prefiks języka do linków wewnętrznych', () => {
    assert.equal(localizeHref('/bolidy', 'en'), '/en/bolidy')
    assert.equal(localizeHref('/', 'de'), '/de')
    assert.equal(localizeHref('/blog/wpis#tresc', 'en'), '/en/blog/wpis#tresc')
  })

  it('zostawia linki zewnętrzne, kotwice, pliki i panel', () => {
    assert.equal(localizeHref('https://example.com/a', 'en'), 'https://example.com/a')
    assert.equal(localizeHref('#zarzad', 'en'), '#zarzad')
    assert.equal(localizeHref('/docs/oferta.pdf', 'en'), '/docs/oferta.pdf')
    assert.equal(localizeHref('/images/a.jpg', 'en'), '/images/a.jpg')
    assert.equal(localizeHref('/admin/login', 'en'), '/admin/login')
    assert.equal(localizeHref('//cdn.example.com/x', 'en'), '//cdn.example.com/x')
  })

  it('przełącza między językami i wraca do polskiego bez prefiksu', () => {
    assert.equal(localizeHref('/en/bolidy', 'de'), '/de/bolidy')
    assert.equal(localizeHref('/en/bolidy', 'pl'), '/bolidy')
    assert.equal(localizeHref('/en', 'pl'), '/')
  })
})

describe('splitLocale', () => {
  it('rozpoznaje język z adresu', () => {
    assert.deepEqual(splitLocale('/en/bolidy/eco-arrow-3'), { locale: 'en', path: '/bolidy/eco-arrow-3' })
    assert.deepEqual(splitLocale('/de'), { locale: 'de', path: '/' })
    assert.deepEqual(splitLocale('/bolidy'), { locale: 'pl', path: '/bolidy' })
    // Podstrona o dwuliterowej nazwie, która nie jest językiem.
    assert.deepEqual(splitLocale('/xy/abc'), { locale: 'pl', path: '/xy/abc' })
  })
})

describe('isTranslatableUnit', () => {
  it('pomija adresy, identyfikatory, kolory i liczby', () => {
    for (const value of ['/bolidy', 'https://a.pl', 'eco-arrow-3', 'tak', '#ffffffde', '2024-05-01', '837', 'PL', 'a@b.pl', '/images/x.jpg']) {
      assert.equal(isTranslatableUnit(value), false, value)
    }
  })

  it('tłumaczy zwykły tekst', () => {
    assert.equal(isTranslatableUnit('Nasze bolidy'), true)
    assert.equal(isTranslatableUnit('Bolidy'), true)
  })
})

describe('isSkippedKey', () => {
  it('rozpoznaje pola techniczne po końcówce nazwy', () => {
    for (const key of ['href', 'ctaHref', 'heroBackground', 'coverImage', 'imageUrls', 'videoId', 'slug', 'publishedAt', 'name', 'sponsorPdf', 'cover_image']) {
      assert.equal(isSkippedKey(key), true, key)
    }
    for (const key of ['title', 'ctaLabel', 'text', 'description', 'format', 'subtitle']) {
      assert.equal(isSkippedKey(key), false, key)
    }
  })
})

describe('translateText', () => {
  it('tłumaczy akapit po akapicie i zostawia linię ze zdjęciem', () => {
    const text = 'Pierwszy akapit.\n\n/images/foto.jpg\n\nDrugi akapit.'
    assert.equal(translateText(text, lookup), 'First paragraph.\n\n/images/foto.jpg\n\nSecond paragraph.')
  })

  it('w tabeli z kreskami tłumaczy komórki, a identyfikatory zostawia', () => {
    assert.equal(translateText('Zarząd|zarzad\nMechanika|mechanika', lookup), 'Board|zarzad\nMechanics|mechanika')
  })

  it('bez tłumaczenia zwraca oryginał', () => {
    assert.equal(translateText('Nieprzetłumaczony tekst', lookup), 'Nieprzetłumaczony tekst')
  })

  it('textUnits zwraca te same kawałki, które tłumaczy translateText', () => {
    assert.deepEqual(textUnits('Zarząd|zarzad\nMechanika|mechanika'), ['Zarząd', 'Mechanika'])
    assert.deepEqual(textUnits('Pierwszy akapit.\n\n/images/foto.jpg\n\nDrugi akapit.'), ['Pierwszy akapit.', 'Drugi akapit.'])
  })
})

describe('translateDeep', () => {
  const data = {
    title: 'Nasze bolidy',
    ctaHref: '/bolidy',
    name: 'Zarząd',
    image: '/images/a.jpg',
    published: true,
    publishedAt: new Date('2024-01-01T00:00:00Z'),
    blocks: [{ id: 'b1', type: 'hero', title: 'Zespół 2024-2025', items: [['p001', 'Mechanika', 'tak']] }],
  }

  it('tłumaczy tylko teksty dla ludzi', () => {
    const out = translateDeep(data, lookup)
    assert.equal(out.title, 'Our vehicles')
    assert.equal(out.ctaHref, '/bolidy')
    assert.equal(out.name, 'Zarząd')
    assert.equal(out.image, '/images/a.jpg')
    assert.equal(out.published, true)
    assert.ok(out.publishedAt instanceof Date)
    assert.equal(out.blocks[0].title, 'Team 2024-2025')
    assert.equal(out.blocks[0].type, 'hero')
    assert.deepEqual(out.blocks[0].items, [['p001', 'Mechanics', 'tak']])
  })

  it('nie zmienia danych wejściowych', () => {
    translateDeep(data, lookup)
    assert.equal(data.title, 'Nasze bolidy')
  })

  it('collectUnits zbiera te same teksty', () => {
    assert.deepEqual([...collectUnits(data, new Set())].sort(), ['Mechanika', 'Nasze bolidy', 'Zespół 2024-2025'])
  })
})
