import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ContactPage from '@/app/contact/page'
import HudFrame from '@/components/layout/HudFrame'
import Navbar from '@/components/layout/Navbar'
import ContactForm from '@/components/sections/ContactForm'
import KafkaDemo from '@/components/sections/KafkaDemo'
import SkillsChart from '@/components/sections/SkillsChart'
import { navLinks } from '@/lib/nav'

vi.mock('next/navigation', () => ({ usePathname: () => '/projects' }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

afterEach(() => vi.unstubAllEnvs())

const css = readFileSync(path.resolve(__dirname, '../../app/globals.css'), 'utf8')

// jsdom has no stylesheet, so these check what the server sends and the rules in
// globals.css; the rendered result is checked in a real browser (see the PR).
describe('a visitor without JavaScript', () => {
  it('has a `noscript:` variant that matches only when scripting is off', () => {
    expect(css).toMatch(/@custom-variant noscript \(@media \(scripting: none\)\);/)
  })

  it('gets every site link in the server HTML, once, inside the primary navigation', () => {
    const html = renderToString(<Navbar />)
    const noscript = html.match(/<noscript>([\s\S]*?)<\/noscript>/)
    expect(noscript).not.toBeNull()
    const hrefs = [...noscript![1].matchAll(/href="([^"]+)"/g)].map((m) => m[1])
    expect(hrefs).toEqual(navLinks.map((l) => l.href))
    expect(noscript![1]).toContain('aria-current="page"')
    expect(html.indexOf('<noscript>')).toBeGreaterThan(html.indexOf('<nav'))
  })

  it('does not get a second set of links in the page once a script runs', () => {
    render(<Navbar />)
    // The client does not render <noscript> children, so a script-running
    // visitor has the desktop row only until the menu is opened.
    expect(screen.getAllByRole('link', { name: 'ADMIN' })).toHaveLength(1)
  })

  it('does not see the menu button, which would do nothing', () => {
    render(<Navbar />)
    expect(screen.getByRole('button', { name: /open menu/i }).className).toContain('noscript:hidden')
  })

  it('does not see the Jump, FX and SFX buttons', () => {
    render(<HudFrame />)
    for (const name of [/^jump/i, /^fx/i, /^sfx/i]) {
      expect(screen.getByRole('button', { name }).className).toContain('noscript:hidden')
    }
  })

  it('does not see the skills filter', () => {
    render(<SkillsChart skills={[{ name: 'Java', category: 'Backend', level: 80 }]} />)
    expect(screen.getByRole('group', { name: /filter skills/i }).className).toContain('noscript:hidden')
  })

  const noscriptNote = (html: string) => html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? ''
  const LINK = { label: 'linkedin', href: 'https://example.test/in/owner' }

  it('is told the contact form needs a script, in a plain paragraph (not a live region)', () => {
    const note = noscriptNote(renderToString(<ContactForm />))
    expect(note).toContain('needs JavaScript')
    expect(note).not.toContain('role=')
    const { container } = render(<ContactForm />)
    expect(container.querySelector('form')?.closest('.noscript\\:hidden')).not.toBeNull()
  })

  it('is pointed at the email link on the page when an address is configured, without repeating it', () => {
    vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL', 'owner@example.test')
    const note = noscriptNote(renderToString(<ContactForm fallbackLink={LINK} />))
    expect(note).toContain('email link below')
    expect(note).not.toContain('owner@example.test')
    expect(note).not.toContain(LINK.href)
  })

  it('is offered the profile link when no address is configured', () => {
    vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL', '')
    const note = noscriptNote(renderToString(<ContactForm fallbackLink={LINK} />))
    expect(note).toContain(`href="${LINK.href}"`)
    expect(note).not.toContain('mailto:')
  })

  it('is told to turn JavaScript on when there is no address and no profile link', () => {
    vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL', '')
    const note = noscriptNote(renderToString(<ContactForm />))
    expect(note).toContain('Turn JavaScript on')
    expect(note).not.toContain('<a ')
  })

  it('gets the site profile link on the real contact page when no address is configured', () => {
    vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL', '')
    const note = noscriptNote(renderToString(<ContactPage />))
    expect(note).toMatch(/href="https:\/\/[^"]*linkedin\.com\//)
  })

  it('is not shown a second note when the Kafka demo is offline anyway', () => {
    const html = renderToString(<KafkaDemo configured={false} />)
    expect(html).toContain('Broker offline')
    expect(html).not.toContain('<noscript>')
  })

  it('is told the Kafka demo needs a script instead of seeing panels that do nothing', () => {
    const html = renderToString(<KafkaDemo configured />)
    expect(html).toMatch(/<noscript>[\s\S]*needs JavaScript[\s\S]*<\/noscript>/)
    const { container } = render(<KafkaDemo configured />)
    expect(container.querySelector('form')?.closest('.noscript\\:hidden')).not.toBeNull()
  })

  it('has the header stop sticking only while the no-script list is parsed, below the desktop width', () => {
    const rule = css.match(/@media \(max-width: 63\.999rem\) \{\s*\.site-header:has\(noscript > ul\) \{\s*position: static;\s*\}\s*\}/)
    expect(rule).not.toBeNull()
    expect(renderToString(<Navbar />)).toMatch(/<header class="site-header /)
  })

  it('never sees the boot overlay, and a browser without @media (scripting) still does', () => {
    const block = css.match(/@media \(scripting: none\) \{([\s\S]*?)\n\}/)
    expect(block).not.toBeNull()
    expect(block![1]).toMatch(/\.boot-screen\s*\{\s*display:\s*none;/)
    // After the rule that shows it, at the same specificity, so it wins.
    expect(css.lastIndexOf('@media (scripting: none)')).toBeGreaterThan(css.indexOf('.boot-screen {\n    display: flex'))
    // Not gated on `scripting: enabled`: a browser that cannot evaluate it would lose the overlay.
    expect(css).not.toMatch(/boot-screen[^{]*\{[^}]*scripting: enabled/)
  })
})
