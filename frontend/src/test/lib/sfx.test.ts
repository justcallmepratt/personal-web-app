import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setFx } from '@/lib/fx'
import { playSfx, resetSfxEngine, SFX_STORAGE_KEY, sfxEnabled, setSfx, useSfx } from '@/lib/sfx'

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

describe('playSfx', () => {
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

  it('is silent under prefers-reduced-motion', () => {
    setSfx(true)
    stubReducedMotion(true)
    playSfx('select')
    expect(made).toHaveLength(0)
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
