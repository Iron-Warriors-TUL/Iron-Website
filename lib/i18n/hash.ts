import { createHash } from 'node:crypto'

/** Klucz tłumaczenia: skrót polskiego tekstu źródłowego. */
export function sourceHash(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}
