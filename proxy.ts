import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { panelCsp, publicCsp } from '@/lib/csp'

/** Ścieżka panelu CMS (jak ADMIN_PATH w lib/admin.ts, którego proxy nie importuje: auth i baza). */
const PANEL_PATH = '/admin'

const isDev = process.env.NODE_ENV === 'development'
const PUBLIC_CSP = publicCsp(isDev)

/**
 * CSP (szczegóły w lib/csp.ts). Strona publiczna dostaje stałą politykę bez nonce, więc
 * może być serwowana z cache (ISR). Panel dostaje nonce per żądanie.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isPanel = pathname === PANEL_PATH || pathname.startsWith(`${PANEL_PATH}/`)

  if (!isPanel) {
    // Bez nagłówka CSP w żądaniu Next.js nie szuka nonce, a strona zostaje statyczna.
    const response = NextResponse.next()
    response.headers.set('Content-Security-Policy', PUBLIC_CSP)
    return response
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = panelCsp(nonce, isDev)
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|avif|svg|ico|css|js)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
