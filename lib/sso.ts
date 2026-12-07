/*
 * Logowanie do panelu kontem Microsoft (Entra ID, OAuth2 / OpenID Connect).
 *
 * Rola w panelu pochodzi z claimu `roles` w ID tokenie (role aplikacji nadawane w Entra ID
 * w „Enterprise applications → Users and groups”). Bez pasującej roli logowanie jest
 * odrzucane, a rola jest odświeżana przy każdym logowaniu, więc odebranie roli w Entra ID
 * odbiera dostęp przy następnym logowaniu (sesja trwa najwyżej 8 h, zob. lib/auth.ts).
 *
 * Konfiguracja (wszystkie trzy pierwsze zmienne muszą być ustawione, inaczej SSO jest wyłączone):
 *   SSO_MICROSOFT_TENANT_ID      GUID katalogu (tenant) organizacji
 *   SSO_MICROSOFT_CLIENT_ID      Application (client) ID rejestracji aplikacji
 *   SSO_MICROSOFT_CLIENT_SECRET  sekret klienta
 *   SSO_ALLOWED_EMAIL_DOMAINS    dozwolone domeny e-mail, domyślnie ironwarriors.eu
 *   SSO_ADMIN_ROLES              wartości claimu `roles` dające rolę administratora
 *                                (domyślnie: admin, cms.admin)
 *   SSO_EDITOR_ROLES             wartości dające rolę edytora (domyślnie: editor, cms.editor)
 * Redirect URI do wpisania w Entra ID: <BETTER_AUTH_URL>/api/auth/callback/microsoft-entra-id
 */
import type { Role } from './roles'

export { SSO_PROVIDER_ID } from './sso-provider'

function list(value: string | undefined, fallback: string[]): string[] {
  const items = (value ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
  return items.length > 0 ? items : fallback
}

export type SsoConfig = {
  tenantId: string
  clientId: string
  clientSecret: string
  allowedDomains: string[]
  adminRoles: string[]
  editorRoles: string[]
}

export function getSsoConfig(env: Record<string, string | undefined> = process.env): SsoConfig | null {
  const tenantId = env.SSO_MICROSOFT_TENANT_ID?.trim() ?? ''
  const clientId = env.SSO_MICROSOFT_CLIENT_ID?.trim() ?? ''
  const clientSecret = env.SSO_MICROSOFT_CLIENT_SECRET?.trim() ?? ''
  if (!tenantId || !clientId || !clientSecret) return null
  return {
    tenantId,
    clientId,
    clientSecret,
    allowedDomains: list(env.SSO_ALLOWED_EMAIL_DOMAINS, ['ironwarriors.eu']),
    adminRoles: list(env.SSO_ADMIN_ROLES, ['admin', 'cms.admin']),
    editorRoles: list(env.SSO_EDITOR_ROLES, ['editor', 'cms.editor']),
  }
}

export function isSsoEnabled() {
  return getSsoConfig() !== null
}

/** Rola w panelu na podstawie claimu `roles`; administrator ma pierwszeństwo. */
export function roleFromClaims(claim: unknown, config: Pick<SsoConfig, 'adminRoles' | 'editorRoles'>): Role | null {
  const values = (Array.isArray(claim) ? claim : typeof claim === 'string' ? [claim] : [])
    .filter((value): value is string => typeof value === 'string')
    .map((value) => value.trim().toLowerCase())
  if (values.some((value) => config.adminRoles.includes(value))) return 'admin'
  if (values.some((value) => config.editorRoles.includes(value))) return 'editor'
  return null
}

export function isAllowedEmail(email: unknown, allowedDomains: string[]): email is string {
  if (typeof email !== 'string') return false
  const at = email.lastIndexOf('@')
  if (at < 1) return false
  return allowedDomains.includes(email.slice(at + 1).toLowerCase())
}

/*
 * Rola wyliczona z tokenu czeka tu chwilę na zapis w bazie. better-auth nie zapisuje pól
 * z `input: false` (a `role` takim jest, żeby nie dało się jej ustawić przez API), więc
 * zapisujemy ją sami w hookach lib/auth.ts, w tym samym żądaniu callbacku.
 */
const pendingRoles = new Map<string, { role: Role; expires: number }>()
const PENDING_TTL_MS = 5 * 60 * 1000

export function rememberSsoRole(email: string, role: Role) {
  const now = Date.now()
  for (const [key, entry] of pendingRoles) if (entry.expires < now) pendingRoles.delete(key)
  pendingRoles.set(email.toLowerCase(), { role, expires: now + PENDING_TTL_MS })
}

export function takeSsoRole(email: string): Role | null {
  const key = email.toLowerCase()
  const entry = pendingRoles.get(key)
  pendingRoles.delete(key)
  return entry && entry.expires >= Date.now() ? entry.role : null
}

export function peekSsoRole(email: string): Role | null {
  const entry = pendingRoles.get(email.toLowerCase())
  return entry && entry.expires >= Date.now() ? entry.role : null
}
