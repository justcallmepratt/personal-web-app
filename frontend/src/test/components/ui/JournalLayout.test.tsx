import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { useSyncExternalStore } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import JournalLayout from '@/components/ui/JournalLayout'
import { journalHeadingId } from '@/lib/journal'

// Stand-in for Next's useSearchParams: it follows window.location, and Next
// syncs history.pushState and popstate with the real one the same way.
const url = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  return {
    notify: () => listeners.forEach((l) => l()),
    subscribe: (l: () => void) => {
      listeners.add(l)
      window.addEventListener('popstate', l)
      return () => { listeners.delete(l); window.removeEventListener('popstate', l) }
    },
  }
})
vi.mock('next/navigation', () => ({
  useSearchParams: () => {
    const search = useSyncExternalStore(url.subscribe, () => window.location.search, () => '')
    return new URLSearchParams(search)
  },
}))
const realPush = window.history.pushState.bind(window.history)
window.history.pushState = (...args: Parameters<History['pushState']>) => { realPush(...args); url.notify() }
const at = (query = '') => act(() => { window.history.replaceState(null, '', `/things${query}`); url.notify() })
beforeEach(() => { at() })

const entries = ['a', 'b'].map((id) => ({
  id, label: `Label ${id}`, meta: `Meta ${id}`,
  detail: <h2 id={journalHeadingId('item', id)}>Title {id}</h2>,
}))

const journal = <JournalLayout entries={entries} basePath="/things" param="item" navLabel="Things" />
const links = () => within(screen.getByRole('navigation', { name: 'Things' })).getAllByRole('link')
const current = () => links().filter((l) => l.hasAttribute('aria-current'))

describe('JournalLayout', () => {
  it('uses the configured param and base path in every href', () => {
    at('?item=b')
    render(journal)
    expect(links().map((l) => l.getAttribute('href'))).toEqual(['/things?item=a', '/things?item=b'])
    expect(links()[1]).toHaveAttribute('aria-current', 'true')
  })

  it('selects the first entry with no query, and for an unknown one', () => {
    const { unmount } = render(journal)
    expect(current()).toEqual([links()[0]])
    unmount()
    at('?item=nope')
    render(journal)
    expect(current()).toEqual([links()[0]])
  })

  it('selects the entry the query names', () => {
    at('?item=b')
    render(journal)
    expect(current()).toEqual([links()[1]])
  })

  it('ignores other query parameters', () => {
    at('?entry=b&other=1')
    render(journal)
    expect(current()).toEqual([links()[0]])
  })

  it('has every entry in the server-rendered markup, whichever is selected', () => {
    const html = renderToString(journal).replace(/<!-- -->/g, '')
    expect(html).toContain('Title a')
    expect(html).toContain('Title b')
    expect((html.match(/<article/g) ?? []).length).toBe(2)
  })

  it('names each panel by the heading the entry renders', () => {
    render(journal)
    expect(screen.getByRole('article', { name: 'Title a' })).toBeInTheDocument()
  })

  it('does not make a region landmark per entry', () => {
    render(journal)
    expect(screen.queryAllByRole('region')).toHaveLength(0)
  })

  it('has an empty polite status on first render, also for a deep link', () => {
    at('?item=b')
    render(journal)
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()
    expect(status.className).toContain('sr-only')
  })

  it('changes the entry and the URL on a plain click, announces it, and keeps focus', async () => {
    const user = userEvent.setup()
    render(journal)
    await user.click(links()[1])
    expect(window.location.search).toBe('?item=b')
    expect(current()).toEqual([links()[1]])
    expect(screen.getByRole('status')).toHaveTextContent('Showing Label b')
    expect(links()[1]).toHaveFocus()
  })

  it('follows back and forward', async () => {
    const user = userEvent.setup()
    render(journal)
    await user.click(links()[1])
    act(() => { window.history.replaceState(null, '', '/things'); window.dispatchEvent(new PopStateEvent('popstate')) })
    expect(current()).toEqual([links()[0]])
    expect(screen.getByRole('status')).toHaveTextContent('Showing Label a')
    act(() => { window.history.replaceState(null, '', '/things?item=b'); window.dispatchEvent(new PopStateEvent('popstate')) })
    expect(current()).toEqual([links()[1]])
  })

  it('does not push the same URL twice', async () => {
    const user = userEvent.setup()
    const push = vi.spyOn(window.history, 'pushState')
    at('?item=b')
    render(journal)
    await user.click(links()[1])
    expect(push).not.toHaveBeenCalled()
    push.mockRestore()
  })

  it('leaves modified clicks to the browser', async () => {
    const user = userEvent.setup()
    render(journal)
    await user.keyboard('{Control>}')
    await user.click(links()[1])
    await user.keyboard('{/Control}')
    expect(window.location.search).toBe('')
    expect(current()).toEqual([links()[0]])
  })

  it('does not announce again when the query changes to the same selection', () => {
    render(journal)
    at('?item=a')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('reserves the marker width on unselected items with visibility, not colour', () => {
    render(journal)
    const [on, off] = links().map((l) => l.querySelector('[aria-hidden="true"]')!)
    expect(on.className).not.toContain('invisible')
    expect(off.className).toContain('invisible')
    expect(off.className).not.toContain('text-transparent')
  })

  it('escapes ids in the query string', () => {
    render(<JournalLayout entries={[{ ...entries[0], id: 'a b&c' }]} basePath="/x" navLabel="X" />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/x?entry=a%20b%26c')
  })
})

describe('JournalLayout without scripting', () => {
  it('shows the list and the two-pane layout only where scripting is on', () => {
    const { container } = render(journal)
    expect(screen.getByRole('navigation', { name: 'Things' }).className).toContain('hidden journal:block')
    const articles = [...container.querySelectorAll('article')]
    // Nothing hides a panel except the journal: variant (min-width and scripting: enabled), and print shows it again.
    expect(articles[1].className).toContain('journal:hidden')
    expect(articles[1].className).not.toMatch(/(^|\s)hidden(\s|$)/)
    expect(articles[1].className).toContain('print:block')
  })

  it('defines journal: as wide AND scripting', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync('src/app/globals.css', 'utf8')
    expect(css).toMatch(/@custom-variant journal \(@media \(min-width: 64rem\) and \(scripting: enabled\)\)/)
  })
})

describe('JournalLayout detail column', () => {
  it('fills its grid column in the journal layout (no auto margins that shrink it to its content)', () => {
    const { container } = render(journal)
    const column = container.querySelector('article')!.parentElement!.parentElement!
    expect(column.className).toContain('journal:mx-0')
  })
})
