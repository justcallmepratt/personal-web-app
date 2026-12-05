// A small .gitignore matcher: enough of gitignore(5) to answer "does git ignore this
// path?" for a root .gitignore. It covers exact paths, directories (`dir/`), `*`, `?`,
// `[...]`, `**`, root anchoring (`/x`, `a/b`) and `!` negation, where the last matching
// line wins. Like git, it never re-includes a file whose parent directory is ignored.
// Not covered: nested .gitignore files, .git/info/exclude and global ignore files.

const escapeRegex = (c) => c.replace(/[.+^${}()|[\]\\*?]/g, '\\$&')

/** Translates one glob (slash-separated, no leading `/`) into a regular expression source. */
function globToRegex(glob) {
  let out = ''
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === '*' && glob[i + 1] === '*') {
      const atStart = i === 0 || glob[i - 1] === '/'
      if (atStart && glob[i + 2] === '/') {
        out += '(?:.*/)?' // `**/`: zero or more directories
        i += 2
      } else if (atStart && i + 2 === glob.length) {
        out += '.*' // trailing `/**` (or a lone `**`): everything inside
        i += 1
      } else {
        out += '[^/]*' // `a**b` is the same as `a*b`
        i += 1
      }
    } else if (c === '*') {
      out += '[^/]*'
    } else if (c === '?') {
      out += '[^/]'
    } else if (c === '[') {
      const end = glob.indexOf(']', i + 2)
      if (end === -1) {
        out += '\\['
      } else {
        let body = glob.slice(i + 1, end)
        if (body[0] === '!') body = `^${body.slice(1)}`
        out += `[${body.replace(/\\/g, '\\\\')}]`
        i = end
      }
    } else if (c === '\\' && i + 1 < glob.length) {
      out += escapeRegex(glob[++i])
    } else {
      out += escapeRegex(c)
    }
  }
  return out
}

/** Parses .gitignore text into rules, in order. */
export function parseIgnore(text) {
  const rules = []
  for (const raw of text.split('\n')) {
    let line = raw.replace(/\r$/, '')
    if (line.startsWith('#')) continue
    line = line.replace(/(?<!\\)\s+$/, '')
    if (line === '') continue
    const negate = line.startsWith('!')
    if (negate) line = line.slice(1)
    const dirOnly = line.endsWith('/')
    if (dirOnly) line = line.slice(0, -1)
    // A slash at the start or in the middle ties the pattern to the .gitignore's directory.
    const anchored = line.includes('/')
    if (line.startsWith('/')) line = line.slice(1)
    if (line === '') continue
    rules.push({ negate, dirOnly, anchored, regex: new RegExp(`^${globToRegex(line)}$`) })
  }
  return rules
}

/** Returns a function that says whether git ignores a file, given its path relative to the root. */
export function ignoreMatcher(text) {
  const rules = parseIgnore(text)
  // The state of one path (file or directory) after all rules: the last match wins.
  const ignoredOwn = (path, name, isDir) => {
    let ignored = false
    for (const rule of rules) {
      if (rule.dirOnly && !isDir) continue
      if (rule.regex.test(rule.anchored ? path : name)) ignored = !rule.negate
    }
    return ignored
  }
  return (file) => {
    const parts = file.split('/')
    // An ignored directory hides everything under it, whatever a later `!` says.
    return parts.some((name, i) => ignoredOwn(parts.slice(0, i + 1).join('/'), name, i < parts.length - 1))
  }
}
