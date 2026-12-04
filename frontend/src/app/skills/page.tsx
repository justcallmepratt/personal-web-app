import SkillsChart from '@/components/sections/SkillsChart'
import PageHeader from '@/components/ui/PageHeader'
import SystemNotice from '@/components/ui/SystemNotice'
import { api } from '@/lib/api'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata({
  title: 'Skills // Loadout',
  description: 'Languages, frameworks and tools grouped by area, filterable by category.',
  path: '/skills',
})

export default async function SkillsPage() {
  const profile = await api.getProfile().catch(() => null)
  const skills = profile?.skills ?? []

  return (
    <section className="max-w-6xl mx-auto px-4 py-10 md:py-16">
      <PageHeader title="// LOADOUT" className="mb-6 sm:mb-8" />
      {skills.length === 0 ? (
        <SystemNotice>{'// Loadout empty //'}</SystemNotice>
      ) : (
        <SkillsChart skills={skills} />
      )}
    </section>
  )
}
