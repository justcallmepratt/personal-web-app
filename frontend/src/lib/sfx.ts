'use client'

// Opt-in UI sound ("SFX"): short, quiet house-style percussion made with the
// Web Audio API. Nothing is loaded or bundled; each sound is a few noise or
// oscillator layers under exponential envelopes (see RECIPES below).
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

// ---------------------------------------------------------------------------
// Recipes. Tune the sounds here; nothing else needs to change. Times are in
// seconds, gains are linear (before the master gain), frequencies are in Hz.
// ---------------------------------------------------------------------------

/** White noise through a high-pass: a closed hi-hat tick. */
interface HatLayer { kind: 'hat'; delay: number; highpass: number; decay: number; gain: number }
/** A sine that falls in pitch: a kick-drum style sub thump. */
interface ThumpLayer { kind: 'thump'; from: number; to: number; sweep: number; decay: number; gain: number }
/** Short stepped oscillator ticks, one per frequency. */
interface TicksLayer { kind: 'ticks'; wave: OscillatorType; freqs: number[]; step: number; length: number; gain: number }
type Layer = HatLayer | ThumpLayer | TicksLayer

const RECIPES: Record<SfxName, Layer[]> = {
  // Every ordinary click: a dry, tiny closed hat. Bright, almost no body.
  select: [{ kind: 'hat', delay: 0, highpass: 7500, decay: 0.035, gain: 0.03 }],
  // Palette opens: a soft sub thump dropping 150 -> 45 Hz, a faint hat on top.
  open: [
    { kind: 'thump', from: 150, to: 45, sweep: 0.09, decay: 0.16, gain: 0.05 },
    { kind: 'hat', delay: 0.005, highpass: 8000, decay: 0.03, gain: 0.012 },
  ],
  // Palette closes: the same idea, lighter, shorter and lower.
  close: [
    { kind: 'thump', from: 110, to: 50, sweep: 0.06, decay: 0.09, gain: 0.03 },
    { kind: 'hat', delay: 0, highpass: 9000, decay: 0.02, gain: 0.008 },
  ],
  // SFX switched on: three quick rising square ticks, like a tiny arpeggio.
  on: [{ kind: 'ticks', wave: 'square', freqs: [660, 880, 1320], step: 0.028, length: 0.015, gain: 0.014 }],
}

/** Gain at the end of the chain. Nothing may be louder than the old blips. */
export const SFX_MASTER_GAIN = 0.7
const COMPRESSOR = { threshold: -24, ratio: 4, attack: 0.003, release: 0.1 }
/** The light tail: one shared feedback delay with a low-pass in its loop. */
const TAIL = { delay: 0.11, feedback: 0.25, lowpass: 2500, wet: 0.15, send: 0.5 }

const ATTACK = 0.004
const FLOOR = 0.001
/** Extra time before a source is stopped, so its envelope has finished. */
const SLACK = 0.01

interface Engine {
  ctx: AudioContext
  /** Where every voice connects (dry to the master, send to the tail). */
  input: GainNode
}

let engine: Engine | null = null
let noiseBuffer: AudioBuffer | null = null

function audioContextClass(): typeof AudioContext | undefined {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  return w.AudioContext ?? w.webkitAudioContext
}

/** Drop the shared context and noise (tests; fresh ones are built on the next sound). */
export function resetSfxEngine(): void {
  engine = null
  noiseBuffer = null
}

/** input -> master -> compressor -> out, plus input -> delay loop -> wet -> master. */
function buildEngine(ctx: AudioContext): Engine {
  const input = ctx.createGain()
  const master = ctx.createGain()
  master.gain.value = SFX_MASTER_GAIN
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = COMPRESSOR.threshold
  compressor.ratio.value = COMPRESSOR.ratio
  compressor.attack.value = COMPRESSOR.attack
  compressor.release.value = COMPRESSOR.release
  input.connect(master)
  master.connect(compressor)
  compressor.connect(ctx.destination)

  const send = ctx.createGain()
  send.gain.value = TAIL.send
  const delay = ctx.createDelay(1)
  delay.delayTime.value = TAIL.delay
  const loop = ctx.createBiquadFilter()
  loop.type = 'lowpass'
  loop.frequency.value = TAIL.lowpass
  const feedback = ctx.createGain()
  feedback.gain.value = TAIL.feedback
  const wet = ctx.createGain()
  wet.gain.value = TAIL.wet
  input.connect(send)
  send.connect(delay)
  delay.connect(loop)
  loop.connect(feedback)
  feedback.connect(delay)
  loop.connect(wet)
  wet.connect(master)
  return { ctx, input }
}

/** 100 ms of white noise, built once and shared by every hat. */
function sharedNoise(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer
  const length = Math.ceil(ctx.sampleRate * 0.1) || 4410
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate || 44100)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  noiseBuffer = buffer
  return buffer
}

/** Silent floor -> peak in a few ms -> exponential decay back to the floor. */
function envelope(param: AudioParam, t: number, peak: number, decay: number): void {
  param.setValueAtTime(FLOOR, t)
  param.exponentialRampToValueAtTime(peak, t + ATTACK)
  param.exponentialRampToValueAtTime(FLOOR, t + decay)
}

/** Stop a source after its decay and disconnect everything it used. */
function finish(source: AudioScheduledSourceNode, end: number, nodes: AudioNode[]): void {
  source.onended = () => {
    for (const n of [source, ...nodes]) {
      try { n.disconnect() } catch { /* already disconnected */ }
    }
  }
  source.stop(end + SLACK)
}

function playLayer(e: Engine, layer: Layer, t0: number): void {
  const { ctx, input } = e
  if (layer.kind === 'hat') {
    const t = t0 + layer.delay
    const src = ctx.createBufferSource()
    src.buffer = sharedNoise(ctx)
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = layer.highpass
    const gain = ctx.createGain()
    envelope(gain.gain, t, layer.gain, layer.decay)
    src.connect(hp)
    hp.connect(gain)
    gain.connect(input)
    src.start(t)
    finish(src, t + layer.decay, [hp, gain])
  } else if (layer.kind === 'thump') {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(layer.from, t0)
    osc.frequency.exponentialRampToValueAtTime(layer.to, t0 + layer.sweep)
    const gain = ctx.createGain()
    envelope(gain.gain, t0, layer.gain, layer.decay)
    osc.connect(gain)
    gain.connect(input)
    osc.start(t0)
    finish(osc, t0 + layer.decay, [gain])
  } else {
    layer.freqs.forEach((freq, i) => {
      const t = t0 + i * layer.step
      const osc = ctx.createOscillator()
      osc.type = layer.wave
      osc.frequency.setValueAtTime(freq, t)
      const gain = ctx.createGain()
      envelope(gain.gain, t, layer.gain, layer.length)
      osc.connect(gain)
      gain.connect(input)
      osc.start(t)
      finish(osc, t + layer.length, [gain])
    })
  }
}

/** Play one sound if SFX is on and FX is not off. Never throws. */
export function playSfx(name: SfxName): void {
  if (!sfxEnabled() || !fxEnabled()) return
  try {
    if (engine?.ctx.state === 'closed') engine = null
    if (!engine) {
      const Ctor = audioContextClass()
      if (!Ctor) return
      const ctx = new Ctor()
      engine = buildEngine(ctx)
    }
    const { ctx } = engine
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    const t = ctx.currentTime
    for (const layer of RECIPES[name]) playLayer(engine, layer, t)
  } catch {
    // No sound; the interaction itself carries on.
  }
}
