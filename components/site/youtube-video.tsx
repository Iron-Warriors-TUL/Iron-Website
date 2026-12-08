'use client'

import { useT } from '@/components/site/i18n-provider'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { cn } from '@/lib/utils'
import { isHttpsUrl, isSafePath } from '@/lib/safe-url'
import { FillImage } from './smart-image'

type BackdropProps = {
  videoId: string
  start?: number
  end?: number
  poster?: string
  /** Pierwsza klatka filmu wygenerowana na serwerze (lib/video-poster.ts) – ma pierwszeństwo przed posterem. */
  frame?: string | null
  /** Poster jest pierwszym, największym obrazem strony (hero) – ładuj go z wysokim priorytetem. */
  priority?: boolean
  className?: string
}

/** Adres osadzenia bez ciasteczek śledzących (domena jest dozwolona w CSP frame-src). */
const EMBED_ORIGIN = 'https://www.youtube-nocookie.com/embed/'

/**
 * Odtwarzacz YouTube to ok. 1–2 MB skryptów. Dołączamy go dopiero po zdarzeniu `load`
 * i w chwili bezczynności przeglądarki, żeby nie spowalniał pierwszego wyświetlenia
 * strony. Film niżej na stronie (np. sekcja „Dołącz”) czeka dodatkowo, aż sekcja
 * zbliży się do widoku. Przy włączonym oszczędzaniu danych zostaje sam poster.
 */
function useDeferredEmbed(target: RefObject<HTMLElement | null>, waitForView: boolean) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (connection?.saveData) return

    let idleId: number | undefined
    let timeoutId: number | undefined
    let observer: IntersectionObserver | undefined
    const show = () => {
      if (typeof window.requestIdleCallback === 'function') idleId = window.requestIdleCallback(() => setReady(true), { timeout: 1500 })
      else timeoutId = window.setTimeout(() => setReady(true), 200)
    }
    const start = () => {
      const element = target.current
      if (!waitForView || !element || !('IntersectionObserver' in window)) return show()
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return
          observer?.disconnect()
          show()
        },
        { rootMargin: '300px 0px' },
      )
      observer.observe(element)
    }

    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })

    return () => {
      window.removeEventListener('load', start)
      observer?.disconnect()
      if (idleId !== undefined) window.cancelIdleCallback(idleId)
      if (timeoutId !== undefined) window.clearTimeout(timeoutId)
    }
  }, [target, waitForView])

  return ready
}

/**
 * Proporcje obrazu w filmie tła. Film na YouTube ma ramkę 16:9, ale sam obraz jest
 * kinowy (~2.5:1) z wbudowanymi czarnymi pasami u góry i dołu. Skalujemy iframe tak,
 * żeby to właśnie obraz (a nie ramka z pasami) pokrywał sekcję. +2% zapasu chowa krawędzie.
 */
const CONTENT_RATIO = 2.5

/**
 * Śledzi stan odtwarzacza przez API postMessage YouTube (enablejsapi=1) i zwraca true,
 * gdy film faktycznie gra. Do tego czasu iframe jest niewidoczny, a pod nim widać poster,
 * więc zamiast czarnego prostokąta ładującego się odtwarzacza użytkownik widzi zdjęcie.
 * Jeśli film nie ruszy (np. przeglądarka zablokuje autoodtwarzanie), zostaje sam poster.
 */
