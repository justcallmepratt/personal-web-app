import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import GlitchText, { DECODE_STEP_MS, DECODE_STEPS, scramble } from '@/components/ui/GlitchText'
import { BOOT_DURATION_MS } from '@/lib/fx'

describe('GlitchText', () => {
  it('renders text content', () => {
    render(<GlitchText text="Glitch Me" />)
    expect(screen.getByText('Glitch Me')).toBeInTheDocument()
  })

  it('applies data-text attribute with the given text', () => {
    render(<GlitchText text="Glitch Me" />)
    const el = screen.getByText('Glitch Me')
    expect(el).toHaveAttribute('data-text', 'Glitch Me')
  })

  it('renders as span by default', () => {
    render(<GlitchText text="Default Tag" />)
    const el = screen.getByText('Default Tag')
    expect(el.tagName).toBe('SPAN')
  })

  it('renders as h1 when tag=h1', () => {
    render(<GlitchText text="Heading" as="h1" />)
    const el = screen.getByRole('heading', { level: 1, name: 'Heading' })
    expect(el).toBeInTheDocument()
    expect(el.tagName).toBe('H1')
  })
})

describe('GlitchText decode', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    document.documentElement.dataset.booted = '1'
    delete document.documentElement.dataset.fx
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    delete document.documentElement.dataset.booted
  })

  const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

  it('scramble keeps solved characters and spaces and replaces the rest', () => {
    expect(scramble('ab cd', 2, () => 0)).toBe('ab AA')
    expect(scramble('ab cd', 5)).toBe('ab cd')
    expect(scramble('ab cd', 0)).toHaveLength(5)
  })

  it('scrambles over the real text, which keeps its place, then settles', () => {
    const { container } = render(<GlitchText text="Jane Doe" decode />)
    expect(container.textContent).toBe('Jane Doe')

    tick(DECODE_STEP_MS * 2)
    const real = container.querySelector('.invisible')
    const overlay = container.querySelector('[aria-hidden="true"]')
    expect(real).toHaveTextContent('Jane Doe')
    expect(overlay?.textContent).toHaveLength('Jane Doe'.length)
    expect(overlay?.textContent).not.toBe('Jane Doe')

    tick(DECODE_STEP_MS * DECODE_STEPS)
    expect(container.querySelector('.invisible')).toBeNull()
    expect(screen.getByText('Jane Doe')).toHaveAttribute('data-text', 'Jane Doe')
  })

  it('waits for the boot screen on a first visit', () => {
    delete document.documentElement.dataset.booted
    const { container } = render(<GlitchText text="Jane Doe" decode />)
    tick(BOOT_DURATION_MS - 300)
    expect(container.querySelector('.invisible')).toBeNull()
    tick(300 + DECODE_STEP_MS)
    expect(container.querySelector('.invisible')).not.toBeNull()
  })

  it.each([
    ['FX is switched off', () => { document.documentElement.dataset.fx = 'off' }],
    ['the OS asks for reduced motion', () => vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))],
  ])('never scrambles when %s', (_name, arrange) => {
    arrange()
    const { container } = render(<GlitchText text="Jane Doe" decode />)
    tick(DECODE_STEP_MS * 5)
    expect(container.querySelector('.invisible')).toBeNull()
    expect(container.textContent).toBe('Jane Doe')
  })

  it('stops cleanly when unmounted mid-effect', () => {
    const { unmount } = render(<GlitchText text="Jane Doe" decode />)
    tick(DECODE_STEP_MS * 2)
    unmount()
    expect(() => tick(DECODE_STEP_MS * DECODE_STEPS)).not.toThrow()
  })
})
