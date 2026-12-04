import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import CertificationsList from '@/components/sections/CertificationsList'
import ProjectsGrid from '@/components/sections/ProjectsGrid'
import ResearchList from '@/components/sections/ResearchList'
import type { Project } from '@/lib/types'

function project(id: number, featured = false): Project {
  return {
    id, title: `Project ${id}`, description: 'd', longDescription: '', tags: [], stack: [],
    demoUrl: '', repoUrl: '', imageUrl: '', featured, sortOrder: id, createdAt: '2024-01-01',
  }
}

/** Every element carrying exactly this text, and whether it is hidden from assistive tech. */
function hiddenLabel(container: HTMLElement, text: string) {
  const el = [...container.querySelectorAll('span')].find((s) => s.textContent === text)
  return el?.getAttribute('aria-hidden')
}

describe('project panel: gig file', () => {
  it('numbers each file by position, zero-padded, as a decorative label', () => {
    const { container } = render(<ProjectsGrid projects={[project(7), project(3)]} />)
    expect(hiddenLabel(container, 'GIG 01')).toBe('true')
    expect(hiddenLabel(container, 'GIG 02')).toBe('true')
    expect(screen.queryByText('GIG 03')).not.toBeInTheDocument()
  })

  it('keeps the chamfered frame', () => {
    const { container } = render(<ProjectsGrid projects={[project(1)]} />)
    expect(container.querySelector('.hud-clip')).not.toBeNull()
  })

  it('shows a status tag only from data: featured is real text, nothing is invented', () => {
    render(<ProjectsGrid projects={[project(1, true), project(2, false)]} />)
    expect(screen.getAllByText(/featured/i)).toHaveLength(1)
    expect(screen.queryByText(/shipped|in progress|planned/i)).not.toBeInTheDocument()
  })
})

describe('certification panel: credential plate', () => {
  const base = { id: 1, name: 'Cert', issuer: 'Issuer' }

  it('shows issuer and date as text in the plate', () => {
    const { container } = render(<CertificationsList items={[{ ...base, date: '2023-05' }]} />)
    expect(screen.getByText('Issuer')).toBeInTheDocument()
    expect(screen.getByText('May 2023')).toBeInTheDocument()
    expect(container.querySelector('.cred-plate')).not.toBeNull()
    expect(container.querySelector('.hud-clip')).toBeNull()
  })

  it('shows the verified tag only when there is a credential link', () => {
    const { rerender } = render(<CertificationsList items={[base]} />)
    expect(screen.queryByText('VERIFIED')).not.toBeInTheDocument()
    rerender(<CertificationsList items={[{ ...base, url: 'javascript:alert(1)' }]} />)
    expect(screen.queryByText('VERIFIED')).not.toBeInTheDocument()
    rerender(<CertificationsList items={[{ ...base, credentialId: 'X-1' }]} />)
    expect(screen.queryByText('VERIFIED')).not.toBeInTheDocument()
    rerender(<CertificationsList items={[{ ...base, url: 'https://example.test/v' }]} />)
    expect(screen.getByText('VERIFIED')).toBeInTheDocument()
    expect(screen.getByText('VERIFIED')).not.toHaveAttribute('aria-hidden')
  })

  it('puts the heading before the issuer in the DOM, and keeps the meta row visually first', () => {
    const { container } = render(<CertificationsList items={[{ ...base, date: '2023-05', url: 'https://example.test/v' }]} />)
    const heading = screen.getByRole('heading', { name: 'Cert' })
    const issuer = screen.getByText('Issuer')
    expect(heading.compareDocumentPosition(issuer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const plate = container.querySelector('.cred-plate')!
    expect(plate.className).toContain('flex-col')
    const meta = issuer.closest('p')!.parentElement!
    const body = heading.closest('[class*="order-"]')!
    expect(meta.className).toContain('order-1')
    expect(body.className).toContain('order-2')
  })

  it('gives the VERIFIED tag screen-reader context without changing its visible text', () => {
    render(<CertificationsList items={[{ ...base, url: 'https://example.test/v' }]} />)
    const tag = screen.getByText('VERIFIED')
    expect(tag.querySelector('.sr-only')).toHaveTextContent('credential link available')
    expect(tag).toHaveTextContent(/^VERIFIED.*credential link available$/)
  })

  it('hides decorative glyphs from assistive tech', () => {
    const { container } = render(<CertificationsList items={[{ ...base, url: 'https://example.test/v' }]} />)
    for (const el of container.querySelectorAll('[data-decor]')) {
      expect(el).toHaveAttribute('aria-hidden', 'true')
    }
  })
})

describe('research panel: data shard document', () => {
  const paper = { id: 1, title: 'Paper', summary: 'S', date: '2020-05', sortOrder: 1 }

  it('has a decorative DOC label and the year as real text, no chamfer', () => {
    const { container } = render(<ResearchList items={[paper]} />)
    expect(hiddenLabel(container, 'DOC')).toBe('true')
    const date = screen.getByText('May 2020')
    expect(date).not.toHaveAttribute('aria-hidden')
    expect(container.querySelector('.doc-panel')).not.toBeNull()
    expect(container.querySelector('.hud-clip, .hud-panel')).toBeNull()
  })

  it('falls back to the type label as text when there is no date', () => {
    render(<ResearchList items={[{ ...paper, date: undefined }]} />)
    expect(screen.getByText('Research')).toBeInTheDocument()
  })
})
