import type { NextRequest } from 'next/server'
import { serveBlobImage } from '@/lib/media-response'

// Serves CMS images (public site content) uploaded to the private Blob store.
// Adres z zapytaniem (?pathname=cms/...) jest zapisany w treści CMS. Strona używa
// równoważnego adresu /api/media/cms/..., który może przejść przez optymalizator next/image.
export async function GET(request: NextRequest) {
  return serveBlobImage(request.nextUrl.searchParams.get('pathname'), request.headers.get('if-none-match'))
}
