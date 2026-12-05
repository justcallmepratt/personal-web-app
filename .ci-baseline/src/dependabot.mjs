// Reads .github/dependabot.yml just far enough to answer "is this ecosystem and directory
// covered?". Line- and indentation-aware, not a YAML parser: it understands
// `package-ecosystem`, `directory` and `directories` (block or flow list) on each
// entry of `updates:`, with or without quotes and comments.

const unquote = (s) => s.replace(/\s+#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2')

/** Returns [{ ecosystem, directories: ['/', '/backend', ...] }], one per `updates:` entry. */
export function parseDependabot(text) {
  const lines = text.split('\n').map((raw) => raw.replace(/\r$/, ''))
    .map((raw) => ({ raw, indent: raw.length - raw.trimStart().length, text: raw.replace(/(^|\s)#.*$/, '').trim() }))
    .filter((l) => l.text !== '')
  const start = lines.findIndex((l) => l.indent === 0 && /^updates\s*:/.test(l.text))
  if (start === -1) return []
  const body = []
  for (const l of lines.slice(start + 1)) {
    if (l.indent === 0 && !l.text.startsWith('-')) break
    body.push(l)
  }
  const itemIndent = Math.min(...body.filter((l) => l.text.startsWith('- ')).map((l) => l.indent))
  const entries = []
  for (const l of body) {
    if (l.indent === itemIndent && l.text.startsWith('- ')) entries.push([l])
    else if (entries.length) entries.at(-1).push(l)
  }
  return entries.map((entry) => {
    // Each line of an entry, with the leading "- " of the first one removed, and its column.
    const rows = entry.map((l, i) => {
      const dash = i === 0 ? /^-\s+/.exec(l.text)[0].length : 0
      return { indent: l.indent + dash, text: l.text.slice(dash) }
    })
    const keyIndent = rows[0].indent
    const field = (name) => rows.findIndex((r) => r.indent === keyIndent && new RegExp(`^['"]?${name}['"]?\\s*:`).test(r.text))
    const valueAt = (i) => rows[i].text.replace(/^[^:]*:/, '').trim()
    const ecoAt = field('package-ecosystem')
    const directories = []
    const dirAt = field('directory')
    if (dirAt !== -1) directories.push(unquote(valueAt(dirAt)))
    const dirsAt = field('directories')
    if (dirsAt !== -1) {
      const inline = valueAt(dirsAt)
      if (inline.startsWith('[')) {
        directories.push(...inline.replace(/^\[|\]$/g, '').split(',').map(unquote).filter(Boolean))
      } else {
        for (const r of rows.slice(dirsAt + 1)) {
          if (r.indent <= keyIndent && !r.text.startsWith('-')) break
          if (r.text.startsWith('- ')) directories.push(unquote(r.text.slice(2)))
        }
      }
    }
    return { ecosystem: ecoAt === -1 ? '' : unquote(valueAt(ecoAt)), directories }
  })
}

const normalise = (dir) => `/${dir.replace(/^\/+|\/+$/g, '')}`

/** Does a dependabot directory (which may hold * and **) cover this directory? '/' is the root only. */
export function coversDirectory(pattern, dir) {
  const re = normalise(pattern).split('**').map((part) => part.split('*').map((p) => p.replace(/[.+^${}()|[\]\\?]/g, '\\$&')).join('[^/]*')).join('.*')
  return new RegExp(`^${re}$`).test(normalise(dir))
}
