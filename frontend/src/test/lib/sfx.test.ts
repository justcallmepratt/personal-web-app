import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setFx } from '@/lib/fx'
import { playSfx, resetSfxEngine, SFX_STORAGE_KEY, sfxEnabled, setSfx, useSfx, useSfxMuted } from '@/lib/sfx'

const root = document.documentElement

// jsdom has no Web Audio: a minimal stand-in that records what was asked of it.
const made: FakeContext[] = []
const oscillators: FakeOscillator[] = []
const gains: FakeGain[] = []

class FakeParam {
  calls: Array<[string, ...number[]]> = []
  value = 0
  setValueAtTime(v: number, t: number) { this.calls.push(['set', v, t]); return this }
  linearRampToValueAtTime(v: number, t: number) { this.calls.push(['linear', v, t]); return this }
  exponentialRampToValueAtTime(v: number, t: number) { this.calls.push(['exp', v, t]); return this }
}
class FakeOscillator {
  type = 'sine'
  frequency = new FakeParam()
  start = vi.fn()
  stop = vi.fn()
  connect = vi.fn((n: unknown) => n)
  constructor() { oscillators.push(this) }
}
class FakeGain {
  gain = new FakeParam()
  connect = vi.fn((n: unknown) => n)
  constructor() { gains.push(this) }
}
class FakeContext {
  state = 'running'
  currentTime = 1
  destination = {}
  resume = vi.fn(() => Promise.resolve())
  constructor() { made.push(this) }
  createOscillator() { return new FakeOscillator() }
  createGain() { return new FakeGain() }
}

const stubReducedMotion = (matches: boolean) =>
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches })))

beforeEach(() => {
  localStorage.clear()
  delete root.dataset.fx
  made.length = 0
  oscillators.length = 0
  gains.length = 0
  resetSfxEngine()
  vi.stubGlobal('AudioContext', FakeContext)
  stubReducedMotion(false)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  setSfx(false)
})

describe('sfx store', () => {
  it('is off by default and only the exact value "on" enables it', () => {
    expect(sfxEnabled()).toBe(false)
    localStorage.setItem(SFX_STORAGE_KEY, 'yes')
    expect(sfxEnabled()).toBe(false)
    localStorage.setItem(SFX_STORAGE_KEY, 'on')
    expect(sfxEnabled()).toBe(true)
  })

  it('saves the choice and updates subscribers', () => {
    const { result } = renderHook(() => useSfx())
    expect(result.current).toBe(false)
    act(() => setSfx(true))
    expect(result.current).toBe(true)
    expect(localStorage.getItem('sfx')).toBe('on')
    act(() => setSfx(false))
    expect(result.current).toBe(false)
    expect(localStorage.getItem('sfx')).toBe('off')
  })

  it('still holds the choice in the page when storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(() => setSfx(true)).not.toThrow()
    expect(sfxEnabled()).toBe(true)
  })
})

describe('sfx store across tabs', () => {
  it('follows a storage event for the sfx key and drops the in-memory override', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    const { result } = renderHook(() => useSfx())
    act(() => setSfx(true))
    expect(result.current).toBe(true)
    vi.restoreAllMocks()
    localStorage.setItem(SFX_STORAGE_KEY, 'off')
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: SFX_STORAGE_KEY })) })
    expect(result.current).toBe(false)
  })

  it('also reacts to a storage event with a null key (storage cleared)', () => {
    localStorage.setItem(SFX_STORAGE_KEY, 'on')
    const { result } = renderHook(() => useSfx())
    expect(result.current).toBe(true)
    localStorage.clear()
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: null })) })
    expect(result.current).toBe(false)
  })
})

