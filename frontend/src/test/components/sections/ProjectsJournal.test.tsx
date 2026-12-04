import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, afterEach } from 'vitest'
import ProjectsJournal from '@/components/sections/ProjectsJournal'
import ProjectsGrid from '@/components/sections/ProjectsGrid'
import ProjectsPage from '@/app/projects/page'
import { api } from '@/lib/api'
import { journalSlugs } from '@/lib/journal'
import { plannedProjects } from '@/content'
import type { Project } from '@/lib/types'

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

const proj = (id: number, title: string, extra: Partial<Project> = {}): Project => ({
  id, title, description: `About ${title}.`, longDescription: '', tags: [`Tag${id}`], stack: [],
  demoUrl: '', repoUrl: '', imageUrl: '', featured: false, sortOrder: id, createdAt: '2024-01-01', ...extra,
})

const items = [
  proj(1, 'Alpha App', { featured: true, repoUrl: 'https://example.test/alpha' }),
  proj(2, 'Beta Service', { demoUrl: '/projects/kafka' }),
  proj(3, 'Gamma Tool'),
]

const nav = () => screen.getByRole('navigation', { name: 'Project entries' })
const links = () => within(nav()).getAllByRole('link')
const current = () => links().filter((a) => a.hasAttribute('aria-current'))

describe('ProjectsJournal', () => {
  it('lists every project as a link in a labelled nav, titled by the project', () => {
    render(<ProjectsJournal projects={items} />)
    expect(links()).toHaveLength(3)
    expect(links()[1]).toHaveTextContent('Beta Service')
  })

  it('selects the first project by default', () => {
    render(<ProjectsJournal projects={items} />)
    expect(current()).toEqual([links()[0]])
  })

  it('selects the project named by ?entry=', () => {
    render(<ProjectsJournal projects={items} selected="beta-service" />)
    expect(current()).toEqual([links()[1]])
  })

  it('falls back to the first project for an unknown value', () => {
    render(<ProjectsJournal projects={items} selected="nope" />)
    expect(current()).toEqual([links()[0]])
  })

  it('gives each link a unique /projects?entry= href', () => {
    render(<ProjectsJournal projects={items} />)
    const hrefs = links().map((a) => a.getAttribute('href'))
    expect(new Set(hrefs).size).toBe(3)
    expect(hrefs[1]).toBe('/projects?entry=beta-service')
  })

  it('marks exactly one link current, with aria-current="true"', () => {
    render(<ProjectsJournal projects={items} selected="gamma-tool" />)
    expect(current()).toHaveLength(1)
    expect(current()[0]).toHaveAttribute('aria-current', 'true')
  })

  it('keeps duplicate titles distinct', () => {
    render(<ProjectsJournal projects={[proj(5, 'Same'), proj(6, 'Same')]} selected="same-6" />)
    expect(new Set(links().map((a) => a.getAttribute('href'))).size).toBe(2)
    expect(current()).toEqual([links()[1]])
  })

  it('keeps every project in the output, none removed', () => {
    const { container } = render(<ProjectsJournal projects={items} selected="beta-service" />)
    for (const p of items) {
      expect(container).toHaveTextContent(p.description)
      expect(container).toHaveTextContent(p.tags[0])
    }
    expect(container.querySelectorAll('article')).toHaveLength(3)
  })

  it('names every article by exactly one element through aria-labelledby', () => {
    const { container } = render(<ProjectsJournal projects={items} selected="beta-service" />)
    const articles = [...container.querySelectorAll('article')]
    expect(articles).toHaveLength(3)
    for (const article of articles) {
      const id = article.getAttribute('aria-labelledby')
      expect(id).toBeTruthy()
      expect(container.querySelectorAll(`[id="${id}"]`)).toHaveLength(1)
    }
    expect(new Set(articles.map((a) => a.getAttribute('aria-labelledby'))).size).toBe(3)
  })

  it('hides unselected detail on wide screens only and keeps it for print', () => {
    const { container } = render(<ProjectsJournal projects={items} selected="beta-service" />)
    const panels = [...container.querySelectorAll('article')]
    const hidden = panels.filter((p) => p.className.includes('lg:hidden'))
    expect(hidden).toHaveLength(2)
    expect(hidden.every((p) => p.className.includes('print:block'))).toBe(true)
    expect(panels[1].className).not.toContain('lg:hidden')
    expect(nav().className).toContain('print:hidden')
  })

  it('shows the selected project as an article named by its h2, in the existing panel', () => {
    const { container } = render(<ProjectsJournal projects={items} selected="alpha-app" />)
    const region = screen.getByRole('article', { name: 'Alpha App' })
    expect(within(region).getByRole('heading', { level: 2, name: 'Alpha App' })).toBeInTheDocument()
    expect(region.querySelector('.hud-clip')).not.toBeNull()
    expect(within(region).getByRole('link', { name: /REPO/ })).toHaveAttribute('href', 'https://example.test/alpha')
    expect(container.querySelectorAll('.hud-clip')).toHaveLength(3)
  })

  it('keeps the Kafka project an ordinary entry whose panel links to /projects/kafka', () => {
    render(<ProjectsJournal projects={items} selected="beta-service" />)
    const region = screen.getByRole('article', { name: 'Beta Service' })
    expect(within(region).getByRole('link', { name: /DEMO/ })).toHaveAttribute('href', '/projects/kafka')
    expect(links()[1]).toHaveAttribute('href', '/projects?entry=beta-service')
  })

  it('uses the decorative GIG label as the aria-hidden kicker and Featured as real text', () => {
    render(<ProjectsJournal projects={items} />)
    const hidden = [...links()[1].querySelectorAll('[aria-hidden="true"]')].map((e) => e.textContent)
    expect(hidden).toContain('GIG 02')
    expect(links()[0]).toHaveTextContent('Featured')
    const feat = [...links()[0].querySelectorAll('span')].find((s) => s.textContent === 'Featured')
    expect(feat?.closest('[aria-hidden="true"]')).toBeNull()
    expect(links()[1]).not.toHaveTextContent('Featured')
  })

  it('does not add a heading to the list', () => {
    render(<ProjectsJournal projects={items} />)
    expect(within(nav()).queryByRole('heading')).toBeNull()
  })

  it('moves focus with arrows, Home and End', async () => {
    const user = userEvent.setup()
    render(<ProjectsJournal projects={items} />)
    links()[0].focus()
    await user.keyboard('{ArrowDown}')
    expect(links()[1]).toHaveFocus()
    await user.keyboard('{End}')
    expect(links()[2]).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(links()[1]).toHaveFocus()
    await user.keyboard('{Home}')
    expect(links()[0]).toHaveFocus()
  })
})

