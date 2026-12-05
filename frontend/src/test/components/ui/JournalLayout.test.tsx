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

const entries = ['a', 'b', 'c'].map((id) => ({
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
    expect(links().map((l) => l.getAttribute('href'))).toEqual(['/things?item=a', '/things?item=b', '/things?item=c'])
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
    expect(html).toContain('Title c')
    expect((html.match(/<article/g) ?? []).length).toBe(3)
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

  it('keeps other query parameters and the hash when it changes the entry', async () => {
    const user = userEvent.setup()
    act(() => { window.history.replaceState(null, '', '/things?utm=1&item=a#frag'); url.notify() })
    render(journal)
    await user.click(links()[1])
    expect(window.location.search).toBe('?utm=1&item=b')
    expect(window.location.hash).toBe('#frag')
    expect(current()).toEqual([links()[1]])
  })

  it('adds the entry parameter when the URL has none, keeping the rest', async () => {
    const user = userEvent.setup()
    act(() => { window.history.replaceState(null, '', '/things?utm=1'); url.notify() })
    render(journal)
    await user.click(links()[1])
    expect(window.location.search).toBe('?utm=1&item=b')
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

const tabbable = () => links().filter((l) => l.tabIndex === 0)

describe('JournalNav roving tabindex', () => {
  it('has exactly one tabbable link: the first entry with no query', () => {
    render(journal)
    expect(tabbable()).toEqual([links()[0]])
    expect(links().filter((l) => l.tabIndex === -1)).toHaveLength(2)
  })

  it('makes the deep-linked entry the tabbable one', () => {
    at('?item=c')
    render(journal)
    expect(tabbable()).toEqual([links()[2]])
  })

  it('renders the same tabindex on the server as on first render', () => {
    const html = renderToString(journal)
    expect((html.match(/tabindex="0"/g) ?? []).length).toBe(1)
    expect((html.match(/tabindex="-1"/g) ?? []).length).toBe(2)
  })

  it('moves the tabbable link with the arrow keys, Home and End', async () => {
    const user = userEvent.setup()
    render(journal)
    await user.tab()
    expect(links()[0]).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(links()[1]).toHaveFocus()
    expect(tabbable()).toEqual([links()[1]])
    await user.keyboard('{End}')
    expect(tabbable()).toEqual([links()[2]])
    await user.keyboard('{Home}')
    expect(tabbable()).toEqual([links()[0]])
  })

  it('reaches the entry content in one Tab and returns on one Shift+Tab', async () => {
    const user = userEvent.setup()
    render(
      <JournalLayout
        entries={entries.map((e) => ({ ...e, detail: <><h2 id={journalHeadingId('item', e.id)}>T {e.id}</h2><button>Act {e.id}</button></> }))}
        basePath="/things" param="item" navLabel="Things"
      />,
    )
    await user.tab()
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(links()[2]).toHaveFocus()
    await user.tab()
    // jsdom applies no CSS, so the hidden panels are in the tab order here; the browser check covers them.
    expect(screen.getAllByRole('button', { name: /^Act / })[0]).toHaveFocus()
    expect(links().every((l) => l.tabIndex !== 0 || l === links()[2])).toBe(true)
    await user.tab({ shift: true })
    expect(links()[2]).toHaveFocus()
  })

  it('goes back to the selected link when focus leaves after browsing without selecting', async () => {
    const user = userEvent.setup()
    render(<><JournalLayout entries={entries} basePath="/things" param="item" navLabel="Things" /><button>after</button></>)
    await user.tab()
    await user.keyboard('{ArrowDown}')
    await user.tab()
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus()
    expect(tabbable()).toEqual([links()[0]])
    await user.tab({ shift: true })
    expect(links()[0]).toHaveFocus()
  })

  it('moves to the selected entry after a click, Enter, back and forward', async () => {
    const user = userEvent.setup()
    render(journal)
    await user.click(links()[1])
    expect(tabbable()).toEqual([links()[1]])
    act(() => { window.history.replaceState(null, '', '/things?item=c'); window.dispatchEvent(new PopStateEvent('popstate')) })
    expect(tabbable()).toEqual([links()[1]]) // focus is still in the list on the clicked link
    act(() => (document.activeElement as HTMLElement).blur())
    expect(tabbable()).toEqual([links()[2]])
    act(() => { window.history.replaceState(null, '', '/things'); window.dispatchEvent(new PopStateEvent('popstate')) })
    expect(tabbable()).toEqual([links()[0]])
  })

  it('follows back and forward when focus is outside the list', () => {
    render(journal)
    act(() => { window.history.replaceState(null, '', '/things?item=b'); window.dispatchEvent(new PopStateEvent('popstate')) })
    expect(tabbable()).toEqual([links()[1]])
    act(() => { window.history.replaceState(null, '', '/things'); window.dispatchEvent(new PopStateEvent('popstate')) })
    expect(tabbable()).toEqual([links()[0]])
  })

  it('keeps one tabbable link when a mouse click lands on a link and focus moves on', async () => {
    const user = userEvent.setup()
    render(journal)
    await user.click(links()[2])
    expect(tabbable()).toEqual([links()[2]])
    await user.click(document.body)
    expect(tabbable()).toEqual([links()[2]])
  })

  it('shows a hint that is not a link, described to assistive tech once', () => {
    render(journal)
    const nav = screen.getByRole('navigation', { name: 'Things' })
    const hint = nav.querySelector('#journal-hint-item')!
    expect(hint).toHaveTextContent('↑ ↓ browse · Enter open')
    expect(hint).toHaveTextContent('In focus mode, up and down arrows move between entries. Enter opens one.')
    expect(hint.querySelector('.sr-only')!.className).toContain('normal-case')
    expect(links()[0]).toHaveAccessibleDescription('In focus mode, up and down arrows move between entries. Enter opens one.')
    expect(links()[1]).not.toHaveAttribute('aria-describedby')
    expect(links()[1]).toHaveAccessibleDescription('')
  })

  it('shows the hint only while focus is inside the list, without moving anything', () => {
    render(journal)
    const hint = screen.getByRole('navigation', { name: 'Things' }).querySelector('#journal-hint-item')!
    expect(hint.className).toContain('invisible')
    expect(hint.className).toContain('group-has-[:focus-visible]:visible')
  })

  it('stops describing the link once the arrow keys are in use', async () => {
    const user = userEvent.setup()
    render(journal)
    await user.tab()
    expect(links()[0]).toHaveAttribute('aria-describedby', 'journal-hint-item')
    await user.keyboard('{ArrowDown}')
    expect(links()[1]).not.toHaveAttribute('aria-describedby')
  })
})

describe('JournalLayout without scripting', () => {
  it('shows the list and the two-pane layout only where scripting is on', () => {
    const { container } = render(journal)
    expect(screen.getByRole('navigation', { name: 'Things' }).className).toContain('hidden journal:block')
    const articles = [...container.querySelectorAll('article')]
    // Nothing hides a panel except the journal: variant (screen, min-width and scripting: enabled), and print shows it again.
    expect(articles[1].className).toContain('journal:hidden')
    expect(articles[1].className).not.toMatch(/(^|\s)hidden(\s|$)/)
    expect(articles[1].className).toContain('print:block')
  })

  it('defines journal: as screen AND wide AND scripting (screen, or it beats print: when printing wide)', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync('src/app/globals.css', 'utf8')
    expect(css).toMatch(/@custom-variant journal \(@media screen and \(min-width: 64rem\) and \(scripting: enabled\)\)/)
  })
})

describe('JournalNav links', () => {
  it('are not prefetched: a click only pushes history, so the ?entry= payloads would be wasted', async () => {
    const { readFileSync } = await import('node:fs')
    expect(readFileSync('src/components/ui/JournalNav.tsx', 'utf8')).toMatch(/<Link[^>]*\n[^>]*prefetch=\{false\}/)
  })
})

describe('JournalLayout detail column', () => {
  it('fills its grid column in the journal layout (no auto margins that shrink it to its content)', () => {
    const { container } = render(journal)
    const column = container.querySelector('article')!.parentElement!.parentElement!
    expect(column.className).toContain('journal:mx-0')
  })
})
