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

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')

/**
 * One URL-safe slug per entry, in the same order as `items`, for `?entry=`.
 * It reads "company-role", so a link says what it opens and survives a reorder.
 * Entries that share that text all take their id as a suffix (`acme-engineer-3`)
 * instead of an order-dependent counter. Whatever still collides gets a counter,
 * so the result is always unique.
 */
export function entrySlugs(items: Pick<Experience, 'id' | 'company' | 'role'>[]): string[] {
  const base = items.map((e) => slugify(`${e.company} ${e.role}`) || 'entry')
  const counts = new Map<string, number>()
  for (const b of base) counts.set(b, (counts.get(b) ?? 0) + 1)
  const used = new Set<string>()
  return items.map((e, i) => {
    let slug = (counts.get(base[i]) ?? 0) > 1 ? `${base[i]}-${e.id}` : base[i]
    for (let n = 2; used.has(slug); n++) slug = `${base[i]}-${e.id}-${n}`
    used.add(slug)
    return slug
  })
}

/** The slug that `?entry=` names, or the first one when it is missing or unknown. */
export function resolveEntry(slugs: string[], param: string | string[] | undefined): string {
  const wanted = Array.isArray(param) ? param[0] : param
  return wanted !== undefined && slugs.includes(wanted) ? wanted : (slugs[0] ?? '')
}
