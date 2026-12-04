import Link from 'next/link'
import PlannedProjects from '@/components/sections/PlannedProjects'
import ProjectsJournal from '@/components/sections/ProjectsJournal'
import PageHeader from '@/components/ui/PageHeader'
import SystemNotice from '@/components/ui/SystemNotice'
import { api } from '@/lib/api'

export const metadata = { title: 'Projects' }

// Reading searchParams makes this page render per request. The content fetch is
// still cached (see api.ts), and it is what lets a plain link, with no JS, pick the entry.
export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { entry } = await searchParams
  const [projects, planned] = await Promise.all([
    api.getProjects().catch(() => []),
    api.getPlannedProjects().catch(() => []),
  ])
  return (
    <section className="max-w-6xl mx-auto px-4 py-10 md:py-16">
      <PageHeader title="// PROJECTS" className="mb-6 sm:mb-8" />
      <Link
        href="/projects/kafka"
        className="inline-flex items-center min-h-[44px] mb-6 text-sm uppercase tracking-[0.2em] font-[var(--font-mono)] text-cp-teal hover:underline"
      >
        ▶ Live demo: Apache Kafka producer / consumer
      </Link>
      {projects.length === 0 ? (
        <SystemNotice>{'// No projects loaded //'}</SystemNotice>
      ) : (
        <ProjectsJournal projects={projects} selected={entry} />
      )}
      <PlannedProjects items={planned} />
    </section>
  )
}
