import type { ReactNode } from 'react'
import JournalStatus from './JournalStatus'
import JournalNav, { type JournalNavItem } from './JournalNav'

export interface JournalEntry extends Omit<JournalNavItem, 'href'> {
  /** Stable, unique, URL-safe. It is the value of the query parameter. */
  id: string
  /** The entry's detail. Its heading must carry `journalHeadingId(param, id)`. */
  detail: ReactNode
  /** Decoration for the stacked view only (e.g. a timeline marker). Shown below lg. */
  adornment?: ReactNode
}

interface Props {
  entries: JournalEntry[]
  /** Already resolved: must be one of the entry ids. */
  selected: string
  /** Page path the links point at, e.g. '/experience'. */
  basePath: string
  /** Query parameter that names the entry. */
  param?: string
  /** Accessible name of the list. */
  navLabel: string
  /** Rendered once before the panels in the stacked view only (e.g. a timeline rule). */
  stackedBackdrop?: ReactNode
}

/** The id a panel's heading must have, so the panel can be labelled by it. */
export const journalHeadingId = (param: string, id: string) => `${param}-${id}-title`

/**
 * A game-journal layout: a list of entries on the left, the selected entry's
 * detail on the right from `lg` up. Below `lg`, and in print, it is a plain
 * stack of every entry in full (each an article labelled by its heading, so
 * the stack adds no region landmarks).
 *
 * Every panel is in the HTML; wide screens hide the non-selected ones with
 * `display: none` (`lg:hidden`), which also removes them from the accessibility
 * tree, and `print:block` brings them back on paper. Selection is a query
 * parameter, so the list items are ordinary links.
 */
export default function JournalLayout({
  entries, selected, basePath, param = 'entry', navLabel, stackedBackdrop,
}: Props) {
  const items: JournalNavItem[] = entries.map(({ id, label, kicker, kickerDecorative, meta, accent }) => ({
    id, label, kicker, kickerDecorative, meta, accent,
    href: `${basePath}?${param}=${encodeURIComponent(id)}`,
  }))
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-10 print:block">
      <JournalNav items={items} selected={selected} label={navLabel} />
      <JournalStatus selected={selected} label={entries.find((e) => e.id === selected)?.label ?? ''} />
      <div className="relative max-w-4xl mx-auto lg:mx-0 lg:max-w-none px-4 lg:px-0 print:px-0">
        {stackedBackdrop}
        <div className="space-y-10 sm:space-y-12 lg:space-y-0 print:space-y-10">
          {entries.map((e) => (
            <article
              key={e.id}
              aria-labelledby={journalHeadingId(param, e.id)}
              className={`relative ${e.id === selected ? '' : 'lg:hidden print:block'}`}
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
