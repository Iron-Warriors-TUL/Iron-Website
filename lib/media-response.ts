import 'server-only'
import { NextResponse } from 'next/server'
import { get } from '@vercel/blob'

const BLOB_PATHNAME = /^cms\/[a-f0-9-]{36}\.(jpg|png|webp|avif)$/

/**
 * Nazwy plików z CMS to losowe UUID, więc treść pod danym adresem nigdy się nie zmienia.
 * Przeglądarka i proxy mogą ją trzymać bez ponownego sprawdzania.
 */
export const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable'

/** Serwuje obraz CMS z prywatnego bucketu Vercel Blob (wspólne dla obu adresów /api/media). */
export async function serveBlobImage(pathname: string | null, ifNoneMatch: string | null) {
  if (!pathname || !BLOB_PATHNAME.test(pathname)) return new NextResponse('Not found', { status: 404 })

  try {
    const result = await get(pathname, {
      access: 'private',
      ifNoneMatch: ifNoneMatch ?? undefined,
    })
    if (!result) return new NextResponse('Not found', { status: 404 })

    const headers = {
      ETag: result.blob.etag,
      'Cache-Control': IMMUTABLE_CACHE,
      'X-Content-Type-Options': 'nosniff',
    }
    if (result.statusCode === 304) return new NextResponse(null, { status: 304, headers })
    return new NextResponse(result.stream, { headers: { ...headers, 'Content-Type': result.blob.contentType } })
  } catch (e) {
    console.error('[media] error', e)
    return new NextResponse('Not found', { status: 404 })
  }
}
