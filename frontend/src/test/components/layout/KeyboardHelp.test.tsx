import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import CommandPalette from '@/components/layout/CommandPalette'
import KeyboardHelp from '@/components/layout/KeyboardHelp'
import { KEYBOARD_HELP_SHORTCUT_KEY } from '@/lib/keyboardHelp'
import { OPEN_HELP_EVENT } from '@/lib/nav'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.fx
})

const dialogs = () => Array.from(document.querySelectorAll('dialog'))
const help = () => document.querySelector('dialog[aria-labelledby]') as HTMLDialogElement
const switchEl = () => screen.getByRole('switch', { name: /Single-key shortcut/ })

describe('KeyboardHelp', () => {
  it('stays closed until "?" is pressed, then shows a named dialog with a heading', async () => {
    render(<KeyboardHelp />)
    expect(help().open).toBe(false)
    await userEvent.keyboard('?')
    expect(help().open).toBe(true)
    expect(help()).toHaveAccessibleName('Keyboard controls')
    expect(screen.getByRole('heading', { name: 'Keyboard controls' })).toBeInTheDocument()
  })

  it('lists the real controls as key caps with labels', async () => {
    render(<KeyboardHelp />)
    await userEvent.keyboard('?')
    for (const cap of ['Ctrl', '⌘', 'K', '?', 'Esc', 'Tab', 'Shift', 'Enter', '↑', '↓']) {
      expect(screen.getAllByText(cap, { selector: 'kbd' }).length).toBeGreaterThan(0)
    }
    for (const label of ['Jump to a page', 'This help', 'Close a dialog or the mobile menu', 'Move between controls', 'Activate a link or button, or the selected palette result', 'Move through the palette results']) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })

  it.each(['input', 'textarea', 'select', 'editable'])('does not open while typing in a %s', async (kind) => {
    render(
      <>
        <input aria-label="field" />
        <textarea aria-label="area" />
        <select aria-label="pick"><option>a</option></select>
        <div aria-label="editor" role="textbox" contentEditable tabIndex={0} />
        <KeyboardHelp />
      </>,
    )
    const target = { input: 'field', textarea: 'area', select: 'pick', editable: 'editor' }[kind]!
    const el = screen.getByLabelText(target)
    el.focus()
    await userEvent.keyboard('?')
    expect(help().open).toBe(false)
  })

  it.each(['Control', 'Meta', 'Alt'])('does not open with %s held', async (mod) => {
    render(<KeyboardHelp />)
    await userEvent.keyboard(`{${mod}>}?{/${mod}}`)
    expect(help().open).toBe(false)
  })

  it('does not open while another dialog is open', async () => {
    render(<><dialog open aria-label="Other" /><KeyboardHelp /></>)
    await userEvent.keyboard('?')
    expect(help().open).toBe(false)
  })

  it('does not open when the single-key shortcut is turned off', async () => {
    localStorage.setItem(KEYBOARD_HELP_SHORTCUT_KEY, 'off')
    render(<KeyboardHelp />)
    await userEvent.keyboard('?')
    expect(help().open).toBe(false)
    act(() => { window.dispatchEvent(new Event(OPEN_HELP_EVENT)) })
    expect(help().open).toBe(true)
    expect(switchEl()).toHaveAttribute('aria-checked', 'false')
    expect(switchEl()).toHaveTextContent('Single-key shortcut: off')
  })

  it('persists the toggle and honours it straight away', async () => {
    render(<KeyboardHelp />)
    await userEvent.keyboard('?')
    expect(switchEl()).toHaveAttribute('aria-checked', 'true')
    expect(switchEl()).toHaveTextContent('Single-key shortcut: on')
    await userEvent.click(switchEl())
    expect(localStorage.getItem(KEYBOARD_HELP_SHORTCUT_KEY)).toBe('off')
    expect(switchEl()).toHaveTextContent('Single-key shortcut: off')
    await userEvent.keyboard('{Escape}')
    await userEvent.keyboard('?')
    expect(help().open).toBe(false)
    act(() => { window.dispatchEvent(new Event(OPEN_HELP_EVENT)) })
    await userEvent.click(switchEl())
    expect(localStorage.getItem(KEYBOARD_HELP_SHORTCUT_KEY)).toBe('on')
  })

  it('moves focus in, and Escape closes it and returns focus', async () => {
    render(<><button type="button">Before</button><KeyboardHelp /></>)
    const before = screen.getByRole('button', { name: 'Before' })
    before.focus()
    await userEvent.keyboard('?')
    expect(help()).toContainElement(document.activeElement as HTMLElement)
    await userEvent.keyboard('{Escape}')
    expect(help().open).toBe(false)
    expect(before).toHaveFocus()
  })

  it('closes on a backdrop click but not on a click inside', async () => {
    render(<KeyboardHelp />)
    await userEvent.keyboard('?')
    await userEvent.click(screen.getByRole('heading', { name: 'Keyboard controls' }))
    expect(help().open).toBe(true)
    await userEvent.click(help())
    expect(help().open).toBe(false)
  })

  it('is hidden in print', () => {
    render(<KeyboardHelp />)
    expect(help().className).toContain('print:hidden')
  })

  it('opens from the KEYBOARD CONTROLS command in the palette', async () => {
    render(<><button type="button">Start</button><CommandPalette /><KeyboardHelp /></>)
    const start = screen.getByRole('button', { name: 'Start' })
    start.focus()
    await userEvent.keyboard('{Control>}k{/Control}')
    await userEvent.type(screen.getByRole('combobox'), 'keyboard')
    await userEvent.click(screen.getByRole('option', { name: /KEYBOARD CONTROLS/ }))
    expect(dialogs().filter((d) => d.open)).toEqual([help()])
    await userEvent.keyboard('{Escape}')
    expect(start).toHaveFocus()
  })
})
