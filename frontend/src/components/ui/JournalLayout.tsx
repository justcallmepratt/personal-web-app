'use client'

import { Suspense, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import { journalHeadingId, resolveEntry } from '@/lib/journal'
import JournalStatus from './JournalStatus'
import JournalNav, { type JournalNavItem } from './JournalNav'

export interface JournalEntry extends Omit<JournalNavItem, 'href'> {
  /** Stable, unique, URL-safe. It is the value of the query parameter. */
  id: string
  /** The entry's detail. Its heading must carry `journalHeadingId(param, id)` (lib/journal). */
  detail: ReactNode
  /** Decoration for the stacked view only (e.g. a timeline marker). Shown below the journal breakpoint. */
  adornment?: ReactNode
}

interface Props {
  entries: JournalEntry[]
  /** Page path the links point at, e.g. '/experience'. */
  basePath: string
  /** Query parameter that names the entry. */
  param?: string
  /** Accessible name of the list. */
  navLabel: string
  /** Rendered once before the panels in the stacked view only (e.g. a timeline rule). */
  stackedBackdrop?: ReactNode
}

/**
 * A game-journal layout: a list of entries on the left, the selected entry's
 * detail on the right where there is room (`journal:`, see globals.css).
 * Everywhere else, with scripting off, and on paper, it is a plain stack of
 * every entry in full (each an article labelled by its heading, so the stack
 * adds no region landmarks).
 *
 * The page is static: the server never sees `?entry=`. Every panel is in the
 * HTML, with the first entry selected. The browser then picks the entry from the
 * query (`useSearchParams`), and the list links update it with `pushState`, which
 * Next syncs with the hook, so back and forward work.
 *
 * `useSearchParams` makes a prerender give up on the nearest Suspense boundary
 * and ship its fallback, so the boundary is here and its fallback is this same
 * journal with the first entry selected: the static HTML is the real content.
 */
export default function JournalLayout(props: Props) {
  return (
    <Suspense fallback={<JournalView {...props} selected={props.entries[0]?.id ?? ''} />}>
      <JournalFromQuery {...props} />
    </Suspense>
  )
}

function JournalFromQuery(props: Props) {
  const wanted = useSearchParams()?.get(props.param ?? 'entry') ?? undefined
  return <JournalView {...props} selected={resolveEntry(props.entries.map((e) => e.id), wanted)} />
}

function JournalView({
  entries, selected, basePath, param = 'entry', navLabel, stackedBackdrop,
}: Props & { selected: string }) {
  const items: JournalNavItem[] = entries.map(({ id, label, kicker, kickerDecorative, meta, accent }) => ({
    id, label, kicker, kickerDecorative, meta, accent,
    href: `${basePath}?${param}=${encodeURIComponent(id)}`,
  }))
  return (
    <div className="journal:grid journal:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] journal:gap-10 print:block">
      <JournalNav items={items} selected={selected} label={navLabel} param={param} />
      <JournalStatus selected={selected} label={entries.find((e) => e.id === selected)?.label ?? ''} />
      <div className="relative max-w-4xl mx-auto journal:mx-0 journal:max-w-none px-4 journal:px-0 print:px-0">
        {stackedBackdrop}
        <div className="space-y-10 sm:space-y-12 journal:space-y-0 print:space-y-10">
          {entries.map((e) => (
            <article
              key={e.id}
              aria-labelledby={journalHeadingId(param, e.id)}
              className={`relative ${e.id === selected ? '' : 'journal:hidden print:block'}`}
            >
              {e.adornment}
              {e.detail}
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
