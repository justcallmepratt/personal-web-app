'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { motionAllowed, setFx, useFx } from '@/lib/fx'
import { OPEN_PALETTE_EVENT } from '@/lib/nav'
import { playSfx, setSfx, useSfx, useSfxMuted } from '@/lib/sfx'

/** "/projects/kafka" → "PROJECTS/KAFKA"; "/" → "HOME". */
export function sectorLabel(pathname: string): string {
  const path = pathname.replace(/^\/+|\/+$/g, '')
  return path ? path.toUpperCase() : 'HOME'
}

/** Scroll position as 0..1; 0 when the page does not scroll. */
export function scrollProgress(scrollY: number, scrollHeight: number, viewportHeight: number): number {
  const max = scrollHeight - viewportHeight
  if (max <= 0) return 0
  return Math.min(1, Math.max(0, scrollY / max))
}

/** Long-read pages, where the frame steps back so the text has the screen. */
export const QUIET_ROUTES = ['/resume', '/research']

/** "quiet" on long-read pages, "full" everywhere else. */
export function hudDensity(pathname: string): 'quiet' | 'full' {
  const path = pathname.replace(/\/+$/, '') || '/'
  return QUIET_ROUTES.includes(path) ? 'quiet' : 'full'
}

function utcClock(date: Date): string {
  return date.toISOString().slice(11, 19)
}

// The browser's own view of the connection: true until it reports offline.
function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}
const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine !== false, () => true)

/** How long this page took to become usable, from the Navigation Timing API; null when unknown. */
export function pageLoadMs(): number | null {
  const [nav] = (globalThis.performance?.getEntriesByType?.('navigation') ?? []) as PerformanceNavigationTiming[]
  const ms = nav?.domContentLoadedEventEnd
  return typeof ms === 'number' && ms > 0 ? Math.round(ms) : null
}

// The timing entry is filled in once the page has loaded.
function subscribeLoad(onChange: () => void) {
  window.addEventListener('load', onChange)
  return () => window.removeEventListener('load', onChange)
}

