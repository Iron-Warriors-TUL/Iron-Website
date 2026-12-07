import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getSsoConfig, isAllowedEmail, peekSsoRole, rememberSsoRole, roleFromClaims, takeSsoRole } from '../lib/sso'

const roles = { adminRoles: ['admin', 'cms.admin'], editorRoles: ['editor', 'cms.editor'] }

describe('getSsoConfig', () => {
  it('jest wyłączone bez kompletu zmiennych', () => {
    assert.equal(getSsoConfig({ SSO_MICROSOFT_TENANT_ID: 'x', SSO_MICROSOFT_CLIENT_ID: 'y' }), null)
  })

  it('ma bezpieczne wartości domyślne', () => {
    const config = getSsoConfig({
      SSO_MICROSOFT_TENANT_ID: 't',
      SSO_MICROSOFT_CLIENT_ID: 'c',
      SSO_MICROSOFT_CLIENT_SECRET: 's',
    })
    assert.deepEqual(config?.allowedDomains, ['ironwarriors.eu'])
    assert.deepEqual(config?.adminRoles, ['admin', 'cms.admin'])
  })

  it('czyta własne listy ról i domen', () => {
    const config = getSsoConfig({
      SSO_MICROSOFT_TENANT_ID: 't',
      SSO_MICROSOFT_CLIENT_ID: 'c',
      SSO_MICROSOFT_CLIENT_SECRET: 's',
      SSO_ADMIN_ROLES: 'Website.Admin, Zarzad',
      SSO_ALLOWED_EMAIL_DOMAINS: 'ironwarriors.eu,p.lodz.pl',
    })
    assert.deepEqual(config?.adminRoles, ['website.admin', 'zarzad'])
    assert.deepEqual(config?.allowedDomains, ['ironwarriors.eu', 'p.lodz.pl'])
  })
})

describe('roleFromClaims', () => {
  it('administrator ma pierwszeństwo przed edytorem', () => {
    assert.equal(roleFromClaims(['CMS.Editor', 'CMS.Admin'], roles), 'admin')
  })

  it('rozpoznaje edytora i pojedynczą wartość', () => {
    assert.equal(roleFromClaims(['cms.editor'], roles), 'editor')
    assert.equal(roleFromClaims('editor', roles), 'editor')
  })

  it('bez pasującej roli nie ma dostępu', () => {
    assert.equal(roleFromClaims(undefined, roles), null)
    assert.equal(roleFromClaims(['Reader'], roles), null)
    assert.equal(roleFromClaims([42, null], roles), null)
  })
})

describe('isAllowedEmail', () => {
  it('przepuszcza tylko dozwolone domeny', () => {
    assert.equal(isAllowedEmail('jan@IronWarriors.eu', ['ironwarriors.eu']), true)
    assert.equal(isAllowedEmail('jan@ironwarriors.eu.evil.com', ['ironwarriors.eu']), false)
    assert.equal(isAllowedEmail('jan@gmail.com', ['ironwarriors.eu']), false)
    assert.equal(isAllowedEmail(undefined, ['ironwarriors.eu']), false)
  })
})

describe('rola z tokenu czekająca na zapis', () => {
  it('jest dostępna raz, bez względu na wielkość liter adresu', () => {
    rememberSsoRole('Jan@ironwarriors.eu', 'editor')
    assert.equal(peekSsoRole('jan@ironwarriors.eu'), 'editor')
    assert.equal(takeSsoRole('JAN@ironwarriors.eu'), 'editor')
    assert.equal(takeSsoRole('jan@ironwarriors.eu'), null)
  })
})
