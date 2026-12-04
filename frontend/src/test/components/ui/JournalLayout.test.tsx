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
    expect(screen.getByRole('article', { name: 'Title a' })).toBeInTheDocument()
  })

  it('does not make a region landmark per entry', () => {
    render(<JournalLayout entries={entries} selected="a" basePath="/things" param="item" navLabel="Things" />)
    expect(screen.queryAllByRole('region')).toHaveLength(0)
  })

  it('has an empty polite status on first render', () => {
    render(<JournalLayout entries={entries} selected="a" basePath="/things" param="item" navLabel="Things" />)
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()
    expect(status.className).toContain('sr-only')
  })

  it('announces the newly shown entry when the selection changes, and keeps focus', () => {
    const { rerender } = render(<JournalLayout entries={entries} selected="a" basePath="/things" param="item" navLabel="Things" />)
    const link = screen.getAllByRole('link')[1]
    link.focus()
    rerender(<JournalLayout entries={entries} selected="b" basePath="/things" param="item" navLabel="Things" />)
    expect(screen.getByRole('status')).toHaveTextContent('Showing Label b')
    expect(link).toHaveFocus()
    rerender(<JournalLayout entries={entries} selected="a" basePath="/things" param="item" navLabel="Things" />)
    expect(screen.getByRole('status')).toHaveTextContent('Showing Label a')
  })

  it('does not announce again when re-rendered with the same selection', () => {
    const { rerender } = render(<JournalLayout entries={entries} selected="a" basePath="/things" param="item" navLabel="Things" />)
    rerender(<JournalLayout entries={entries} selected="a" basePath="/things" param="item" navLabel="Things" />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('reserves the marker width on unselected items with visibility, not colour', () => {
    render(<JournalLayout entries={entries} selected="a" basePath="/things" param="item" navLabel="Things" />)
    const [on, off] = screen.getAllByRole('link').map((l) => l.querySelector('[aria-hidden="true"]')!)
    expect(on.className).not.toContain('invisible')
    expect(off.className).toContain('invisible')
    expect(off.className).not.toContain('text-transparent')
  })

  it('escapes ids in the query string', () => {
    render(<JournalLayout entries={[{ ...entries[0], id: 'a b&c' }]} selected="a b&c" basePath="/x" navLabel="X" />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/x?entry=a%20b%26c')
  })
})

describe('JournalLayout detail column', () => {
  it('fills its grid column from lg up (no auto margins that shrink it to its content)', () => {
    const { container } = render(<JournalLayout entries={entries} selected="a" basePath="/x" navLabel="X" />)
    const column = container.querySelector('article')!.parentElement!.parentElement!
    expect(column.className).toContain('lg:mx-0')
  })
})
