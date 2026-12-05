import { render, screen, act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import CommandPalette from '@/components/layout/CommandPalette'
import KeyboardHelp from '@/components/layout/KeyboardHelp'
import { KEYBOARD_HELP_SHORTCUT_KEY, helpShortcutEnabled, setHelpShortcut } from '@/lib/keyboardHelp'
import { OPEN_HELP_EVENT } from '@/lib/nav'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

// A storage event with no key (storage cleared) drops the in-page choice, but
// only reaches a mounted subscriber.
function dropInPageChoice() {
  const { unmount } = render(<KeyboardHelp />)
  act(() => { window.dispatchEvent(new StorageEvent('storage')) })
  unmount()
}

beforeEach(() => {
  localStorage.clear()
  dropInPageChoice()
  delete document.documentElement.dataset.fx
})

const dialogs = () => Array.from(document.querySelectorAll('dialog'))
const help = () => document.querySelector('dialog[aria-labelledby]') as HTMLDialogElement
const switchEl = () => screen.getByRole('switch', { name: 'Single-key shortcut' })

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
    const caps = Array.from(document.querySelectorAll('kbd')).map((k) => k.textContent)
    for (const cap of ['Ctrl', '⌘', 'K', '?', 'Esc', 'Tab', 'Shift', 'Enter', '↑', '↓']) {
      expect(caps.some((c) => c?.includes(cap))).toBe(true)
    }
    for (const label of ['Jump to a page', 'This help', 'Close a dialog or the mobile menu', 'Move between controls', 'Activate a link or button, or the selected palette result', 'Move through the palette results', 'Browse the entry list on Projects and Experience']) {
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
    expect(switchEl()).toHaveTextContent('off')
  })

  it('persists the toggle and honours it straight away', async () => {
    render(<KeyboardHelp />)
    await userEvent.keyboard('?')
    expect(switchEl()).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(switchEl())
    expect(localStorage.getItem(KEYBOARD_HELP_SHORTCUT_KEY)).toBe('off')
    expect(switchEl()).toHaveAttribute('aria-checked', 'false')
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

  it('gives the switch a stable name; state is in aria-checked and the on/off word is hidden', async () => {
    render(<KeyboardHelp />)
    await userEvent.keyboard('?')
    expect(switchEl()).toHaveAccessibleName('Single-key shortcut')
    await userEvent.click(switchEl())
    expect(switchEl()).toHaveAccessibleName('Single-key shortcut')
    expect(switchEl()).toHaveAttribute('aria-checked', 'false')
    const word = within(switchEl()).getByText(/^off/)
    expect(word.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('marks the list as a list and reads key combos with spoken separators and names', async () => {
    render(<KeyboardHelp />)
    await userEvent.keyboard('?')
    const list = within(help()).getByRole('list')
    expect(list).toHaveAttribute('role', 'list')
    const rows = within(list).getAllByRole('listitem')
    const jump = rows[0]
    for (const el of within(jump).getAllByText('plus', { exact: false })) expect(el).toHaveClass('sr-only')
    expect(within(jump).getByText('or', { exact: false })).toHaveClass('sr-only')
    expect(within(jump).getByText('Command')).toHaveClass('sr-only')
    const move = rows[rows.length - 1]
    expect(within(move).getByText('Up arrow')).toHaveClass('sr-only')
    expect(within(move).getByText('Down arrow')).toHaveClass('sr-only')
    for (const glyph of ['⌘', '↑', '↓']) {
      const el = screen.getAllByText(glyph).find((e) => e.closest('kbd'))!
      expect(el).toHaveAttribute('aria-hidden', 'true')
    }
    for (const sep of ['+', '/']) {
      for (const el of screen.getAllByText(sep)) expect(el).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it('uses a defined colour token for the key caps', async () => {
    render(<KeyboardHelp />)
    const cls = document.querySelector('kbd')!.className
    expect(cls).toContain('bg-cp-dark')
    expect(cls).not.toContain('bg-cp-bg')
  })

  it('says the "?" row is off when the shortcut is off', async () => {
    localStorage.setItem(KEYBOARD_HELP_SHORTCUT_KEY, 'off')
    render(<KeyboardHelp />)
    expect(screen.getByText('This help (shortcut off)')).toBeInTheDocument()
    act(() => setHelpShortcut(true))
    expect(screen.getByText('This help')).toBeInTheDocument()
  })

  it('opens with "?" typed via AltGr, but not with a plain Ctrl+Alt chord', () => {
    render(<KeyboardHelp />)
    const press = (altGraph: boolean) => {
      const e = new KeyboardEvent('keydown', { key: '?', ctrlKey: true, altKey: true, bubbles: true, cancelable: true })
      e.getModifierState = (k: string) => k === 'AltGraph' && altGraph
      act(() => { document.body.dispatchEvent(e) })
    }
    press(false)
    expect(help().open).toBe(false)
    press(true)
    expect(help().open).toBe(true)
  })

  it('ignores "?" while an IME composition is in progress', () => {
    render(<KeyboardHelp />)
    const e = new KeyboardEvent('keydown', { key: '?', isComposing: true, bubbles: true, cancelable: true })
    act(() => { document.body.dispatchEvent(e) })
    expect(help().open).toBe(false)
  })

  it('Ctrl+K does not stack the palette on top of the open help', async () => {
    render(<><CommandPalette /><KeyboardHelp /></>)
    await userEvent.keyboard('?')
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(dialogs().filter((d) => d.open)).toEqual([help()])
  })

  it('still toggles the palette shut with Ctrl+K when only the palette is open', async () => {
    render(<><CommandPalette /><KeyboardHelp /></>)
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(dialogs().filter((d) => d.open)).toHaveLength(1)
    await userEvent.keyboard('{Control>}k{/Control}')
    expect(dialogs().filter((d) => d.open)).toHaveLength(0)
  })
})

describe('keyboardHelp storage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    dropInPageChoice()
  })

  it('lets the in-page choice win when setItem throws but getItem works', async () => {
    localStorage.setItem(KEYBOARD_HELP_SHORTCUT_KEY, 'on')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    render(<KeyboardHelp />)
    await userEvent.keyboard('?')
    expect(switchEl()).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(switchEl())
    expect(helpShortcutEnabled()).toBe(false)
    expect(switchEl()).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(switchEl())
    expect(switchEl()).toHaveAttribute('aria-checked', 'true')
  })

  it('follows another tab: a storage event drops the in-memory choice', async () => {
    render(<KeyboardHelp />)
    act(() => setHelpShortcut(true))
    await userEvent.keyboard('?')
    expect(switchEl()).toHaveAttribute('aria-checked', 'true')
    act(() => {
      localStorage.setItem(KEYBOARD_HELP_SHORTCUT_KEY, 'off')
      window.dispatchEvent(new StorageEvent('storage', { key: KEYBOARD_HELP_SHORTCUT_KEY, newValue: 'off' }))
    })
    expect(switchEl()).toHaveAttribute('aria-checked', 'false')
  })
})
