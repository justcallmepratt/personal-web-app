import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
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

  it('is told the contact form needs a script instead of seeing a form that cannot send', () => {
    const html = renderToString(<ContactForm />)
    expect(html).toMatch(/<noscript>[\s\S]*needs JavaScript[\s\S]*<\/noscript>/)
    const { container } = render(<ContactForm />)
    expect(container.querySelector('form')?.closest('.noscript\\:hidden')).not.toBeNull()
  })

  it('is told the Kafka demo needs a script instead of seeing panels that do nothing', () => {
    const html = renderToString(<KafkaDemo configured />)
    expect(html).toMatch(/<noscript>[\s\S]*needs JavaScript[\s\S]*<\/noscript>/)
    const { container } = render(<KafkaDemo configured />)
    expect(container.querySelector('form')?.closest('.noscript\\:hidden')).not.toBeNull()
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
