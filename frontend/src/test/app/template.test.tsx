import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import Template from '@/app/template'
import ProjectsTemplate from '@/app/projects/template'

describe('route template', () => {
  it('renders its children inside .route-enter (no startViewTransition in jsdom)', () => {
    const { container } = render(<Template><p>page</p></Template>)
    const wrapper = container.querySelector('.route-enter')
    expect(wrapper).not.toBeNull()
    expect(wrapper).toContainElement(screen.getByText('page'))
  })

  it('is shared by the projects segment', () => {
    expect(ProjectsTemplate).toBe(Template)
  })
})
