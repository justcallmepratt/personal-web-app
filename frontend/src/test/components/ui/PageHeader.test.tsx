import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import PageHeader from '@/components/ui/PageHeader'
import SystemNotice from '@/components/ui/SystemNotice'

describe('PageHeader', () => {
  it('renders the title as the page h1 with the glitch treatment', () => {
    render(<PageHeader title="// PROJECTS" />)
    const heading = screen.getByRole('heading', { level: 1, name: '// PROJECTS' })
    expect(heading).toHaveClass('tracking-wider')
    expect(heading.querySelector('.glitch-text')).toHaveAttribute('data-text', '// PROJECTS')
  })

  it('takes the page spacing and alignment from className', () => {
    render(<PageHeader title="// CAREER LOG" className="mb-8 text-center" />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('mb-8', 'text-center')
  })
})

describe('SystemNotice', () => {
  it('renders one line of mono system text', () => {
    render(<SystemNotice className="text-center">{'// No log entries //'}</SystemNotice>)
    const notice = screen.getByText('// No log entries //')
    expect(notice.tagName).toBe('P')
    expect(notice).toHaveClass('text-cp-red', 'text-center')
  })
})
