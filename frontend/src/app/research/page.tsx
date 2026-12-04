import ResearchList from '@/components/sections/ResearchList'
import PageHeader from '@/components/ui/PageHeader'
import SystemNotice from '@/components/ui/SystemNotice'
import { api } from '@/lib/api'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata({
  title: 'Research',
  description: 'Research papers by Pratham Sachan, with the question each one asked and what it found.',
  path: '/research',
})

export default async function ResearchPage() {
  const items = await api.getResearch().catch(() => [])
  return (
    <section className="max-w-6xl mx-auto px-4 py-10 md:py-16">
      <PageHeader title="// RESEARCH" className="mb-6 sm:mb-8" />
      {items.length === 0 ? (
        <SystemNotice>{'// No research loaded //'}</SystemNotice>
      ) : (
        <ResearchList items={items} />
      )}
    </section>
  )
}
