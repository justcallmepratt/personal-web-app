'use client'

import { useCallback, useEffect, useRef } from 'react'
import { helpShortcutEnabled, setHelpShortcut, useHelpShortcut } from '@/lib/keyboardHelp'
import { OPEN_HELP_EVENT } from '@/lib/nav'

interface Control {
  /** Alternative key combinations; each is a row of key caps joined by "+". */
  keys: string[][]
  label: string
}

// Only controls that exist: the palette shortcut (CommandPalette), this help,
// Escape (native dialogs, Navbar's mobile menu), and the browser's own Tab and
// Enter. Arrow keys work in the palette's result list.
const HELP_LABEL = 'This help'
const CONTROLS: Control[] = [
  { keys: [['Ctrl', 'K'], ['⌘', 'K']], label: 'Jump to a page' },
  { keys: [['?']], label: HELP_LABEL },
  { keys: [['Esc']], label: 'Close a dialog or the mobile menu' },
  { keys: [['Tab'], ['Shift', 'Tab']], label: 'Move between controls' },
  { keys: [['Enter']], label: 'Activate a link or button, or the selected palette result' },
  { keys: [['↑'], ['↓']], label: 'Move through the palette results' },
  { keys: [['↑'], ['↓']], label: 'Browse the entry list on Projects and Experience' },
]

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return true
  if (target.isContentEditable) return true
  const editable = target.closest('[contenteditable]')?.getAttribute('contenteditable')
  return editable !== undefined && editable !== null && editable !== 'false'
}

// Glyphs screen readers read badly (or not at all) get a spoken name.
const SPOKEN: Record<string, string> = { '⌘': 'Command', '↑': 'Up arrow', '↓': 'Down arrow' }

function Cap({ children }: { children: string }) {
  const spoken = SPOKEN[children]
  return (
    <kbd className="inline-flex items-center justify-center min-w-[2rem] px-2 py-1 border border-cp-teal bg-cp-dark text-cp-teal text-xs font-[var(--font-mono)] uppercase tracking-[0.1em]">
      {spoken ? (
        <>
          <span aria-hidden="true">{children}</span>
          <span className="sr-only">{spoken}</span>
        </>
      ) : (
        children
      )}
    </kbd>
  )
}

/**
 * A game-menu style list of the site's keyboard controls. "?" opens it (unless
 * the visitor is typing, holds a modifier, another dialog is open, or they
 * turned the shortcut off inside it), as does the palette's KEYBOARD CONTROLS
 * command via OPEN_HELP_EVENT.
 *
 * A native modal <dialog>, like the command palette.
 */
export default function KeyboardHelp() {
  const shortcutOn = useHelpShortcut()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  const show = useCallback(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    // jsdom has no showModal; the attribute keeps this testable there.
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    closeRef.current?.focus()
  }, [])

  const hide = useCallback(() => {
    const dialog = dialogRef.current
    if (!dialog?.open) return
    if (typeof dialog.close === 'function') dialog.close()
    else dialog.removeAttribute('open')
    returnFocusRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.defaultPrevented || e.isComposing) return
      // Windows reports AltGr as Ctrl+Alt; layouts that type "?" with it are fine.
      const altGr = e.getModifierState('AltGraph')
      if (e.metaKey || (!altGr && (e.ctrlKey || e.altKey))) return
      if (isTypingTarget(e.target)) return
      if (!helpShortcutEnabled()) return
      if (document.querySelector('dialog[open]')) return
      e.preventDefault()
      show()
    }
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener(OPEN_HELP_EVENT, show)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(OPEN_HELP_EVENT, show)
    }
  }, [show])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="keyboard-help-title"
      // A click on the backdrop lands on the dialog element itself.
      onClick={(e) => { if (e.target === e.currentTarget) hide() }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); hide() } }}
      className="keyboard-help mx-auto mt-[12vh] w-[min(34rem,calc(100vw-2rem))] max-h-[76vh] overflow-y-auto p-0 bg-cp-panel text-cp-text border border-cp-teal font-[var(--font-mono)] backdrop:bg-black/75 print:hidden"
    >
      <div className="flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 min-h-[48px] border-b border-cp-border">
          <h2 id="keyboard-help-title" className="text-sm uppercase tracking-[0.2em] text-cp-teal">
            <span aria-hidden="true">▶ </span>Keyboard controls
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={hide}
            className="min-h-[44px] px-3 text-[10px] uppercase tracking-[0.2em] text-cp-muted hover:text-cp-teal focus-visible:text-cp-teal"
          >
            Close<span aria-hidden="true"> [esc]</span>
          </button>
        </div>
        {/* role="list": Safari/VoiceOver drops list semantics when list-style is none. */}
        <ul role="list" className="py-1">
          {CONTROLS.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-4 min-h-[44px] px-4 py-2 border-l-2 border-transparent">
              <span className="text-xs uppercase tracking-[0.15em]">
                {c.label}
                {c.label === HELP_LABEL && !shortcutOn && ' (shortcut off)'}
              </span>
              <span className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                {c.keys.map((combo, i) => (
                  <span key={combo.join('+')} className="flex items-center gap-1">
                    {i > 0 && (
                      <>
                        <span className="sr-only"> or </span>
                        <span aria-hidden="true" className="text-[10px] text-cp-muted">/</span>
                      </>
                    )}
                    {combo.map((k, j) => (
                      <span key={k} className="flex items-center gap-1">
                        {j > 0 && (
                          <>
                            <span className="sr-only"> plus </span>
                            <span aria-hidden="true" className="text-cp-muted">+</span>
                          </>
                        )}
                        <Cap>{k}</Cap>
                      </span>
                    ))}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <div className="px-4 py-3 border-t border-cp-border">
          <button
            type="button"
            role="switch"
            aria-checked={shortcutOn}
            onClick={() => setHelpShortcut(!shortcutOn)}
            className="min-h-[44px] w-full flex items-center justify-between gap-4 text-xs uppercase tracking-[0.15em] text-cp-text hover:text-cp-teal focus-visible:text-cp-teal"
          >
            <span>Single-key shortcut</span>
            <span aria-hidden="true" className="text-[10px] normal-case tracking-[0.1em] text-cp-muted">
              {shortcutOn ? 'on · [?] opens this' : 'off · [?] does nothing'}
            </span>
          </button>
        </div>
      </div>
    </dialog>
  )
}
