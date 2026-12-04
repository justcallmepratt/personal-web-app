import { describe, it, expect } from 'vitest'
import { entrySlugs, resolveEntry } from '@/lib/experience'

const e = (id: number, company: string, role: string) => ({ id, company, role })

describe('entrySlugs', () => {
  it('derives a readable URL-safe slug from company and role', () => {
    expect(entrySlugs([e(1, 'Acme, Inc.', 'Sr. Engineer / Lead')])).toEqual(['acme-inc-sr-engineer-lead'])
  })

  it('does not depend on order or on the other entries when titles differ', () => {
    const a = e(1, 'Acme', 'Engineer')
    const b = e(2, 'Globex', 'Engineer')
    expect(entrySlugs([a, b])[0]).toBe(entrySlugs([b, a])[1])
  })

  it('gives entries with identical titles distinct, id-based slugs', () => {
    const slugs = entrySlugs([e(7, 'Acme', 'Engineer'), e(9, 'Acme', 'Engineer'), e(3, 'Globex', 'Engineer')])
    expect(slugs).toEqual(['acme-engineer-7', 'acme-engineer-9', 'globex-engineer'])
    expect(new Set(slugs).size).toBe(3)
  })

  it('stays unique even when ids repeat or a plain slug equals a suffixed one', () => {
    const slugs = entrySlugs([e(1, 'A', 'B'), e(1, 'A', 'B'), e(1, 'A', 'B 1')])
    expect(new Set(slugs).size).toBe(3)
  })

  it('falls back to a placeholder for titles with no usable characters', () => {
    const slugs = entrySlugs([e(1, '***', '???'), e(2, '', '')])
    expect(slugs.every((s) => /^[a-z0-9-]+$/.test(s))).toBe(true)
    expect(new Set(slugs).size).toBe(2)
  })

  it('caps a very long title', () => {
    expect(entrySlugs([e(1, 'x'.repeat(200), 'y')])[0].length).toBeLessThanOrEqual(60)
  })
})

describe('resolveEntry', () => {
  const slugs = ['one', 'two', 'three']
  it('returns a known slug', () => expect(resolveEntry(slugs, 'two')).toBe('two'))
  it('falls back to the first for missing, unknown or empty values', () => {
    expect(resolveEntry(slugs, undefined)).toBe('one')
    expect(resolveEntry(slugs, 'nope')).toBe('one')
    expect(resolveEntry(slugs, '')).toBe('one')
  })
  it('uses the first value when the param is repeated', () => {
    expect(resolveEntry(slugs, ['three', 'two'])).toBe('three')
  })
  it('is empty when there are no entries', () => expect(resolveEntry([], 'x')).toBe(''))
})
