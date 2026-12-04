import { describe, it, expect } from 'vitest'
import { journalSlugs, resolveEntry } from '@/lib/journal'
import { entrySlugs } from '@/lib/experience'

const t = (id: number, title: string) => ({ id, title })

describe('journalSlugs', () => {
  it('derives a readable URL-safe slug from the title', () => {
    expect(journalSlugs([t(1, 'Kafka Producer & Consumer Demo')])).toEqual(['kafka-producer-consumer-demo'])
  })

  it('gives projects with identical titles distinct, id-based slugs', () => {
    const slugs = journalSlugs([t(4, 'Demo'), t(8, 'Demo'), t(2, 'Other')])
    expect(slugs).toEqual(['demo-4', 'demo-8', 'other'])
  })

  it('stays unique when ids repeat', () => {
    expect(new Set(journalSlugs([t(1, 'A'), t(1, 'A'), t(1, 'A 1')])).size).toBe(3)
  })

  it('falls back to a placeholder for a title with no usable characters', () => {
    expect(journalSlugs([t(1, '***')])).toEqual(['entry'])
  })

  it('keeps experience slugs identical to the shared helper on "company role"', () => {
    const jobs = [
      { id: 1, company: 'Acme, Inc.', role: 'Sr. Engineer / Lead' },
      { id: 7, company: 'Acme', role: 'Engineer' },
      { id: 9, company: 'Acme', role: 'Engineer' },
    ]
    expect(entrySlugs(jobs)).toEqual(journalSlugs(jobs.map((j) => t(j.id, `${j.company} ${j.role}`))))
    expect(entrySlugs(jobs)).toEqual(['acme-inc-sr-engineer-lead', 'acme-engineer-7', 'acme-engineer-9'])
  })
})

describe('resolveEntry', () => {
  it('is the same function experience exports', async () => {
    const exp = await import('@/lib/experience')
    expect(exp.resolveEntry).toBe(resolveEntry)
  })

  const slugs = ['alpha', 'beta', 'gamma']

  it('returns a known slug as is', () => {
    expect(resolveEntry(slugs, 'gamma')).toBe('gamma')
  })

  it('uses the first element of an array value, as a repeated ?entry= gives', () => {
    expect(resolveEntry(slugs, ['beta', 'gamma'])).toBe('beta')
    expect(resolveEntry(slugs, ['nope', 'gamma'])).toBe('alpha')
    expect(resolveEntry(slugs, [])).toBe('alpha')
  })

  it('falls back to the first slug for undefined, empty, unknown and prototype names', () => {
    expect(resolveEntry(slugs, undefined)).toBe('alpha')
    expect(resolveEntry(slugs, '')).toBe('alpha')
    expect(resolveEntry(slugs, 'unknown')).toBe('alpha')
    expect(resolveEntry(slugs, '__proto__')).toBe('alpha')
    expect(resolveEntry(slugs, 'constructor')).toBe('alpha')
  })

  it('is an empty string when there are no slugs', () => {
    expect(resolveEntry([], 'alpha')).toBe('')
  })
})
