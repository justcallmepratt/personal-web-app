import { render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import CommandPalette from '@/components/layout/CommandPalette'
import { resetSfxEngine, setSfx } from '@/lib/sfx'
import { extraDestinations, matchesQuery, navLinks, OPEN_PALETTE_EVENT } from '@/lib/nav'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

beforeEach(() => {
  push.mockClear()
  localStorage.clear()
  delete document.documentElement.dataset.fx
})

const dialog = () => document.querySelector('dialog') as HTMLDialogElement
const input = () => screen.getByRole('combobox', { name: 'Jump to a page or run a command' })
const options = () => within(screen.getByRole('listbox', { name: 'Commands' })).getAllByRole('option')

describe('matchesQuery', () => {
  it('matches every word typed, in any order and any case', () => {
    expect(matchesQuery('KAFKA LIVE DEMO /projects/kafka', 'demo kaf')).toBe(true)
    expect(matchesQuery('RESUME /resume', 'resume pdf')).toBe(false)
    expect(matchesQuery('HOME /', '  ')).toBe(true)
  })
})

describe('CommandPalette', () => {
  it('stays closed until asked for, and ignores a plain "k"', async () => {
    render(<CommandPalette />)
    expect(dialog().open).toBe(false)
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    await userEvent.keyboard('k')
    expect(dialog().open).toBe(false)
  })

  it('opens on Ctrl+K and on ⌘K with the filter focused, and toggles shut again', async () => {
    render(<CommandPalette />)
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(dialog().open).toBe(true)
    expect(input()).toHaveFocus()
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(dialog().open).toBe(false)
    await userEvent.keyboard('{Meta>}k{/Meta}')
    expect(dialog().open).toBe(true)
  })

  it('opens from the status bar event and lists every page plus the FX switch', () => {
    render(<CommandPalette />)
    act(() => { window.dispatchEvent(new Event(OPEN_PALETTE_EVENT)) })
    expect(dialog()).toHaveAccessibleName('Command palette')
    expect(options()).toHaveLength(navLinks.length + extraDestinations.length + 2)
    expect(screen.getByRole('option', { name: /VISUAL EFFECTS: TURN OFF/ })).toBeInTheDocument()
  })

  it('opens while a form field has focus, and hands focus back on Escape', async () => {
    render(<><input aria-label="Message" /><CommandPalette /></>)
    const field = screen.getByRole('textbox', { name: 'Message' })
    field.focus()
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(input()).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(dialog().open).toBe(false)
    expect(field).toHaveFocus()
  })

  it('filters as you type and says how many results are left', async () => {
    render(<CommandPalette />)
    await userEvent.keyboard('{Control>}k{/Control}')
    await userEvent.type(input(), 'kafka')
    expect(options()).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('1 result')
    await userEvent.type(input(), 'zzz')
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent('// No match //')
    await userEvent.keyboard('{Enter}')
    expect(push).not.toHaveBeenCalled()
  })

  it('moves the selection with the arrow keys, wrapping at both ends', async () => {
    render(<CommandPalette />)
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(options()[0]).toHaveAttribute('aria-selected', 'true')
    expect(input()).toHaveAttribute('aria-activedescendant', options()[0].id)
    await userEvent.keyboard('{ArrowDown}')
    expect(options()[1]).toHaveAttribute('aria-selected', 'true')
    expect(input()).toHaveAttribute('aria-activedescendant', options()[1].id)
    await userEvent.keyboard('{ArrowUp}{ArrowUp}')
    expect(options().at(-1)).toHaveAttribute('aria-selected', 'true')
  })

  it('goes to the selected page on Enter and closes', async () => {
    render(<CommandPalette />)
    await userEvent.keyboard('{Control>}k{/Control}')
    await userEvent.type(input(), 'skills{Enter}')
    expect(push).toHaveBeenCalledWith('/skills')
    expect(dialog().open).toBe(false)
  })

  it('runs a command on click', async () => {
    render(<CommandPalette />)
    await userEvent.keyboard('{Control>}k{/Control}')
    await userEvent.click(screen.getByRole('option', { name: /CONTACT/ }))
    expect(push).toHaveBeenCalledWith('/contact')
    expect(dialog().open).toBe(false)
  })

  it('switches visual effects off and on', async () => {
    render(<CommandPalette />)
    await userEvent.keyboard('{Control>}k{/Control}')
    await userEvent.type(input(), 'effects{Enter}')
    expect(document.documentElement.dataset.fx).toBe('off')
    expect(localStorage.getItem('fx')).toBe('off')
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(input()).toHaveValue('')
    await userEvent.click(screen.getByRole('option', { name: /VISUAL EFFECTS: TURN ON/ }))
    expect(document.documentElement.dataset.fx).toBeUndefined()
  })

  it('closes when the backdrop is clicked and is left off paper', async () => {
    render(<CommandPalette />)
    await userEvent.keyboard('{Control>}k{/Control}')
    await userEvent.click(dialog())
    expect(dialog().open).toBe(false)
    expect(dialog()).toHaveClass('print:hidden')
  })
})

describe('CommandPalette sounds', () => {
  it('plays open and close blips when SFX is on', async () => {
    const started = vi.fn()
    const param = { setValueAtTime() { return this }, linearRampToValueAtTime() { return this }, exponentialRampToValueAtTime() { return this } }
    vi.stubGlobal('AudioContext', class {
      state = 'running'; currentTime = 0; destination = {}
      resume() { return Promise.resolve() }
      createGain() { return { gain: param, connect: (n: unknown) => n } }
      createOscillator() { return { type: '', frequency: param, connect: (n: unknown) => n, start: started, stop() {} } }
    })
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
    setSfx(true)
    render(<CommandPalette />)
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(started).toHaveBeenCalledTimes(1)
    await userEvent.keyboard('{Escape}')
    expect(started).toHaveBeenCalledTimes(2)
    setSfx(false)
    resetSfxEngine()
    vi.unstubAllGlobals()
  })

  it('stays silent with SFX off', async () => {
    const ctor = vi.fn()
    vi.stubGlobal('AudioContext', ctor)
    render(<CommandPalette />)
    await userEvent.keyboard('{Control>}k{/Control}')
    await userEvent.keyboard('{Escape}')
    expect(ctor).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
