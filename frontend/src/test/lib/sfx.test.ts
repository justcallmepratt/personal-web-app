import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setFx } from '@/lib/fx'
import { playSfx, resetSfxEngine, SFX_MASTER_GAIN, SFX_STORAGE_KEY, sfxEnabled, setSfx, useSfx, useSfxMuted } from '@/lib/sfx'

const root = document.documentElement

// jsdom has no Web Audio: a minimal stand-in that records what was asked of it.
const made: FakeContext[] = []
const oscillators: FakeSource[] = []
const sources: FakeSource[] = []
const gains: FakeGain[] = []
const buffers: unknown[] = []

class FakeParam {
  calls: Array<[string, ...number[]]> = []
  value = 0
  setValueAtTime(v: number, t: number) { this.calls.push(['set', v, t]); return this }
  linearRampToValueAtTime(v: number, t: number) { this.calls.push(['linear', v, t]); return this }
  exponentialRampToValueAtTime(v: number, t: number) { this.calls.push(['exp', v, t]); return this }
}
class FakeSource {
  type = 'sine'
  buffer: unknown = null
  frequency = new FakeParam()
  onended: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn()
  connect = vi.fn((n: unknown) => n)
  disconnect = vi.fn()
}
class FakeOscillator extends FakeSource {
  constructor() { super(); oscillators.push(this); sources.push(this) }
}
class FakeBufferSource extends FakeSource {
  constructor() { super(); sources.push(this) }
}
class FakeGain {
  gain = new FakeParam()
  connect = vi.fn((n: unknown) => n)
  disconnect = vi.fn()
  constructor() { gains.push(this) }
}
class FakeNode {
  type = ''
  frequency = new FakeParam()
  delayTime = new FakeParam()
  threshold = new FakeParam()
  ratio = new FakeParam()
  attack = new FakeParam()
  release = new FakeParam()
  connect = vi.fn((n: unknown) => n)
  disconnect = vi.fn()
}
class FakeContext {
  state = 'running'
  currentTime = 1
  sampleRate = 44100
  destination = {}
  resume = vi.fn(() => Promise.resolve())
  constructor() { made.push(this) }
  createOscillator() { return new FakeOscillator() }
  createBufferSource() { return new FakeBufferSource() }
  createGain() { return new FakeGain() }
  createBiquadFilter() { return new FakeNode() }
  createDelay() { return new FakeNode() }
  createDynamicsCompressor() { return new FakeNode() }
  createBuffer(_channels: number, length: number) {
    const buffer = { getChannelData: () => new Float32Array(length) }
    buffers.push(buffer)
    return buffer
  }
}

const stubReducedMotion = (matches: boolean) =>
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches })))

beforeEach(() => {
  localStorage.clear()
  delete root.dataset.fx
  made.length = 0
  oscillators.length = 0
  sources.length = 0
  gains.length = 0
  buffers.length = 0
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
    expect(sources).toHaveLength(2)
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

  it('creates one context lazily, starts a source, and reuses the context', () => {
    setSfx(true)
    expect(made).toHaveLength(0)
    playSfx('select')
    expect(made).toHaveLength(1)
    expect(sources).toHaveLength(1)
    expect(sources[0].start).toHaveBeenCalledTimes(1)
    playSfx('select')
    expect(made).toHaveLength(1)
    expect(sources).toHaveLength(2)
  })

  it('resumes a suspended context', () => {
    setSfx(true)
    playSfx('select')
    made[0].state = 'suspended'
    playSfx('select')
    expect(made[0].resume).toHaveBeenCalledTimes(1)
  })

  it.each(['select', 'open', 'close', 'on'] as const)('%s schedules sources, stops them and cleans up', (name) => {
    setSfx(true)
    playSfx(name)
    expect(sources.length).toBeGreaterThan(0)
    for (const src of sources) {
      expect(src.start).toHaveBeenCalledTimes(1)
      expect(src.stop).toHaveBeenCalledTimes(1)
      const stopAt = src.stop.mock.calls[0][0] as number
      expect(stopAt - 1).toBeLessThanOrEqual(0.25)
      expect(stopAt).toBeGreaterThan(src.start.mock.calls[0][0] as number)
      expect(src.onended).toBeTypeOf('function')
      src.onended?.()
      expect(src.disconnect).toHaveBeenCalled()
    }
  })

  it.each(['select', 'open', 'close', 'on'] as const)('%s is quiet: soft envelopes that never reach zero', (name) => {
    setSfx(true)
    playSfx('select') // builds the shared engine so its gains can be told apart
    const engineGains = gains.length
    playSfx(name)
    const voices = gains.slice(engineGains)
    expect(voices.length).toBeGreaterThan(0)
    let loudest = 0
    for (const g of voices) {
      const values = g.gain.calls.map((c) => c[1])
      expect(Math.min(...values)).toBeGreaterThan(0)
      expect(g.gain.calls[0][0]).toBe('set')
      expect(g.gain.calls.at(-1)?.[0]).toBe('exp')
      loudest += Math.max(...values)
    }
    // Layers of one sound together, after the master gain, stay under the old blips' 0.05.
    expect(loudest * SFX_MASTER_GAIN).toBeLessThanOrEqual(0.05)
  })

  it('caps the master gain and routes through a compressor to the destination', () => {
    setSfx(true)
    playSfx('open')
    const master = gains.find((g) => g.gain.value === SFX_MASTER_GAIN)
    expect(master).toBeDefined()
    expect(SFX_MASTER_GAIN).toBeLessThanOrEqual(0.8)
    expect(Math.max(...gains.map((g) => g.gain.value))).toBeLessThanOrEqual(SFX_MASTER_GAIN)
  })

  it('builds the noise buffer once and reuses it for every hat', () => {
    setSfx(true)
    playSfx('select')
    playSfx('select')
    playSfx('open')
    playSfx('close')
    expect(buffers).toHaveLength(1)
    const hats = sources.filter((s) => s.buffer !== null)
    expect(hats.length).toBe(4)
    expect(new Set(hats.map((s) => s.buffer)).size).toBe(1)
  })

  it('makes no nodes at all while muted or while FX is off', () => {
    playSfx('select')
    setSfx(true)
    setFx(false)
    playSfx('open')
    expect(made).toHaveLength(0)
    expect(gains).toHaveLength(0)
    expect(sources).toHaveLength(0)
  })

  it('the on sound is three short stepped square ticks', () => {
    setSfx(true)
    playSfx('on')
    expect(oscillators).toHaveLength(3)
    expect(oscillators.every((o) => o.type === 'square')).toBe(true)
    const starts = oscillators.map((o) => o.start.mock.calls[0][0] as number)
    expect(starts[1]).toBeGreaterThan(starts[0])
    expect(starts[2]).toBeGreaterThan(starts[1])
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
    expect(sources).toHaveLength(1)
  })

  it('checks the gates at play time', () => {
    setSfx(true)
    playSfx('select')
    setFx(false)
    playSfx('select')
    expect(sources).toHaveLength(1)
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
      createBufferSource(): FakeBufferSource { throw new Error('nope') }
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
