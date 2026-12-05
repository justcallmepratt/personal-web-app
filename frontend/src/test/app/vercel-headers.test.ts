import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

interface Rule { source: string; headers: { key: string; value: string }[] }
const config = JSON.parse(readFileSync(join(process.cwd(), 'vercel.json'), 'utf8')) as { headers: Rule[] }
const site = config.headers.find((r) => r.source === '/(.*)')!
const value = (key: string) => site.headers.find((h) => h.key === key)?.value

describe('vercel.json site-wide headers', () => {
  it('disables the legacy XSS auditor, which can create side channels in old browsers', () => {
    expect(value('X-XSS-Protection')).toBe('0')
  })

  it('keeps the other hardening headers', () => {
    expect(value('X-Content-Type-Options')).toBe('nosniff')
    expect(value('X-Frame-Options')).toBe('DENY')
    expect(value('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(value('Strict-Transport-Security')).toMatch(/^max-age=\d+/)
  })
})
