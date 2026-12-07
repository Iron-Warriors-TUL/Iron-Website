import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { describe, it } from 'node:test'
import { NOSCRIPT_STYLE, NOSCRIPT_STYLE_HASH, panelCsp, publicCsp } from '../lib/csp'

describe('CSP', () => {
  it('hash stylu <noscript> odpowiada jego treści', () => {
    const hash = createHash('sha256').update(NOSCRIPT_STYLE).digest('base64')
    assert.equal(NOSCRIPT_STYLE_HASH, `sha256-${hash}`)
  })

  it('panel używa nonce i nie dopuszcza unsafe-inline dla skryptów i stylów', () => {
    const csp = panelCsp('abc', false)
    assert.match(csp, /script-src 'self' 'nonce-abc' 'strict-dynamic';/)
    assert.match(csp, /style-src 'self' 'nonce-abc';/)
    assert.doesNotMatch(csp, /unsafe-eval/)
  })

  it('strona publiczna ma stałą politykę z Trusted Types i bez eval', () => {
    const csp = publicCsp(false)
    assert.equal(csp, publicCsp(false))
    assert.doesNotMatch(csp, /nonce-/)
    assert.doesNotMatch(csp, /unsafe-eval/)
    assert.match(csp, new RegExp(`style-src 'self' '${NOSCRIPT_STYLE_HASH.replace(/[+/]/g, '\\$&')}';`))
    assert.match(csp, /require-trusted-types-for 'script'/)
    assert.match(csp, /object-src 'none'/)
  })
})