// Every readout is real: `build` is the deployed commit (short SHA), the link
// LED follows the browser's online state, and the load time comes from the
// Navigation Timing API.
// The "screen" around the page: a backdrop glow that follows the pointer,
// corner brackets, a scroll gauge and a status bar. Everything but the FX
// button is decorative and hidden from assistive tech. The three buttons need
// a script, so they are hidden (`noscript:`) when scripting is off. Scroll and pointer
// updates write straight to the DOM so they never re-render React.
export default function HudFrame({ build }: { build?: string }) {
  const pathname = usePathname()
  const fxOn = useFx()
  const sfxOn = useSfx()
  const sfxMuted = useSfxMuted()
  const [clock, setClock] = useState<string | null>(null) // null until mounted: no hydration mismatch
  const online = useOnline()
  const loadMs = useSyncExternalStore(subscribeLoad, pageLoadMs, () => null)
  const glowRef = useRef<HTMLDivElement>(null)
  const gaugeRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const percentRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const tick = () => setClock(utcClock(new Date()))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [])

  // Contextual HUD: globals.css dims the decoration under html[data-hud="quiet"].
  useEffect(() => {
    const root = document.documentElement
    if (hudDensity(pathname) === 'quiet') root.dataset.hud = 'quiet'
    else delete root.dataset.hud
    return () => { delete root.dataset.hud }
  }, [pathname])

  // Scroll readouts; re-measured on navigation because the page height changes.
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const p = scrollProgress(window.scrollY, document.documentElement.scrollHeight, window.innerHeight)
      gaugeRef.current?.style.setProperty('--scroll', p.toFixed(4))
      barRef.current?.style.setProperty('--scroll', p.toFixed(4))
      if (percentRef.current) percentRef.current.textContent = String(Math.round(p * 100)).padStart(3, '0')
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    // Page height also changes without a navigation (data loading, filters).
    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [pathname])

  // Pointer glow: mouse and trackpad only, while FX is on and motion is allowed.
  useEffect(() => {
    if (!fxOn || !motionAllowed() || !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return
    const glow = glowRef.current
    if (!glow) return
    const move = (e: PointerEvent) => {
      glow.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`
      glow.dataset.active = 'true'
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      delete glow.dataset.active
    }
  }, [fxOn])

  return (
    <>
      <div aria-hidden="true" className="hud-backdrop print:hidden" />
      <div aria-hidden="true" ref={glowRef} className="cursor-glow print:hidden" />
      <span aria-hidden="true" className="hud-corner hud-corner-tl print:hidden" />
      <span aria-hidden="true" className="hud-corner hud-corner-tr print:hidden" />
      <span aria-hidden="true" className="hud-corner hud-corner-bl print:hidden" />
      <span aria-hidden="true" className="hud-corner hud-corner-br print:hidden" />
      <div aria-hidden="true" ref={gaugeRef} className="hud-gauge print:hidden"><span /></div>

      <aside
        aria-label="Display"
        className="hud-status hud-fringe fixed inset-x-0 bottom-0 z-40 box-content h-8 pb-[env(safe-area-inset-bottom)] flex items-center gap-3 sm:gap-4 px-3 bg-cp-dark/90 backdrop-blur border-t border-cp-border font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-cp-muted print:hidden"
      >
        <div aria-hidden="true" ref={barRef} className="hud-progress" />
        {/* The sector waits for mount (clock set): on a 404 the server renders
            a different pathname than the browser has, which would break hydration. */}
        <span aria-hidden="true" className="truncate">
          <span className="text-cp-yellow">◈</span> sector //<span className="text-cp-text">{clock === null ? '···' : sectorLabel(pathname)}</span>
        </span>
        <span aria-hidden="true" className="hidden sm:inline whitespace-nowrap">
          scroll <span ref={percentRef} className="text-cp-text">000</span>%
        </span>
        <span aria-hidden="true" className="hidden md:inline whitespace-nowrap">
          <span className={online ? 'hud-led' : 'hud-led hud-led-off'} /> {online ? 'link stable' : 'link lost'}
        </span>
        {loadMs !== null && (
          <span aria-hidden="true" className="hidden xl:inline whitespace-nowrap">
            load <span className="text-cp-text">{loadMs}</span>ms
          </span>
        )}
        <span aria-hidden="true" className="hidden md:inline whitespace-nowrap ml-auto">
          {clock ?? '--:--:--'} utc
        </span>
        {build && (
          <span aria-hidden="true" className="hidden lg:inline whitespace-nowrap">
            build <span className="text-cp-text">{build}</span>
          </span>
        )}
        <button
          type="button"
          aria-keyshortcuts="Control+K Meta+K"
          data-sfx-silent
          onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
          className="ml-auto md:ml-0 noscript:hidden inline-flex items-center min-h-7 px-2 cursor-pointer uppercase tracking-[0.16em] text-cp-yellow hover:text-cp-teal focus-visible:-outline-offset-2 whitespace-nowrap"
        >
          Jump<span className="sr-only"> to a page</span>
          <span aria-hidden="true" className="hidden sm:inline">&nbsp;[ctrl k]</span>
        </button>
        <button
          type="button"
          aria-pressed={fxOn}
          onClick={() => setFx(!fxOn)}
          className="noscript:hidden inline-flex items-center min-h-7 px-2 cursor-pointer uppercase tracking-[0.16em] text-cp-teal hover:text-cp-yellow focus-visible:-outline-offset-2 whitespace-nowrap"
        >
          FX<span className="sr-only"> visual effects</span>
          <span aria-hidden="true">: {fxOn ? 'on' : 'off'}</span>
        </button>
        <button
          type="button"
          aria-pressed={sfxOn}
          aria-describedby={sfxMuted ? 'sfx-muted-reason' : undefined}
          data-sfx-silent
          onClick={() => {
            setSfx(!sfxOn)
            if (!sfxOn) playSfx('on')
          }}
          className="noscript:hidden inline-flex items-center min-h-7 px-2 cursor-pointer uppercase tracking-[0.16em] text-cp-teal hover:text-cp-yellow focus-visible:-outline-offset-2 whitespace-nowrap"
        >
          SFX<span className="sr-only"> interface sounds</span>
          <span aria-hidden="true">: {sfxOn ? (sfxMuted ? 'muted' : 'on') : 'off'}</span>
          {sfxMuted && <span id="sfx-muted-reason" className="sr-only">muted while effects are off</span>}
        </button>
      </aside>
    </>
  )
}
