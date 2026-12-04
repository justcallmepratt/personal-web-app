import { journalSlugs } from './journal'
import type { Experience } from './types'

/** "Mar 2022 — PRESENT", or the start alone for a past role with no known end. */
export function fmtRange(start: string, end: string | null, current: boolean) {
  const fmt = (iso: string) => {
    const d = new Date(iso)
    // Dates are date-only ISO strings, which parse as UTC; format in UTC too so
    // the month doesn't shift for viewers west of Greenwich.
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
  }
  if (current) return `${fmt(start)} — PRESENT`
  // A past role whose end date is unknown shows its start only, never "PRESENT".
  return end ? `${fmt(start)} — ${fmt(end)}` : fmt(start)
}

export { resolveEntry } from './journal'

/** One slug per role, "company-role", for `?entry=` (see `journalSlugs`). */
export function entrySlugs(items: Pick<Experience, 'id' | 'company' | 'role'>[]): string[] {
  return journalSlugs(items.map((e) => ({ id: e.id, title: `${e.company} ${e.role}` })))
}
