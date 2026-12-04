import { render, screen, within } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import JournalLayout, { journalHeadingId } from '@/components/ui/JournalLayout'

const entries = ['a', 'b'].map((id) => ({
  id, label: `Label ${id}`, meta: `Meta ${id}`,
  detail: <h2 id={journalHeadingId('item', id)}>Title {id}</h2>,
}))

describe('JournalLayout', () => {
  it('uses the configured param and base path in every href', () => {
    render(<JournalLayout entries={entries} selected="b" basePath="/things" param="item" navLabel="Things" />)
    const links = within(screen.getByRole('navigation', { name: 'Things' })).getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/things?item=a', '/things?item=b'])
    expect(links[1]).toHaveAttribute('aria-current', 'true')
  })

  it('names each panel by the heading the entry renders', () => {
    render(<JournalLayout entries={entries} selected="a" basePath="/things" param="item" navLabel="Things" />)
    expect(screen.getByRole('region', { name: 'Title a' })).toBeInTheDocument()
  })

  it('escapes ids in the query string', () => {
    render(<JournalLayout entries={[{ ...entries[0], id: 'a b&c' }]} selected="a b&c" basePath="/x" navLabel="X" />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/x?entry=a%20b%26c')
  })
})

describe('JournalLayout detail column', () => {
  it('fills its grid column from lg up (no auto margins that shrink it to its content)', () => {
    const { container } = render(<JournalLayout entries={entries} selected="a" basePath="/x" navLabel="X" />)
    const column = container.querySelector('section')!.parentElement!.parentElement!
    expect(column.className).toContain('lg:mx-0')
  })
})
