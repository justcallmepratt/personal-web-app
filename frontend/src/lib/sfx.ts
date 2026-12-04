'use client'

// Opt-in UI sound ("SFX"): short, quiet blips made with the Web Audio API.
// Nothing is loaded or bundled; each sound is one oscillator under a gain
// envelope.
//
// The rules, all checked at play time:
//   - off unless the visitor switched it on (localStorage `sfx` === 'on')
//   - silent while FX is off (sound follows the FX switch alone; reduced
//     motion is about movement, so it does not silence UI sounds)
//   - the AudioContext is built on the first sound that may play, which is
//     always inside a click, never at page load
//   - any Web Audio failure is swallowed: a missing sound must never break
//     the interaction that asked for it

import { useSyncExternalStore } from 'react'
import { FX_EVENT, fxEnabled } from '@/lib/fx'

export const SFX_STORAGE_KEY = 'sfx'
const SFX_EVENT = 'sfx-change'

// Held only when storage cannot be written or read, so the in-page choice
// still works (and still does not survive a reload).
let memoryChoice: boolean | null = null

export function sfxEnabled(): boolean {
  if (memoryChoice !== null) return memoryChoice
  try {
    return localStorage.getItem(SFX_STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

export function setSfx(on: boolean): void {
  try {
    localStorage.setItem(SFX_STORAGE_KEY, on ? 'on' : 'off')
    memoryChoice = null
  } catch {
    memoryChoice = on
  }
  window.dispatchEvent(new Event(SFX_EVENT))
}

function subscribe(onChange: () => void): () => void {
  // Another tab's change arrives as a `storage` event (null key: storage was
  // cleared). It wins over any in-memory fallback held by this tab.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== SFX_STORAGE_KEY) return
    memoryChoice = null
    onChange()
  }
  window.addEventListener(SFX_EVENT, onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(SFX_EVENT, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

function subscribeMuted(onChange: () => void): () => void {
  const unsubscribe = subscribe(onChange)
  window.addEventListener(FX_EVENT, onChange)
  return () => {
    unsubscribe()
    window.removeEventListener(FX_EVENT, onChange)
  }
}

/** True while SFX is on. Server render and first client render say false. */
export function useSfx(): boolean {
  return useSyncExternalStore(subscribe, sfxEnabled, () => false)
}

/**
 * True while SFX is on but nothing can play because FX is off (the same gate
 * playSfx applies). Server render and first client render say false.
 */
export function useSfxMuted(): boolean {
  return useSyncExternalStore(subscribeMuted, () => sfxEnabled() && !fxEnabled(), () => false)
}

export type SfxName = 'select' | 'open' | 'close' | 'on'

interface Voice {
  type: OscillatorType
  /** Start and end frequency in Hz. */
  from: number
  to: number
  /** Seconds; never more than 0.08. */
  duration: number
  /** Peak gain; never more than 0.05. */
  peak: number
}

const VOICES: Record<SfxName, Voice> = {
  select: { type: 'triangle', from: 640, to: 820, duration: 0.05, peak: 0.04 },
  open: { type: 'sine', from: 420, to: 700, duration: 0.07, peak: 0.04 },
  close: { type: 'sine', from: 700, to: 420, duration: 0.07, peak: 0.04 },
  on: { type: 'triangle', from: 520, to: 1040, duration: 0.08, peak: 0.04 },
}

const ATTACK = 0.004

let context: AudioContext | null = null

function audioContextClass(): typeof AudioContext | undefined {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  return w.AudioContext ?? w.webkitAudioContext
}

/** Drop the shared context (tests; a fresh one is built on the next sound). */
export function resetSfxEngine(): void {
  context = null
}

/** Play one sound if SFX is on and FX is not off. Never throws. */
export function playSfx(name: SfxName): void {
  if (!sfxEnabled() || !fxEnabled()) return
  try {
    if (context?.state === 'closed') context = null
    if (!context) {
      const Ctor = audioContextClass()
      if (!Ctor) return
      context = new Ctor()
    }
    if (context.state !== 'running') context.resume().catch(() => {})
    const v = VOICES[name]
    const t = context.currentTime
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = v.type
    osc.frequency.setValueAtTime(v.from, t)
    osc.frequency.exponentialRampToValueAtTime(v.to, t + v.duration)
    // Silent -> peak -> silent, so the wave never starts or stops mid-swing.
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(v.peak, t + ATTACK)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + v.duration)
    osc.connect(gain)
    gain.connect(context.destination)
    osc.start(t)
    osc.stop(t + v.duration)
  } catch {
    // No sound; the interaction itself carries on.
  }
}
