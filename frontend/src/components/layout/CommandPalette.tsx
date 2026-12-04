'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { setFx, useFx } from '@/lib/fx'
import { playSfx } from '@/lib/sfx'
import { extraDestinations, matchesQuery, navLinks, OPEN_HELP_EVENT, OPEN_PALETTE_EVENT } from '@/lib/nav'

interface Command {
  id: string
  label: string
  /** Shown on the right: where the command leads or what it changes. */
  hint: string
  run: () => void
}

const LIST_ID = 'command-palette-list'
const optionId = (id: string) => `command-palette-option-${id}`

/**
 * A keyboard-first way round the site: Ctrl+K or ⌘K (or the "Jump" button in
 * the status bar) opens a filterable list of pages and actions.
 *
 * It is a native modal <dialog>, so the browser traps focus, makes the page
 * behind it inert, closes on Escape and hands focus back afterwards.
 */
export default function CommandPalette() {
  const router = useRouter()
  const fxOn = useFx()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  const commands = useMemo<Command[]>(() => {
    const go = (href: string, external?: boolean) => () => {
      if (external) window.location.assign(href)
      else router.push(href)
    }
    return [
      ...[...navLinks, ...extraDestinations].map((l) => ({
        id: l.href === '/' ? 'home' : l.href.slice(1).replace(/[^a-z0-9]+/gi, '-'),
        label: l.label,
        hint: l.href,
        run: go(l.href, l.external),
      })),
      {
        id: 'fx',
        label: `VISUAL EFFECTS: TURN ${fxOn ? 'OFF' : 'ON'}`,
        hint: `fx ${fxOn ? 'on' : 'off'}`,
        run: () => setFx(!fxOn),
      },
      {
        id: 'keyboard',
        label: 'KEYBOARD CONTROLS',
        hint: 'help',
        // After the palette has closed, so the help hands focus back to where it was.
        run: () => window.dispatchEvent(new Event(OPEN_HELP_EVENT)),
      },
    ]
  }, [router, fxOn])

  const results = useMemo(() => commands.filter((c) => matchesQuery(`${c.label} ${c.hint}`, query)), [commands, query])
  const current = results[Math.min(active, results.length - 1)]

  const show = useCallback(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setQuery('')
    setActive(0)
    // jsdom has no showModal; the attribute keeps the palette testable there.
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    inputRef.current?.focus()
    playSfx('open')
  }, [])

  const hide = useCallback(() => {
    const dialog = dialogRef.current
    if (!dialog?.open) return
    if (typeof dialog.close === 'function') dialog.close()
    else dialog.removeAttribute('open')
    returnFocusRef.current?.focus()
    playSfx('close')
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
      e.preventDefault()
      // Another dialog (e.g. the keyboard help) is open: don't stack on top of it.
      const own = dialogRef.current
      if (Array.from(document.querySelectorAll('dialog[open]')).some((d) => d !== own)) return
      if (dialogRef.current?.open) hide()
      else show()
    }
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener(OPEN_PALETTE_EVENT, show)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(OPEN_PALETTE_EVENT, show)
    }
  }, [show, hide])

  const runCommand = (command: Command) => {
    hide()
    command.run()
  }

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (results.length === 0) return
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (Math.min(i, results.length - 1) + step + results.length) % results.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (current) runCommand(current)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      hide()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command palette"
      // A click on the backdrop lands on the dialog element itself.
      onClick={(e) => { if (e.target === e.currentTarget) hide() }}
      className="command-palette mx-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] max-h-[70vh] p-0 bg-cp-panel text-cp-text border border-cp-teal font-[var(--font-mono)] backdrop:bg-black/75 print:hidden"
    >
      <div className="flex flex-col max-h-[70vh]">
        <div className="flex items-center gap-3 px-4 border-b border-cp-border">
          <span aria-hidden="true" className="text-cp-teal text-xs">▶</span>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label="Jump to a page or run a command"
            aria-expanded="true"
            aria-controls={LIST_ID}
            aria-autocomplete="list"
            aria-activedescendant={current ? optionId(current.id) : undefined}
            autoComplete="off"
            spellCheck={false}
            placeholder="Type to filter"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0) }}
            onKeyDown={onInputKeyDown}
            className="flex-1 min-w-0 min-h-[48px] bg-transparent text-sm tracking-[0.1em] text-cp-text placeholder:text-cp-muted focus-visible:outline-none"
          />
          <span aria-hidden="true" className="hidden sm:inline text-[10px] uppercase tracking-[0.2em] text-cp-muted">esc to close</span>
        </div>
        <ul id={LIST_ID} role="listbox" aria-label="Commands" className="overflow-y-auto py-1">
          {results.map((c) => {
            const selected = c === current
            return (
              <li
                key={c.id}
                id={optionId(c.id)}
                role="option"
                aria-selected={selected}
                onClick={() => runCommand(c)}
                onPointerMove={() => setActive(results.indexOf(c))}
                className={`flex items-center justify-between gap-4 min-h-[44px] px-4 cursor-pointer text-xs uppercase tracking-[0.2em] border-l-2 ${
                  selected ? 'border-cp-teal bg-cp-teal/10 text-cp-teal' : 'border-transparent text-cp-text'
                }`}
              >
                <span><span aria-hidden="true">{selected ? '▮ ' : '▯ '}</span>{c.label}</span>
                <span className="text-[10px] normal-case tracking-[0.1em] text-cp-muted">{c.hint}</span>
              </li>
            )
          })}
        </ul>
        <p role="status" className={results.length === 0 ? 'px-4 py-4 text-xs text-cp-red' : 'sr-only'}>
          {results.length === 0 ? '// No match //' : `${results.length} ${results.length === 1 ? 'result' : 'results'}`}
        </p>
      </div>
    </dialog>
  )
}