describe('useSfxMuted', () => {
  it('is true only while SFX is on and FX is off, and reacts to the FX switch', () => {
    setSfx(true)
    const { result } = renderHook(() => useSfxMuted())
    expect(result.current).toBe(false)
    act(() => setFx(false))
    expect(result.current).toBe(true)
    act(() => setFx(true))
    expect(result.current).toBe(false)
  })

  it('is false while SFX itself is off', () => {
    const { result } = renderHook(() => useSfxMuted())
    act(() => setFx(false))
    expect(result.current).toBe(false)
  })

  it('ignores reduced motion', () => {
    setSfx(true)
    stubReducedMotion(true)
    const { result } = renderHook(() => useSfxMuted())
    expect(result.current).toBe(false)
  })
})

describe('playSfx', () => {
  it('builds a new context when the cached one is closed', () => {
    setSfx(true)
    playSfx('select')
    made[0].state = 'closed'
    playSfx('select')
    expect(made).toHaveLength(2)
    expect(oscillators).toHaveLength(2)
  })

  it('resumes an interrupted context', () => {
    setSfx(true)
    playSfx('select')
    made[0].state = 'interrupted'
    playSfx('select')
    expect(made[0].resume).toHaveBeenCalledTimes(1)
  })

  it('makes no AudioContext while SFX is off', () => {
    playSfx('select')
    expect(made).toHaveLength(0)
  })

  it('creates one context lazily, starts an oscillator, and reuses the context', () => {
    setSfx(true)
    expect(made).toHaveLength(0)
    playSfx('select')
    expect(made).toHaveLength(1)
    expect(oscillators).toHaveLength(1)
    expect(oscillators[0].start).toHaveBeenCalledTimes(1)
    playSfx('select')
    expect(made).toHaveLength(1)
    expect(oscillators).toHaveLength(2)
  })

  it('resumes a suspended context', () => {
    setSfx(true)
    playSfx('select')
    made[0].state = 'suspended'
    playSfx('select')
    expect(made[0].resume).toHaveBeenCalledTimes(1)
  })

  it.each(['select', 'open', 'close', 'on'] as const)('%s is short and quiet with a soft envelope', (name) => {
    setSfx(true)
    playSfx(name)
    const [calls] = [gains[0].gain.calls]
    const peak = Math.max(...calls.map((c) => c[1]))
    expect(peak).toBeGreaterThan(0)
    expect(peak).toBeLessThanOrEqual(0.05)
    expect(calls[0]).toEqual(['set', 0, 1]) // starts silent
    const stopAt = oscillators[0].stop.mock.calls[0][0] as number
    expect(stopAt - 1).toBeLessThanOrEqual(0.08 + 1e-9)
    expect(stopAt - 1).toBeGreaterThan(0.02)
  })

  it('is silent with FX off', () => {
    setSfx(true)
    setFx(false)
    playSfx('select')
    expect(made).toHaveLength(0)
  })

  it('still plays under prefers-reduced-motion while FX is on', () => {
    setSfx(true)
    stubReducedMotion(true)
    playSfx('select')
    expect(made).toHaveLength(1)
    expect(oscillators).toHaveLength(1)
  })

  it('checks the gates at play time', () => {
    setSfx(true)
    playSfx('select')
    setFx(false)
    playSfx('select')
    expect(oscillators).toHaveLength(1)
  })

  it('does nothing where AudioContext is missing', () => {
    vi.stubGlobal('AudioContext', undefined)
    setSfx(true)
    expect(() => playSfx('select')).not.toThrow()
  })

  it('does not throw when the context cannot be built or played', () => {
    setSfx(true)
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('nope') } })
    expect(() => playSfx('select')).not.toThrow()
    resetSfxEngine()
    vi.stubGlobal('AudioContext', class extends FakeContext {
      createOscillator(): FakeOscillator { throw new Error('nope') }
    })
    expect(() => playSfx('select')).not.toThrow()
  })

  it('does not throw when resume() rejects', async () => {
    setSfx(true)
    playSfx('select')
    made[0].state = 'suspended'
    made[0].resume.mockImplementation(() => Promise.reject(new Error('blocked')))
    expect(() => playSfx('select')).not.toThrow()
    await Promise.resolve()
  })
})
