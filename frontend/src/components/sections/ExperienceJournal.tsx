import JournalLayout, { journalHeadingId, type JournalEntry } from '@/components/ui/JournalLayout'
import { entrySlugs, fmtRange, resolveEntry } from '@/lib/experience'
import type { Experience } from '@/lib/types'
import { ExperienceEntryCard } from './ExperienceTimeline'

const PARAM = 'entry'

/**
 * The career log as a journal: a list of roles with the selected role's detail
 * beside it from lg up, and the stacked timeline below that and on paper.
 * `selected` is the raw `?entry=` value.
 */
export default function ExperienceJournal({
  items, selected,
}: { items: Experience[]; selected?: string | string[] }) {
  const slugs = entrySlugs(items)
  const entries: JournalEntry[] = items.map((e, i) => ({
    id: slugs[i],
    label: e.role,
    kicker: fmtRange(e.startDate, e.endDate, e.current),
    meta: e.company,
    accent: e.current ? 'red' : 'teal',
    detail: (
      <div className="pl-8 lg:pl-0 print:pl-8">
        <ExperienceEntryCard e={e} leftAligned headingId={journalHeadingId(PARAM, slugs[i])} />
      </div>
    ),
    // Timeline diamond, on the stacked view only.
    adornment: (
      <span
        aria-hidden
        className="lg:hidden print:block absolute left-0 top-4 -translate-x-1/2 w-3 h-3 rotate-45 bg-cp-teal"
        style={{ boxShadow: '0 0 12px #55EAD4' }}
      />
    ),
  }))
  return (
    <JournalLayout
      entries={entries}
      selected={resolveEntry(slugs, selected)}
      basePath="/experience"
      param={PARAM}
      navLabel="Experience entries"
      stackedBackdrop={
        <div aria-hidden className="lg:hidden print:block absolute left-4 top-0 bottom-0 w-px bg-cp-border" />
      }
    />
  )
}