function useIframePlaying(iframe: RefObject<HTMLIFrameElement | null>, active: boolean) {
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!active) return
    const origin = new URL(EMBED_ORIGIN).origin
    let revealId: number | undefined
    let pingId: number | undefined

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== iframe.current?.contentWindow) return
      let data: { event?: string; info?: unknown }
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
      } catch {
        return
      }
      const info = data?.info
      const state =
        data?.event === 'onStateChange' ? info : data?.event === 'infoDelivery' && info && typeof info === 'object' ? (info as { playerState?: unknown }).playerState : undefined
      if (state !== 1 || revealId !== undefined) return
      window.clearInterval(pingId)
      // Krótki zapas, żeby pierwsza klatka zdążyła się wyrenderować, zanim iframe stanie się widoczny.
      revealId = window.setTimeout(() => setPlaying(true), 250)
    }

    // Odtwarzacz zaczyna wysyłać zdarzenia dopiero po komunikacie „listening”; ponawiamy go,
    // bo pierwsze wiadomości mogą trafić, zanim skrypt odtwarzacza się zainicjuje.
    const ping = () => iframe.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), origin)
    window.addEventListener('message', onMessage)
    ping()
    pingId = window.setInterval(ping, 400)

    return () => {
      window.removeEventListener('message', onMessage)
      window.clearInterval(pingId)
      if (revealId !== undefined) window.clearTimeout(revealId)
    }
  }, [iframe, active])

  return playing
}

/** Odtwarzacz YouTube używany jako tło sekcji - zawsze niemy i zapętlony. */
export function YouTubeBackdrop({ videoId, start, end, poster, frame, priority = false, className }: BackdropProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const ready = useDeferredEmbed(rootRef, !priority)
  const playing = useIframePlaying(iframeRef, ready)
  const params = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    controls: '0',
    loop: '1',
    playlist: videoId,
    rel: '0',
    playsinline: '1',
    cc_load_policy: '0',
    iv_load_policy: '3',
    disablekb: '1',
    fs: '0',
    modestbranding: '1',
    enablejsapi: '1',
  })
  // iframe powstaje dopiero po stronie klienta (ready), więc window jest już dostępne.
  if (ready) params.set('origin', window.location.origin)
  if (start !== undefined) params.set('start', String(start))
  if (end !== undefined) params.set('end', String(end))
  const safePoster = poster && (isSafePath(poster) || isHttpsUrl(poster)) ? poster : null
  const safeFrame = frame && isSafePath(frame) ? frame : null
  // Klatka i odtwarzacz mają identyczną geometrię, więc przejście ze zdjęcia na film jest niewidoczne.
  const videoBox = { width: `max(102cqw, ${CONTENT_RATIO * 102}cqh)`, height: `max(${CONTENT_RATIO * 102 * 0.5625}cqh, 57.375cqw)` }
  const videoBoxClass = 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2'

  return (
    // container-type: size pozwala liczyć wymiary filmu względem sekcji (cqw/cqh), a nie okna:
    // film 16:9 zawsze ją pokrywa (jak object-fit: cover), bez czarnych pasów.
    <div
      ref={rootRef}
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
      style={{ containerType: 'size' }}
      aria-hidden="true"
    >
      {safeFrame ? (
        <div className={videoBoxClass} style={videoBox}>
          <FillImage src={safeFrame} alt="" sizes="100vw" priority={priority} />
        </div>
      ) : (
        safePoster && <FillImage src={safePoster} alt="" sizes="100vw" priority={priority} />
      )}
      {ready && (
        <iframe
          ref={iframeRef}
          className={cn(
            videoBoxClass,
            'border-0 transition-opacity duration-700',
            playing ? 'opacity-100' : 'opacity-0',
          )}
          style={videoBox}
          src={`${EMBED_ORIGIN}${encodeURIComponent(videoId)}?${params.toString()}`}
          title=""
          tabIndex={-1}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen={false}
        />
      )}
    </div>
  )
}

type EmbedProps = {
  videoId: string
  className?: string
}

/** Zwykły odtwarzacz osadzony w treści (z kontrolkami, ale bez dźwięku przy starcie). */
export function YouTubeEmbed({ videoId, className }: EmbedProps) {
  const t = useT()
  const params = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    controls: '1',
    rel: '0',
    playsinline: '0',
    loop: '1',
    playlist: videoId,
    cc_load_policy: '0',
  })

  return (
    <div className={cn('relative aspect-video w-full overflow-hidden bg-black', className)}>
      <iframe
        className="absolute inset-0 h-full w-full border-0"
        src={`${EMBED_ORIGIN}${encodeURIComponent(videoId)}?${params.toString()}`}
        title={t('Film Iron Warriors')}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  )
}
