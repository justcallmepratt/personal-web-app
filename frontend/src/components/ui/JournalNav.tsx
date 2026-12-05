'use client'

import Link from 'next/link'
import { useRef, type KeyboardEvent, type MouseEvent } from 'react'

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
}

/**
 * The list half of a journal: real links, one per entry. A plain click only
 * pushes the new URL onto the history (the page is static, so there is nothing
 * to fetch; Next syncs the push with `useSearchParams`). Modified clicks fall
 * through to the browser. Arrow keys, Home and End move focus between the
 * links as an enhancement; they stay in the tab order and Enter still follows
 * them. Links keep their DOM nodes, so focus stays on the one that was activated.
 * Shown only where the journal is two-pane (`journal:`), which needs scripting.
 */
export default function JournalNav({ items, selected, label }: Props) {
  const list = useRef<HTMLUListElement>(null)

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
    links[to].focus()
  }

  function onClick(e: MouseEvent<HTMLAnchorElement>, href: string) {
    if (e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    if (href !== window.location.pathname + window.location.search) window.history.pushState(null, '', href)
  }

  return (
    // Hidden unless the journal is two-pane (everything is stacked otherwise) and on paper.
    <nav aria-label={label} onKeyDown={onKeyDown} className="hidden journal:block print:hidden">
      <ul ref={list} className="space-y-2">
        {items.map((it) => {
          const on = it.id === selected
          const bar = it.accent === 'red' ? 'border-cp-red-deep' : 'border-cp-teal'
          return (
            <li key={it.id}>
              <Link
                href={it.href}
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
