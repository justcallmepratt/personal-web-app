import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bootPlaying, fxEnabled, motionAllowed, setFx, useFx } from '@/lib/fx'
import { BOOT_STORAGE_KEY, FX_INIT_SCRIPT, FX_STORAGE_KEY } from '@/lib/fxScript'

const root = document.documentElement
const runInitScript = () => new Function(FX_INIT_SCRIPT)()

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  delete root.dataset.fx
  delete root.dataset.booted
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('FX_INIT_SCRIPT', () => {
  it('leaves a first visit unmarked so the boot screen plays, and records it', () => {
    runInitScript()
    expect(root.dataset.booted).toBeUndefined()
    expect(root.dataset.fx).toBeUndefined()
    expect(sessionStorage.getItem(BOOT_STORAGE_KEY)).toBe('1')
  })

  it('marks later loads in the same tab as booted', () => {
    runInitScript()
    runInitScript()
    expect(root.dataset.booted).toBe('1')
  })

  it('restores a saved FX-off choice', () => {
    localStorage.setItem(FX_STORAGE_KEY, 'off')
    runInitScript()
    expect(root.dataset.fx).toBe('off')
  })

  it('does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(runInitScript).not.toThrow()
    expect(root.dataset.fx).toBeUndefined()
  })
})

describe('setFx / useFx', () => {
  it('switches the attribute, saves the choice and updates subscribers', () => {
    const { result } = renderHook(() => useFx())
    expect(result.current).toBe(true)

    act(() => setFx(false))
    expect(result.current).toBe(false)
    expect(fxEnabled()).toBe(false)
    expect(root.dataset.fx).toBe('off')
    expect(localStorage.getItem(FX_STORAGE_KEY)).toBe('off')

    act(() => setFx(true))
    expect(result.current).toBe(true)
    expect(root.dataset.fx).toBeUndefined()
    expect(localStorage.getItem(FX_STORAGE_KEY)).toBe('on')
  })

  it('still switches when the choice cannot be saved', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => setFx(false)).not.toThrow()
    expect(fxEnabled()).toBe(false)
  })
})

describe('motionAllowed / bootPlaying', () => {
  const stubReducedMotion = (matches: boolean) =>
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches })))

  it('allows motion by default, including where matchMedia is missing', () => {
    expect(motionAllowed()).toBe(true)
    stubReducedMotion(false)
    expect(motionAllowed()).toBe(true)
  })

  it('refuses motion when the OS asks for reduced motion or FX is off', () => {
    stubReducedMotion(true)
    expect(motionAllowed()).toBe(false)
    stubReducedMotion(false)
    setFx(false)
    expect(motionAllowed()).toBe(false)
  })

  it('reports the boot screen as playing until <html> is marked booted', () => {
    expect(bootPlaying()).toBe(true)
    root.dataset.booted = '1'
    expect(bootPlaying()).toBe(false)
  })
})
