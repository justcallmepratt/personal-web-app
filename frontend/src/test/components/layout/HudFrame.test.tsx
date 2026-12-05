import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HudFrame, { hudDensity, pageLoadMs, scrollProgress, sectorLabel } from '@/components/layout/HudFrame'
import { OPEN_PALETTE_EVENT } from '@/lib/nav'
import { resetSfxEngine, setSfx } from '@/lib/sfx'

let pathname = '/'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))

beforeEach(() => {
  pathname = '/'
  localStorage.clear()
  delete document.documentElement.dataset.fx
})

afterEach(() => {
  vi.restoreAllMocks()
  setSfx(false)
  resetSfxEngine()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('sectorLabel', () => {
  it.each([
    ['/', 'HOME'],
    ['/projects', 'PROJECTS'],
    ['/projects/kafka/', 'PROJECTS/KAFKA'],
  ])('%s → %s', (path, label) => {
    expect(sectorLabel(path)).toBe(label)
  })
})

describe('scrollProgress', () => {
  it('is 0 for a page that does not scroll', () => {
    expect(scrollProgress(0, 600, 800)).toBe(0)
    expect(scrollProgress(0, 800, 800)).toBe(0)
  })

  it('is the scrolled fraction, clamped to 0..1', () => {
    expect(scrollProgress(500, 1800, 800)).toBe(0.5)
    expect(scrollProgress(-20, 1800, 800)).toBe(0)
    expect(scrollProgress(5000, 1800, 800)).toBe(1)
  })
})

describe('HudFrame', () => {
  it('shows the current route as the sector', () => {
    pathname = '/projects/kafka'
    render(<HudFrame />)
    expect(screen.getByText('PROJECTS/KAFKA')).toBeInTheDocument()
  })

  it('renders a placeholder sector on the server, where a 404 has a different pathname', async () => {
    pathname = '/_not-found'
    const { renderToString } = await import('react-dom/server')
    const html = renderToString(<HudFrame />)
    expect(html).toContain('···')
    expect(html).not.toContain('NOT-FOUND')
  })

  it('shows the real connection state and switches when the browser goes offline', () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const { container } = render(<HudFrame />)
    expect(screen.getByText(/link stable/)).toBeInTheDocument()
    expect(container.querySelector('.hud-led')).not.toHaveClass('hud-led-off')

    onLine.mockReturnValue(false)
    act(() => { window.dispatchEvent(new Event('offline')) })
    expect(screen.getByText(/link lost/)).toBeInTheDocument()
    expect(container.querySelector('.hud-led')).toHaveClass('hud-led-off')

    onLine.mockReturnValue(true)
    act(() => { window.dispatchEvent(new Event('online')) })
    expect(screen.getByText(/link stable/)).toBeInTheDocument()
    onLine.mockRestore()
  })

  it('shows the measured page load time, and nothing when the browser has none', () => {
    const entries = vi.spyOn(performance, 'getEntriesByType')
    entries.mockReturnValue([])
    expect(pageLoadMs()).toBeNull()
    const first = render(<HudFrame />)
    expect(screen.queryByText(/^load/)).not.toBeInTheDocument()
    first.unmount()

    entries.mockReturnValue([{ domContentLoadedEventEnd: 412.6 } as PerformanceNavigationTiming])
    expect(pageLoadMs()).toBe(413)
    render(<HudFrame />)
    expect(screen.getByText('413')).toBeInTheDocument()
    entries.mockRestore()
  })

  it('steps back on long-read pages and returns on the others', () => {
    expect(hudDensity('/resume')).toBe('quiet')
    expect(hudDensity('/research/')).toBe('quiet')
    expect(hudDensity('/')).toBe('full')
    expect(hudDensity('/projects/kafka')).toBe('full')

    pathname = '/resume'
    const { rerender, unmount } = render(<HudFrame />)
    expect(document.documentElement.dataset.hud).toBe('quiet')
    pathname = '/projects'
    rerender(<HudFrame />)
    expect(document.documentElement.dataset.hud).toBeUndefined()
    pathname = '/research'
    rerender(<HudFrame />)
    expect(document.documentElement.dataset.hud).toBe('quiet')
    unmount()
    expect(document.documentElement.dataset.hud).toBeUndefined()
  })

  it('opens the command palette from the status bar', async () => {
    const opened = vi.fn()
    window.addEventListener(OPEN_PALETTE_EVENT, opened)
    render(<HudFrame />)
    const jump = screen.getByRole('button', { name: /^Jump\s*to a page$/ })
    expect(jump).toHaveAttribute('aria-keyshortcuts', 'Control+K Meta+K')
    await userEvent.click(jump)
    expect(opened).toHaveBeenCalledTimes(1)
    window.removeEventListener(OPEN_PALETTE_EVENT, opened)
  })

  it('exposes only its three controls to assistive tech', () => {
    render(<HudFrame />)
    const bar = screen.getByRole('complementary', { name: 'Display' })
    expect(screen.getAllByRole('button')).toHaveLength(3)
    for (const child of Array.from(bar.children)) {
      if (child.tagName !== 'BUTTON') expect(child).toHaveAttribute('aria-hidden', 'true')
    }
    for (const el of Array.from(document.querySelectorAll('.hud-backdrop, .cursor-glow, .hud-corner, .hud-gauge'))) {
      expect(el).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it('is a 32px strip with 12px text, and the three controls keep a 28px hit area', () => {
    render(<HudFrame />)
    const bar = screen.getByRole('complementary', { name: 'Display' })
    expect(bar).toHaveClass('h-8', 'text-xs', 'print:hidden')
    expect(bar.className).not.toMatch(/\bh-7\b|text-\[10px\]/)
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveClass('min-h-7', 'px-2')
    }
  })

  it('reserves the strip height on the body and keeps the brackets and scroll padding clear of it', () => {
    const layout = readFileSync(path.resolve(__dirname, '../../../app/layout.tsx'), 'utf8')
    const css = readFileSync(path.resolve(__dirname, '../../../app/globals.css'), 'utf8')
    // 2rem strip + its 1px top border + the iOS home-indicator inset.
    expect(layout).toContain('pb-[calc(2rem+1px+env(safe-area-inset-bottom))]')
    expect(css).toMatch(/\.hud-corner-bl \{ bottom: 38px;/)
    expect(css).toMatch(/\.hud-corner-br \{ bottom: 38px;/)
    expect(css).toMatch(/scroll-padding-bottom:\s*48px/)
  })

  it('toggles FX off and on, and remembers the choice', async () => {
    render(<HudFrame />)
    const toggle = screen.getByRole('button', { name: /^FX\s*visual effects$/ })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.fx).toBe('off')
    expect(localStorage.getItem('fx')).toBe('off')

    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.fx).toBeUndefined()
  })

  it('toggles SFX, announces the state, and remembers the choice', async () => {
    render(<HudFrame />)
    const toggle = screen.getByRole('button', { name: /^SFX\s*interface sounds$/ })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(toggle).toHaveAttribute('data-sfx-silent')
    expect(toggle.className).toContain('whitespace-nowrap')

    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem('sfx')).toBe('on')

    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(localStorage.getItem('sfx')).toBe('off')
  })

  it('reads "SFX: muted" with a reason while SFX is on but FX is off, and follows the FX switch', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
    render(<HudFrame />)
    const toggle = screen.getByRole('button', { name: /^SFX/ })
    await userEvent.click(toggle)
    expect(toggle).toHaveTextContent(': on')
    expect(toggle).not.toHaveAccessibleDescription(/muted/)
    await userEvent.click(screen.getByRole('button', { name: /^FX/ }))
    expect(toggle).toHaveTextContent(': muted')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(toggle).toHaveAccessibleDescription('muted while effects are off')
    await userEvent.click(screen.getByRole('button', { name: /^FX/ }))
    expect(toggle).toHaveTextContent(': on')
  })

  it('keeps reading "SFX: on" under reduced motion', async () => {
    setSfx(true)
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
    render(<HudFrame />)
    expect(screen.getByRole('button', { name: /^SFX/ })).toHaveTextContent(': on')
  })

  it('still toggles SFX when storage throws', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    render(<HudFrame />)
    const toggle = screen.getByRole('button', { name: /^SFX/ })
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    vi.restoreAllMocks()
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
  })

  it('plays the confirming blip only when SFX is switched on', async () => {
    const started = vi.fn()
    const param = { setValueAtTime() { return this }, linearRampToValueAtTime() { return this }, exponentialRampToValueAtTime() { return this } }
    vi.stubGlobal('AudioContext', class {
      state = 'running'; currentTime = 0; destination = {}
      resume() { return Promise.resolve() }
      createGain() { return { gain: param, connect: (n: unknown) => n } }
      createOscillator() { return { type: '', frequency: param, connect: (n: unknown) => n, start: started, stop() {} } }
    })
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
    render(<HudFrame />)
    const toggle = screen.getByRole('button', { name: /^SFX/ })
    await userEvent.click(toggle)
    expect(started).toHaveBeenCalledTimes(1)
    await userEvent.click(toggle)
    expect(started).toHaveBeenCalledTimes(1)
  })

  it('ticks a UTC clock once mounted', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-04T10:20:30Z'))
    render(<HudFrame />)
    expect(screen.getByText(/10:20:30 utc/)).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByText(/10:20:31 utc/)).toBeInTheDocument()
  })

  it('writes scroll progress to the gauge, the bar and the readout', () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(window.innerHeight + 1000)
    render(<HudFrame />)
    const gauge = document.querySelector<HTMLElement>('.hud-gauge')!
    expect(gauge.style.getPropertyValue('--scroll')).toBe('0.0000')

    Object.defineProperty(window, 'scrollY', { value: 250, configurable: true })
    fireEvent.scroll(window)
    expect(gauge.style.getPropertyValue('--scroll')).toBe('0.2500')
    expect(document.querySelector<HTMLElement>('.hud-progress')!.style.getPropertyValue('--scroll')).toBe('0.2500')
    expect(screen.getByText('025')).toBeInTheDocument()
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  })

  describe('pointer glow', () => {
    const stubMedia = (fine: boolean, reducedMotion = false) =>
      vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
        matches: query.includes('prefers-reduced-motion') ? reducedMotion : fine,
      })))
    const stubPointer = (fine: boolean) => stubMedia(fine)
    const glow = () => document.querySelector<HTMLElement>('.cursor-glow')!
    // jsdom's PointerEvent drops the coordinates; a MouseEvent of the same type keeps them.
    const movePointer = (clientX: number, clientY: number) =>
      act(() => { window.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY })) })

    it('follows a mouse and stops when FX is switched off', async () => {
      stubPointer(true)
      render(<HudFrame />)
      movePointer(120, 80)
      expect(glow().style.transform).toBe('translate3d(120px, 80px, 0px)')
      expect(glow().dataset.active).toBe('true')

      await userEvent.click(screen.getByRole('button', { name: /^FX/ }))
      expect(glow().dataset.active).toBeUndefined()
      // The click itself moved the pointer while FX was still on.
      const parked = glow().style.transform
      movePointer(300, 300)
      expect(glow().style.transform).toBe(parked)
    })

    it('stays off when the OS asks for reduced motion', () => {
      stubMedia(true, true)
      render(<HudFrame />)
      movePointer(120, 80)
      expect(glow().dataset.active).toBeUndefined()
    })

    it('stays off on touch devices', () => {
      stubPointer(false)
      render(<HudFrame />)
      movePointer(120, 80)
      expect(glow().dataset.active).toBeUndefined()
    })
  })
})
