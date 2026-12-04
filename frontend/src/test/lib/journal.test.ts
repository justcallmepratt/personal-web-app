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
})
