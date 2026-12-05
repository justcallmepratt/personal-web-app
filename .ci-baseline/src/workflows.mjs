// A small reader for GitHub Actions workflow files, and the security rules that use it.
//
// It is line- and indentation-aware, not a YAML parser: it finds the top-level `on`,
// `permissions` and `jobs` keys, each job's own keys, `uses:` lines, and `run:` scripts
// (single line, plain multi-line, or a `|` / `>` block). That is enough for the four rules
// below, and it keeps the CLI free of dependencies. A workflow written in an unusual style
// (anchors, flow-style jobs) may be missed; it is never reported wrongly for that reason.

// Values an attacker controls: a PR or issue title, a branch name, a comment. Expanded
// into a shell script by `${{ }}` they become code, so they belong in `env:` instead.
const UNTRUSTED = [
  'github\\.event\\.pull_request\\.(?:title|body|head\\.ref|head\\.label)',
  'github\\.event\\.issue\\.(?:title|body)',
  'github\\.event\\.comment\\.body',
  'github\\.event\\.review\\.body',
  'github\\.event\\.head_commit\\.message',
  'github\\.head_ref',
].join('|')
const INJECTION = new RegExp(`\\$\\{\\{(?:(?!\\}\\}).)*?\\b(${UNTRUSTED})\\b`)
const PINNED = /^[0-9a-f]{40}$/i
const TRUSTED_OWNERS = new Set(['actions', 'github'])

/** Removes a trailing `# comment`, leaving `#` inside quotes alone. */
function stripComment(line) {
  let quote = ''
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quote) {
      if (c === quote) quote = ''
    } else if (c === '"' || c === "'") {
      quote = c
    } else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i).trimEnd()
    }
  }
  return line.trimEnd()
}

/** Splits text into { n, raw, indent, text, blank, inBlock } lines. `text` has no comment. */
function readLines(source) {
  const lines = source.split('\n').map((raw, i) => {
    raw = raw.replace(/\r$/, '')
    return { n: i + 1, raw, indent: raw.length - raw.trimStart().length, text: '', blank: raw.trim() === '', inBlock: false }
  })
  let blockCol = -1
  for (const line of lines) {
    if (blockCol >= 0 && (line.blank || line.indent > blockCol)) {
      line.inBlock = true
      continue
    }
    blockCol = -1
    line.text = stripComment(line.raw).trim()
    if (line.text === '') line.blank = true
    // `key: |` or `key: >-`: the lines indented deeper than the key are text, not YAML.
    if (/:\s*[|>][+-]?\d*[+-]?$/.test(line.text)) blockCol = /^\s*(?:-\s+)*/.exec(line.raw)[0].length
  }
  return lines
}

