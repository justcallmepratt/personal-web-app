import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import BootScreen from '@/components/layout/BootScreen'

const boot = (c: HTMLElement) => c.querySelector('.boot-screen')

describe('BootScreen', () => {
  it('is decorative: hidden from assistive tech with nothing focusable', () => {
    const { container } = render(<BootScreen />)
    expect(boot(container)).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('a, button, input, [tabindex]')).toHaveLength(0)
  })

  it('staggers its lines', () => {
    const { container } = render(<BootScreen />)
    const delays = Array.from(container.querySelectorAll<HTMLElement>('.boot-line'), (l) =>
      parseFloat(l.style.animationDelay),
    )
    expect(delays.length).toBeGreaterThan(2)
    expect([...delays].sort((a, b) => a - b)).toEqual(delays)
  })

  it.each([
    ['a key press', () => fireEvent.keyDown(window, { key: 'Tab' })],
    ['a click or tap', () => fireEvent.pointerDown(window)],
  ])('is skipped by %s', (_name, skip) => {
    const { container } = render(<BootScreen />)
    delete document.documentElement.dataset.booted
    skip()
    expect(boot(container)).toBeNull()
    // Later effects (the hero decode) must not keep waiting for the boot.
    expect(document.documentElement.dataset.booted).toBe('1')
  })

  it('removes itself when its own fade-out ends, not when a line finishes', () => {
    const { container } = render(<BootScreen />)
    fireEvent.animationEnd(container.querySelector('.boot-line')!)
    expect(boot(container)).not.toBeNull()
    fireEvent.animationEnd(boot(container)!)
    expect(boot(container)).toBeNull()
    expect(document.documentElement.dataset.booted).toBe('1')
  })
})
