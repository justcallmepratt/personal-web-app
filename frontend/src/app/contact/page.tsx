import ContactForm from '@/components/sections/ContactForm'
import PageHeader from '@/components/ui/PageHeader'
import { publicContactEmail } from '@/lib/contactEmail'
import { profile } from '@/content'
import { pageMetadata } from '@/lib/site'

export const metadata = pageMetadata({
  title: 'Contact // Open Channel',
  description: 'Open a channel: send a message through the contact form.',
  path: '/contact',
})

export default function ContactPage() {
  const directEmail = publicContactEmail()
  // The profile link the home page already shows, for when the form cannot send.
  const linkedin = profile.socials.linkedin
  const fallbackLink = linkedin ? { label: 'linkedin', href: linkedin } : undefined
  return (
    <section className="max-w-2xl md:max-w-3xl mx-auto px-4 py-12 md:py-16 space-y-6">
      <PageHeader title="// OPEN CHANNEL" />
      <p className="text-cp-text/80 font-[var(--font-mono)] text-sm">
        Transmissions encrypted. Replies routed via secure netrunner relay.
      </p>
      <ContactForm fallbackLink={fallbackLink} />
      {directEmail && (
        <p className="text-cp-text/80 font-[var(--font-mono)] text-sm">
          Or email me directly:{' '}
          <a href={`mailto:${directEmail}`} className="text-cp-yellow underline">
            {directEmail}
          </a>
        </p>
      )}
    </section>
  )
}
