import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'

const seen = vi.hoisted(() => ({ props: [] as Record<string, unknown>[] }))

// Capture what the template hands to React's <ViewTransition>; jsdom has no
// document.startViewTransition, so the real component cannot be observed.
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    ViewTransition: (props: { children?: React.ReactNode } & Record<string, unknown>) => {
      seen.props.push(props)
      return props.children
    },
  }
})

import Template from '@/app/template'
import ProjectsTemplate from '@/app/projects/template'

beforeEach(() => {
  seen.props.length = 0
})

describe('route template', () => {
  it('renders its children inside .route-enter', () => {
    const { container } = render(<Template><p>page</p></Template>)
    const wrapper = container.querySelector('.route-enter')
    expect(wrapper).not.toBeNull()
    expect(wrapper).toContainElement(screen.getByText('page'))
  })

  it('wraps the page in a ViewTransition that names enter and exit "route" and leaves the rest alone', () => {
    const { container } = render(<Template><p>page</p></Template>)
    expect(seen.props).toHaveLength(1)
    expect(seen.props[0]).toMatchObject({ enter: 'route', exit: 'route', default: 'none' })
    // The wrapper is the transition's direct child, so it is what gets captured.
    expect(container.firstElementChild?.classList.contains('route-enter')).toBe(true)
  })

  it('is shared by the projects segment', () => {
    expect(ProjectsTemplate).toBe(Template)
  })
})
