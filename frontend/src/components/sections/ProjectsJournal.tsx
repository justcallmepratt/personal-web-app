import JournalLayout, { type JournalEntry } from '@/components/ui/JournalLayout'
import NeonCard from '@/components/ui/NeonCard'
import { journalHeadingId, journalSlugs } from '@/lib/journal'
import type { Project } from '@/lib/types'

const PARAM = 'entry'

/**
 * The projects page as a journal: a list of projects with the selected
 * project's panel beside it where there is room and scripting, and every panel
 * stacked otherwise and on paper. The selection comes from `?entry=` in the
 * browser (see JournalLayout). The home page keeps using ProjectsGrid.
 */
export default function ProjectsJournal({ projects }: { projects: Project[] }) {
  const slugs = journalSlugs(projects)
  const entries: JournalEntry[] = projects.map((p, i) => ({
    id: slugs[i],
    label: p.title,
    kicker: `GIG ${String(i + 1).padStart(2, '0')}`,
    kickerDecorative: true,
    meta: p.featured ? 'Featured' : undefined,
    accent: 'red',
    detail: (
      <NeonCard project={p} position={i + 1} headingId={journalHeadingId(PARAM, slugs[i])} />
    ),
  }))
  return (
    <JournalLayout
      entries={entries}
      basePath="/projects"
      param={PARAM}
      navLabel="Project entries"
    />
  )
}