describe('ProjectsGrid (home page) is unchanged', () => {
  it('renders no ids, no journal articles and keeps its heading level', () => {
    const { container } = render(<ProjectsGrid projects={items} headingLevel={3} />)
    expect(container.querySelector('[id]')).toBeNull()
    expect(container.querySelector('article')).toBeNull()
    expect(container.querySelector('nav')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3)
    expect(container.firstElementChild?.className).toBe('grid sm:grid-cols-2 lg:grid-cols-3 gap-6')
  })
})

describe('/projects page', () => {
  it('keeps planned projects out of the journal nav, in their own section below', async () => {
    vi.stubEnv('BACKEND_URL', '')
    render(await ProjectsPage({ searchParams: Promise.resolve({}) }))
    const names = links().map((a) => a.textContent)
    for (const p of plannedProjects) {
      expect(names.join(' ')).not.toContain(p.name)
    }
    expect(screen.getByRole('region', { name: /in the works/i })).toBeInTheDocument()
    expect(nav().contains(screen.getByRole('region', { name: /in the works/i }))).toBe(false)
  })

  it('selects the entry from searchParams and falls back when unknown', async () => {
    vi.stubEnv('BACKEND_URL', '')
    const all = await api.getProjects()
    const second = journalSlugs(all.map((p) => ({ id: p.id, title: p.title })))[1]
    const { unmount } = render(await ProjectsPage({ searchParams: Promise.resolve({ entry: second }) }))
    expect(current()).toEqual([links()[1]])
    unmount()
    render(await ProjectsPage({ searchParams: Promise.resolve({ entry: 'nope' }) }))
    expect(current()).toEqual([links()[0]])
  })
})
