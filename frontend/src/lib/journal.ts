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
 * One URL-safe slug per entry, in the same order as `items`, for a journal's
 * `?entry=` parameter. It is built from the entry's title, so a link says what
 * it opens and survives a reorder. Entries that share a title all take their id
 * as a suffix (`demo-3`) instead of an order-dependent counter. Whatever still
 * collides gets a counter, so the result is always unique.
 */
export function journalSlugs(items: { id: number; title: string }[]): string[] {
  const base = items.map((e) => slugify(e.title) || 'entry')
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

/** The id a journal panel's heading must have, so the panel can be labelled by it. */
export const journalHeadingId = (param: string, id: string) => `${param}-${id}-title`
