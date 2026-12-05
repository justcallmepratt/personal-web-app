'use client'

import Link from 'next/link'
import { useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react'

export interface JournalNavItem {
  id: string
  href: string
  label: string
  /** Mono line above the label, e.g. a date range. */
  kicker?: string
  /** The kicker is decoration (e.g. a file number): hide it from assistive tech. */
  kickerDecorative?: boolean
  /** Line below the label, e.g. a company. */
  meta?: string
  /** Colour of the selected bar: `current` entries take the red accent. */
  accent?: 'teal' | 'red'
}

interface Props {
  items: JournalNavItem[]
  selected: string
  label: string
  /** Query parameter that names the entry. */
  param?: string
}

/**
 * The list half of a journal: real links, one per entry. A plain click only
 * pushes the new URL onto the history, changing only the entry parameter (the
 * page is static, so there is nothing to fetch, and the links are not
 * prefetched; Next syncs the push with `useSearchParams`). Modified clicks fall
 * through to the browser. Arrow keys, Home and End move focus between the
 * links, and Enter still follows them. Links keep their DOM nodes, so focus
 * stays on the one that was activated.
 *
 * The list is one Tab stop (a roving tabindex): only the selected link, or the
 * one focus is on while it is inside the list, has tabIndex 0. The entry's
 * content comes right after the list in the tab order, so one Tab reaches it
 * and one Shift+Tab returns. Focus leaving the list resets the stop to the
 * selected link, so it also follows back and forward. A hint above the list
 * (visible while focus is inside) tells keyboard users about the arrow keys.
 * Shown only where the journal is two-pane (`journal:`), which needs scripting.
 */
export default function JournalNav({ items, selected, label, param = 'entry' }: Props) {
  const list = useRef<HTMLUListElement>(null)
  // The link that has focus while focus is inside the list (null outside), and
  // whether the hint should stay unspoken (it got there by arrow key, or by mouse click).
  const [inside, setInside] = useState<{ id: string; quiet: boolean } | null>(null)
  const stop = items.some((it) => it.id === inside?.id) ? inside!.id : selected
  const hintId = `journal-hint-${param}`

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const links = Array.from(list.current?.querySelectorAll<HTMLAnchorElement>('a') ?? [])
    const at = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (at < 0) return
    const to =
      e.key === 'ArrowDown' ? Math.min(at + 1, links.length - 1)
      : e.key === 'ArrowUp' ? Math.max(at - 1, 0)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? links.length - 1
      : -1
    // Leave the key alone when focus stays put (ends of the list), so the page can scroll.
    if (to < 0 || to === at) return
    e.preventDefault()
    // Set before focusing: the focus handler keeps the flag.
    setInside({ id: links[to].dataset.entry ?? '', quiet: true })
    links[to].focus()
  }

  function onFocus(e: FocusEvent<HTMLElement>) {
    const id = (e.target as HTMLElement).closest<HTMLElement>('a[data-entry]')?.dataset.entry
    if (id === undefined) return
    // A mouse click is not keyboard focus: no hint for it. Without :focus-visible support, assume keyboard.
    let keyboard = true
    try { keyboard = (e.target as HTMLElement).matches(':focus-visible') } catch { /* unsupported */ }
    setInside((cur) => (cur?.id === id ? cur : { id, quiet: !keyboard }))
  }

  function onBlur(e: FocusEvent<HTMLElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setInside(null)
  }

  function onClick(e: MouseEvent<HTMLAnchorElement>, href: string) {
    if (e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    // Change only the entry parameter: other query parameters and the hash stay.
    const target = new URL(href, window.location.href)
    const next = new URL(window.location.href)
    next.searchParams.set(param, target.searchParams.get(param) ?? '')
    if (next.href !== window.location.href) window.history.pushState(null, '', next)
  }

  return (
    // Hidden unless the journal is two-pane (everything is stacked otherwise) and on paper.
    <nav
      aria-label={label}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      className="group hidden journal:block print:hidden"
    >
      {/* Above the list, so it is in view when focus enters the list from the top; arrowing down a long list can scroll it away. Shown only for keyboard focus inside the list (visibility keeps the space, so nothing shifts). Spoken once: only the Tab stop points at it, and not after arrow keys or a click. */}
      <p
        id={hintId}
        className="invisible group-has-[:focus-visible]:visible mb-3 px-3 text-[11px] uppercase tracking-[0.2em] font-[var(--font-mono)] text-cp-muted"
      >
        <span aria-hidden="true">↑ ↓ browse · Enter open</span>
        <span className="sr-only normal-case tracking-normal">In focus mode, up and down arrows move between entries. Enter opens one.</span>
      </p>
      <ul ref={list} className="space-y-2">
        {items.map((it) => {
          const on = it.id === selected
          const tabStop = it.id === stop
          const bar = it.accent === 'red' ? 'border-cp-red-deep' : 'border-cp-teal'
          return (
            <li key={it.id}>
              <Link
                href={it.href}
                prefetch={false}
                data-entry={it.id}
                tabIndex={tabStop ? 0 : -1}
                aria-describedby={tabStop && !inside?.quiet ? hintId : undefined}
                onClick={(e) => onClick(e, it.href)}
                aria-current={on ? 'true' : undefined}
                className={[
                  'flex gap-2 border-l-2 px-3 py-2 hover:bg-cp-border/40',
                  on ? `${bar} bg-cp-border/60` : 'border-cp-border',
                ].join(' ')}
              >
                <span aria-hidden="true" className={`font-[var(--font-mono)] ${on ? 'text-cp-yellow' : 'invisible'}`}>
                  ▸
                </span>
                <span className="min-w-0 block">
                  {it.kicker && (
                    <span
                      aria-hidden={it.kickerDecorative ? 'true' : undefined}
                      className="block text-[11px] uppercase tracking-[0.2em] font-[var(--font-mono)] text-cp-muted"
                    >
                      {it.kicker}
                    </span>
                  )}
                  <span className={`block text-sm ${on ? 'text-cp-yellow' : 'text-cp-text'}`}>{it.label}</span>
                  {it.meta && (
                    <span className="block text-xs uppercase tracking-widest text-cp-teal">{it.meta}</span>
                  )}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
