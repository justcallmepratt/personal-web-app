import { render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ExperienceJournal from '@/components/sections/ExperienceJournal'
import ExperiencePage from '@/app/experience/page'
import type { Experience } from '@/lib/types'

// The journal reads ?entry= with useSearchParams; these tests set what it sees.
const query = vi.hoisted(() => ({ params: new URLSearchParams() }))
vi.mock('next/navigation', () => ({ useSearchParams: () => query.params }))
const at = (entry?: string) => { query.params = new URLSearchParams(entry === undefined ? '' : { entry }) }
beforeEach(() => at())

const job = (id: number, company: string, role: string, extra: Partial<Experience> = {}): Experience => ({
  id, company, role, location: 'Remote', startDate: '2022-01-01', endDate: '2023-01-01', current: false,
  description: `About ${company}.`, highlights: [`Did ${company} things`], technologies: [`Tech${id}`], sortOrder: id,
  ...extra,
})

const items = [
  job(1, 'Acme', 'Engineer', { current: true, endDate: null }),
  job(2, 'Globex', 'Backend Engineer'),
  job(3, 'Initech', 'Intern'),
]

const nav = () => screen.getByRole('navigation', { name: 'Experience entries' })
const links = () => within(nav()).getAllByRole('link')
const current = () => links().filter((a) => a.hasAttribute('aria-current'))

describe('ExperienceJournal', () => {
  it('lists every entry as a link in a labelled nav', () => {
    render(<ExperienceJournal items={items} />)
    expect(links()).toHaveLength(3)
    expect(links()[1]).toHaveTextContent('Backend Engineer')
    expect(links()[1]).toHaveTextContent('Globex')
    expect(links()[1]).toHaveTextContent('Jan 2022')
  })

  it('selects the first entry by default', () => {
    render(<ExperienceJournal items={items} />)
    expect(current()).toHaveLength(1)
    expect(current()[0]).toBe(links()[0])
  })

  it('selects the entry named by ?entry=', () => {
    at('globex-backend-engineer'); render(<ExperienceJournal items={items} />)
    expect(current()).toEqual([links()[1]])
  })

  it('falls back to the first entry for an unknown value', () => {
    at('nope'); render(<ExperienceJournal items={items} />)
    expect(current()).toEqual([links()[0]])
  })

  it('gives each link its own /experience?entry= href', () => {
    render(<ExperienceJournal items={items} />)
    const hrefs = links().map((a) => a.getAttribute('href'))
    expect(new Set(hrefs).size).toBe(3)
    expect(hrefs[1]).toBe('/experience?entry=globex-backend-engineer')
  })

  it('marks exactly one link current, with aria-current="true"', () => {
    at('initech-intern'); render(<ExperienceJournal items={items} />)
    expect(current()).toHaveLength(1)
    expect(current()[0]).toHaveAttribute('aria-current', 'true')
  })

  it('keeps every entry in the output, none removed', () => {
    at('globex-backend-engineer')
    const { container } = render(<ExperienceJournal items={items} />)
    for (const e of items) {
      expect(container).toHaveTextContent(e.description)
      expect(container).toHaveTextContent(e.highlights[0])
      expect(container).toHaveTextContent(e.technologies[0])
    }
    expect(container.querySelectorAll('article')).toHaveLength(3)
  })

  it('hides non-selected detail on wide screens only, and keeps it for print', () => {
    at('globex-backend-engineer')
    const { container } = render(<ExperienceJournal items={items} />)
    const panels = [...container.querySelectorAll('article')]
    const hidden = panels.filter((p) => p.className.includes('journal:hidden'))
    expect(hidden).toHaveLength(2)
    expect(hidden.every((p) => p.className.includes('print:block'))).toBe(true)
    expect(panels[1].className).not.toContain('journal:hidden')
    expect(nav().className).toContain('hidden')
    expect(nav().className).toContain('print:hidden')
  })

  it('shows the selected entry as an article named by its h2 title', () => {
    at('globex-backend-engineer'); render(<ExperienceJournal items={items} />)
    const region = screen.getByRole('article', { name: 'Backend Engineer' })
    expect(within(region).getByRole('heading', { level: 2, name: 'Backend Engineer' })).toBeInTheDocument()
    expect(region).toHaveTextContent('About Globex.')
  })

  it('does not add a heading to the list', () => {
    render(<ExperienceJournal items={items} />)
    expect(within(nav()).queryByRole('heading')).toBeNull()
  })

  it('marks the decorative marker glyph aria-hidden', () => {
    render(<ExperienceJournal items={items} />)
    const marker = links()[0].querySelector('[aria-hidden="true"]')
    expect(marker).toHaveTextContent('▸')
  })

  describe('keyboard', () => {
    it('ArrowDown / ArrowUp move focus between links without wrapping', async () => {
      const user = userEvent.setup()
      render(<ExperienceJournal items={items} />)
      links()[0].focus()
      await user.keyboard('{ArrowDown}')
      expect(links()[1]).toHaveFocus()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(links()[2]).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(links()[1]).toHaveFocus()
      links()[0].focus()
      await user.keyboard('{ArrowUp}')
      expect(links()[0]).toHaveFocus()
    })

    it('only prevents default when focus actually moves', () => {
      render(<ExperienceJournal items={items} />)
      const press = (key: string) => {
        const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        document.activeElement!.dispatchEvent(e)
        return e.defaultPrevented
      }
      links()[0].focus()
      expect(press('ArrowUp')).toBe(false)
      expect(press('Home')).toBe(false)
      expect(press('ArrowDown')).toBe(true)
      links()[2].focus()
      expect(press('ArrowDown')).toBe(false)
      expect(press('End')).toBe(false)
      expect(press('Home')).toBe(true)
    })

    it('Home and End jump to the first and last link', async () => {
      const user = userEvent.setup()
      render(<ExperienceJournal items={items} />)
      links()[1].focus()
      await user.keyboard('{End}')
      expect(links()[2]).toHaveFocus()
      await user.keyboard('{Home}')
      expect(links()[0]).toHaveFocus()
    })

    it('leaves keys with modifiers and other keys alone, and does not activate links', async () => {
      const user = userEvent.setup()
      render(<ExperienceJournal items={items} />)
      links()[0].focus()
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      await user.keyboard('j')
      expect(links()[0]).toHaveFocus()
    })

    it('is one Tab stop (roving tabindex): only the selected link is tabbable', () => {
      render(<ExperienceJournal items={items} />)
      const stops = links().filter((a) => a.tabIndex === 0)
      expect(stops).toHaveLength(1)
      expect(stops).toEqual(current())
    })
  })

  it('keeps duplicate titles distinct', () => {
    const dupes = [job(5, 'Acme', 'Engineer'), job(6, 'Acme', 'Engineer')]
    at('acme-engineer-6'); render(<ExperienceJournal items={dupes} />)
    const hrefs = links().map((a) => a.getAttribute('href'))
    expect(new Set(hrefs).size).toBe(2)
    expect(current()).toEqual([links()[1]])
  })
})

describe('ExperienceJournal static markup (what a visitor without JavaScript gets)', () => {
  it('has every role in full in the server-rendered HTML', () => {
    at('initech-intern')
    const html = renderToString(<ExperienceJournal items={items} />).replace(/<!-- -->/g, '')
    for (const e of items) {
      expect(html).toContain(`About ${e.company}.`)
      expect(html).toContain(`Did ${e.company} things`)
    }
    expect((html.match(/<article/g) ?? []).length).toBe(3)
  })

  it('comes from a page that takes no searchParams, so the route stays static', () => {
    expect(ExperiencePage.length).toBe(0)
  })
})
