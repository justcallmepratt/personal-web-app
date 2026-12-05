import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import Footer from '@/components/layout/Footer'
import { DISCLAIMER_SHORT } from '@/lib/credits'

describe('Footer', () => {
  it('is the page-level contentinfo landmark', () => {
    render(<Footer />)
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('shows the copyright year, the short disclaimer and a link to /credits', () => {
    render(<Footer year={2031} />)
    const footer = screen.getByRole('contentinfo')
    expect(footer).toHaveTextContent('© 2031')
    expect(footer).toHaveTextContent(DISCLAIMER_SHORT)
    expect(screen.getByRole('link', { name: /credits/i })).toHaveAttribute('href', '/credits')
  })

  it('is compact: tight padding, small type, one row from sm up, first line still uppercase and tracked', () => {
    render(<Footer year={2031} />)
    const footer = screen.getByRole('contentinfo')
    expect(footer).toHaveClass('py-2', 'text-xs', 'uppercase', 'tracking-wider', 'text-cp-muted', 'print:hidden')
    expect(footer).toHaveClass('flex-col', 'sm:flex-row')
    expect(footer).not.toHaveClass('py-8', 'md:py-10')
    const [first, second] = Array.from(footer.querySelectorAll('p'))
    expect(first).toHaveTextContent('© 2031 · Compiled in Tampa, FL')
    expect(second).toHaveClass('normal-case')
    expect(second).not.toHaveClass('mt-2')
  })

  it('keeps the credits link a hit area of at least 24px tall (WCAG 2.2 target size)', () => {
    render(<Footer />)
    const link = screen.getByRole('link', { name: 'Credits and licences' })
    expect(link).toHaveClass('inline-flex', 'min-h-6', 'items-center')
  })

  it('keeps the brand name on one line without changing the text', () => {
    render(<Footer />)
    const brand = screen.getByText('CD PROJEKT RED')
    expect(brand.tagName).toBe('SPAN')
    expect(brand).toHaveClass('whitespace-nowrap')
    expect(screen.getByRole('contentinfo')).toHaveTextContent(DISCLAIMER_SHORT)
  })

  it('separates the two items with an aria-hidden dot shown from sm up only', () => {
    render(<Footer />)
    const sep = screen.getByRole('contentinfo').querySelector('span[aria-hidden="true"]')
    expect(sep).not.toBeNull()
    expect(sep).toHaveTextContent('·')
    expect(sep).toHaveClass('hidden', 'sm:inline')
  })

  it('defaults to the current year', () => {
    render(<Footer />)
    expect(screen.getByRole('contentinfo')).toHaveTextContent(String(new Date().getFullYear()))
  })

  it('does not claim endorsement or a licence', () => {
    render(<Footer />)
    const text = screen.getByRole('contentinfo').textContent ?? ''
    expect(text).toMatch(/not endorsed/i)
    expect(text).not.toMatch(/licensed by|official partner/i)
  })
})
