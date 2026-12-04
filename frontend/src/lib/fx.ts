'use client'

// Visual effects ("FX") switch and first-visit boot flag.
//
// Both live as attributes on <html> so plain CSS can react to them:
//   data-fx="off"   the visitor turned the animated effects off (localStorage)
//   data-booted     the boot screen already played in this tab (sessionStorage)
//
// `FX_INIT_SCRIPT` (lib/fxScript.ts) runs inline before the first paint (see app/layout.tsx), so
// a returning visitor never sees a flash of the boot screen or of effects they
// switched off. Storage can throw (private mode, blocked cookies); every
// access is wrapped and the site simply behaves as a first visit with FX on.

import { useSyncExternalStore } from 'react'
import { FX_STORAGE_KEY } from '@/lib/fxScript'

export { BOOT_DURATION_MS } from '@/lib/fxScript'

export const FX_EVENT = 'fx-change'

export function fxEnabled(): boolean {
  return document.documentElement.dataset.fx !== 'off'
}

export function setFx(on: boolean): void {
  if (on) delete document.documentElement.dataset.fx
  else document.documentElement.dataset.fx = 'off'
  try {
    localStorage.setItem(FX_STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    // Not persisted; the choice still holds until the next full page load.
  }
  window.dispatchEvent(new Event(FX_EVENT))
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(FX_EVENT, onChange)
  return () => window.removeEventListener(FX_EVENT, onChange)
}

/** True while effects are on. Server render and first client render say true. */
export function useFx(): boolean {
  return useSyncExternalStore(subscribe, fxEnabled, () => true)
}

/** Motion is allowed: FX is on and the OS does not ask for reduced motion. */
export function motionAllowed(): boolean {
  if (!fxEnabled()) return false
  return !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
}

/** True while the first-visit boot screen is still covering the page. */
export function bootPlaying(): boolean {
  return !document.documentElement.dataset.booted
}

/** The boot screen finished or was skipped; later effects need not wait for it. */
export function markBooted(): void {
  document.documentElement.dataset.booted = '1'
}
