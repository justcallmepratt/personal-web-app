import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import GlobalError from '@/app/error'
import NotFound from '@/app/not-found'

describe('not-found screen', () => {
  it('names the problem in an h1 and offers ways back', () => {
    render(<NotFound />)
    expect(screen.getByRole('heading', { level: 1, name: '// SIGNAL LOST' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Return home/ })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: /View projects/ })).toHaveAttribute('href', '/projects')
  })
})

describe('error screen', () => {
  it('announces the fault, shows the message and retries', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const reset = vi.fn()
    render(<GlobalError error={new Error('Upstream timed out')} reset={reset} />)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('// SYSTEM_ERROR //')
    expect(alert).toHaveTextContent('Upstream timed out')
    await userEvent.click(screen.getByRole('button', { name: /Reconnect/ }))
    expect(reset).toHaveBeenCalledOnce()
  })

  it('falls back to a generic message', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<GlobalError error={new Error('')} reset={() => {}} />)
    expect(screen.getByRole('alert')).toHaveTextContent('An unexpected error occurred')
  })
})
