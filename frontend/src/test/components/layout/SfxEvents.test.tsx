import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SfxEvents from '@/components/layout/SfxEvents'
import { resetSfxEngine, setSfx } from '@/lib/sfx'
import { setFx } from '@/lib/fx'

const made: unknown[] = []
const started = vi.fn()
class FakeParam {
  setValueAtTime() { return this }
  linearRampToValueAtTime() { return this }
  exponentialRampToValueAtTime() { return this }
}
class FakeContext {
  state = 'running'
  currentTime = 0
  destination = {}
  constructor() { made.push(this) }
  resume() { return Promise.resolve() }
  createGain() { return { gain: new FakeParam(), connect: (n: unknown) => n } }
  createOscillator() {
    return { type: '', frequency: new FakeParam(), connect: (n: unknown) => n, start: started, stop: () => {} }
  }
}

function Page() {
  return (
    <>
      <SfxEvents />
      <a href="#x">link <span>inner</span></a>
      <button type="button">press</button>
      <button type="button" disabled>dead</button>
      <button type="button" data-sfx-silent>quiet</button>
      <p>text</p>
    </>
  )
}

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.fx
  made.length = 0
  started.mockClear()
  resetSfxEngine()
  vi.stubGlobal('AudioContext', FakeContext)
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
})

afterEach(() => {
  vi.unstubAllGlobals()
  setSfx(false)
})

describe('SfxEvents', () => {
  it('constructs no AudioContext on click while SFX is off (the default)', async () => {
    render(<Page />)
    await userEvent.click(screen.getByRole('button', { name: 'press' }))
    await userEvent.click(screen.getByRole('link'))
    expect(made).toHaveLength(0)
  })

  it('on a click of a button or link, constructs one context and starts an oscillator', async () => {
    setSfx(true)
    render(<Page />)
    expect(made).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'press' }))
    expect(made).toHaveLength(1)
    expect(started).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByText('inner')) // inside a link
    expect(made).toHaveLength(1)
    expect(started).toHaveBeenCalledTimes(2)
  })

  it('ignores plain text, disabled and opted-out controls', async () => {
    setSfx(true)
    render(<Page />)
    await userEvent.click(screen.getByText('text'))
    await userEvent.click(screen.getByRole('button', { name: 'dead' }))
    await userEvent.click(screen.getByRole('button', { name: 'quiet' }))
    expect(made).toHaveLength(0)
  })

  it('is silent with FX off, but not under reduced motion', async () => {
    setSfx(true)
    render(<Page />)
    setFx(false)
    await userEvent.click(screen.getByRole('button', { name: 'press' }))
    expect(made).toHaveLength(0)
    setFx(true)
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
    await userEvent.click(screen.getByRole('button', { name: 'press' }))
    expect(made).toHaveLength(1)
  })

  it('ignores non-primary and modified clicks', async () => {
    setSfx(true)
    render(<Page />)
    const btn = screen.getByRole('button', { name: 'press' })
    for (const init of [{ button: 1 }, { button: 2 }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }]) {
      btn.dispatchEvent(new MouseEvent('click', { bubbles: true, ...init }))
    }
    expect(made).toHaveLength(0)
    btn.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(made).toHaveLength(1)
  })

  it('lets the click through when the AudioContext throws', async () => {
    setSfx(true)
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('nope') } })
    const onClick = vi.fn()
    render(<Page />)
    screen.getByRole('button', { name: 'press' }).addEventListener('click', onClick)
    await userEvent.click(screen.getByRole('button', { name: 'press' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('removes its listener on unmount', async () => {
    setSfx(true)
    const { unmount } = render(<Page />)
    const btn = screen.getByRole('button', { name: 'press' })
    unmount()
    document.body.append(btn)
    await userEvent.click(btn)
    expect(made).toHaveLength(0)
  })
})
