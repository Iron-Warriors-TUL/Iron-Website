import type { NextRequest } from 'next/server'
import { serveBlobImage } from '@/lib/media-response'

/**
 * Ten sam obraz co /api/media?pathname=cms/..., ale z adresem bez zapytania.
 * Optymalizator next/image przyjmuje lokalne adresy tylko bez query stringa
 * (images.localPatterns w next.config.mjs), więc strona publiczna używa tej formy.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  return serveBlobImage(path.join('/'), request.headers.get('if-none-match'))
}
