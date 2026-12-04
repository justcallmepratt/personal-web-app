import ExperienceJournal from '@/components/sections/ExperienceJournal'
import PageHeader from '@/components/ui/PageHeader'
import SystemNotice from '@/components/ui/SystemNotice'
import { api } from '@/lib/api'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata({
  title: 'Experience // Career Log',
  description: 'Career log: roles, responsibilities, highlights and the technologies used in each.',
  path: '/experience',
})

// Reading searchParams makes this page render per request. The content fetch is
// still cached (see api.ts), and it is what lets a plain link, with no JS, pick the entry.
export default async function ExperiencePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { entry } = await searchParams
  const items = await api.getExperience().catch(() => [])
  return (
    <section className="max-w-6xl mx-auto px-4 py-10 md:py-16">
      <PageHeader title="// CAREER LOG" className="mb-8 sm:mb-12 text-center" />
      {items.length === 0 ? (
        <SystemNotice className="text-center">{'// No log entries //'}</SystemNotice>
      ) : (
        <ExperienceJournal items={items} selected={entry} />
      )}
    </section>
  )
}
