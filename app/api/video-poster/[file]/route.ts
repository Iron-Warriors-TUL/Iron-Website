import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { type NextRequest, NextResponse } from 'next/server'
import { IMMUTABLE_CACHE } from '@/lib/media-response'
import { POSTER_FILE, VIDEO_POSTER_DIR } from '@/lib/video-poster'

/**
 * Serwuje klatki filmów wygenerowane przez lib/video-poster.ts. Trasa tylko odczytuje
 * gotowe pliki – nigdy nie uruchamia generowania, więc nie da się nią obciążyć serwera.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  if (!POSTER_FILE.test(file)) return new NextResponse('Not found', { status: 404 })

  try {
    const bytes = await readFile(join(VIDEO_POSTER_DIR, file))
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': IMMUTABLE_CACHE,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new NextResponse('Not found', { status: 404 })
  }
}