const keyOf = (text) => /^(?:-\s+)*(['"]?)([A-Za-z0-9_.-]+)\1\s*:(?:\s+(.*))?$/.exec(text)

/** The lines under the top-level key `name`, up to the next top-level key. */
function topLevel(lines, name) {
  const start = lines.findIndex((l) => !l.inBlock && l.indent === 0 && keyOf(l.text)?.[2] === name)
  if (start === -1) return null
  const body = []
  for (const l of lines.slice(start + 1)) {
    if (!l.blank && l.indent === 0) break
    body.push(l)
  }
  return { line: lines[start], value: keyOf(lines[start].text)[3] ?? '', body: body.filter((l) => !l.blank && !l.inBlock) }
}

/** Is the workflow triggered by pull_request_target, in any of the `on:` forms? */
function pullRequestTarget(lines) {
  const on = topLevel(lines, 'on')
  if (!on) return null
  // `on: pull_request_target`, `on: [push, pull_request_target]`, `on: { pull_request_target: ... }`
  if (on.value) return /(^|[\s[{,'"])pull_request_target(?=[\s\]},'":]|$)/.test(on.value) ? on.line : null
  if (on.body.length === 0) return null
  // Block forms: the events are the shallowest lines, `- name` or `name:`.
  const indent = Math.min(...on.body.map((l) => l.indent))
  return on.body.find((l) => l.indent === indent && /^(?:-\s+)?(['"]?)pull_request_target\1\s*(:|$)/.test(l.text)) ?? null
}

/** Jobs of the workflow: [{ id, line, own }] where `own` says the job has its own permissions. */
function jobs(lines) {
  const section = topLevel(lines, 'jobs')
  if (!section || section.body.length === 0) return { line: null, jobs: [] }
  const jobIndent = Math.min(...section.body.map((l) => l.indent))
  const list = []
  for (const l of section.body) {
    if (l.indent === jobIndent) {
      const key = keyOf(l.text)
      if (key) list.push({ id: key[2], line: l, own: false, lines: [] })
    } else if (list.length) {
      list.at(-1).lines.push(l)
    }
  }
  for (const job of list) {
    const keyIndent = job.lines.length ? Math.min(...job.lines.map((l) => l.indent)) : 0
    job.own = job.lines.some((l) => l.indent === keyIndent && keyOf(l.text)?.[2] === 'permissions')
  }
  return { line: section.line, jobs: list }
}

/** Analyses one workflow. Returns [{ rule, line, message }]. */
export function analyzeWorkflow(source) {
  const lines = readLines(source)
  const hits = []
  const hit = (rule, line, message) => hits.push({ rule, line: line.n, message })

  // workflow-unpinned-action
  for (const l of lines) {
    if (l.inBlock) continue
    const m = /^(?:-\s+)?uses:\s*(['"]?)([^'"\s]+)\1$/.exec(l.text)
    if (!m) continue
    const use = m[2]
    if (use.startsWith('./') || use.startsWith('docker://')) continue
    const at = use.lastIndexOf('@')
    if (at === -1 || !use.includes('/')) continue
    const owner = use.slice(0, use.indexOf('/')).toLowerCase()
    const ref = use.slice(at + 1)
    if (TRUSTED_OWNERS.has(owner) || PINNED.test(ref)) continue
    hit('workflow-unpinned-action', l, `${use.slice(0, at)} is pinned to "${ref}", which its owner can move; pin it to a full commit SHA`)
  }

  // workflow-no-permissions
  const { line: jobsLine, jobs: jobList } = jobs(lines)
  if (!topLevel(lines, 'permissions')) {
    const bare = jobList.filter((j) => !j.own)
    if (bare.length) {
      hit('workflow-no-permissions', jobsLine,
        `no top-level permissions: and no permissions: on job ${bare.map((j) => j.id).join(', ')}; the token gets the repository default, often write access`)
    }
  }

  // workflow-pull-request-target
  const prt = pullRequestTarget(lines)
  if (prt) {
    hit('workflow-pull-request-target', prt,
      'pull_request_target runs with secrets and a write token on code from forks; use pull_request, or never check out or run the PR\'s code')
  }

  // workflow-script-injection: untrusted values inside a run: script (not env: or with:)
  lines.forEach((l, i) => {
    if (l.inBlock) return
    const m = /^((?:-\s+)*)run:(?:\s+(.*))?$/.exec(l.text)
    if (!m) return
    const keyCol = /^\s*(?:-\s+)*/.exec(l.raw)[0].length
    const script = [{ n: l.n, text: m[2] ?? '' }]
    for (const next of lines.slice(i + 1)) {
      if (!next.blank && next.indent <= keyCol) break
      script.push({ n: next.n, text: next.raw })
    }
    for (const s of script) {
      const found = INJECTION.exec(s.text)
      if (found) {
        hits.push({ rule: 'workflow-script-injection', line: s.n,
          message: `\${{ ${found[1]} }} is expanded into a shell script, so its value runs as code; pass it through env: and read "$VAR"` })
      }
    }
  })
  return hits.sort((a, b) => a.line - b.line)
}
