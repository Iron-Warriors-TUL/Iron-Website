import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { deriveFromTemplate, glossaryLookup, templateOf, translateConsistently } from '../lib/i18n/consistency'

describe('templateOf', () => {
  it('replaces years and numbers with #', () => {
    assert.deepEqual(templateOf('Zespół 2025/2026'), { template: 'Zespół #', numbers: ['2025/2026'] })
    assert.equal(templateOf('13. miejsce – 674 km/l').template, '#. miejsce – # km/l')
  })
})

describe('glossaryLookup', () => {
  it('uses fixed labels and fills numbers', () => {
    assert.equal(glossaryLookup('Zespół 2023/2024', 'en'), 'Team 2023/2024')
    assert.equal(glossaryLookup('Zespół 2023/2024', 'de'), 'Team 2023/2024')
    assert.equal(glossaryLookup('Bolidy', 'de'), 'Fahrzeuge')
    assert.equal(glossaryLookup('Coś innego', 'en'), null)
  })
})

describe('deriveFromTemplate', () => {
  it('swaps numbers in the pattern translation', () => {
    assert.equal(
      deriveFromTemplate({ source: 'Sezon 2024/2025', text: 'Season 2024/2025' }, 'Sezon 2022/2023'),
      'Season 2022/2023',
    )
  })
  it('gives up when the translation reformats the number', () => {
    assert.equal(deriveFromTemplate({ source: '0,5 kWh', text: '0.5 kWh' }, '1,5 kWh'), null)
  })
})

describe('translateConsistently', () => {
  it('translates one text per template and derives the rest', async () => {
    const sent: string[] = []
    const fake = async (texts: string[]) => {
      sent.push(...texts)
      return texts.map((t) => (t.startsWith('Sezon') ? t.replace('Sezon', 'Season') : `EN:${t}`))
    }
    const out = await translateConsistently(['Sezon 2025/2026', 'Sezon 2024/2025', 'Bolidy', 'Opis'], 'en', fake)
    assert.deepEqual(out, ['Season 2025/2026', 'Season 2024/2025', 'Vehicles', 'EN:Opis'])
    assert.deepEqual(sent, ['Sezon 2025/2026', 'Opis'])
  })
  it('follows an existing translation of the same template', async () => {
    const out = await translateConsistently(['Sezon 2026/2027'], 'en', async () => assert.fail('no call'), [
      { source: 'Sezon 2025/2026', text: 'Season 2025/2026' },
    ])
    assert.deepEqual(out, ['Season 2026/2027'])
  })
})
