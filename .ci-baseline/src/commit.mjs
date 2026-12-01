// Commit message (and PR title) rules.
//
// Sources: the Linux kernel's "Submitting patches" (one logical change, imperative mood,
// explain why), git's own convention of a short subject, a blank line and a wrapped body,
// and Conventional Commits for the type prefix, which tooling can read.
//
// The rules see the message as text only. They never read the repository, so the same
// check runs in a commit-msg hook, on a PR title in CI, and in tests.

export const SUBJECT_MAX = 72
export const BODY_LINE_MAX = 72

export const TYPES = Object.freeze([
  'build', 'chore', 'ci', 'content', 'docs', 'feat', 'fix', 'perf', 'refactor', 'revert', 'style', 'test',
])

// Words that give the subject away as a report ("Fixed the bug") instead of a command
// ("fix the bug"). A short list catches the common slips without guessing at grammar.
const NOT_IMPERATIVE = new Set([
  'added', 'adds', 'adding', 'changed', 'changes', 'changing', 'fixed', 'fixes', 'fixing',
  'removed', 'removes', 'removing', 'updated', 'updates', 'updating', 'moved', 'moves',
  'renamed', 'renames', 'refactored', 'refactors', 'improved', 'improves', 'made', 'makes',
])

const PREFIX = /^([a-z]+)(\([a-z0-9._/-]+\))?(!)?: (.+)$/
// GitHub appends " (#123)" to a squash commit. It is not part of what the author wrote.
const PR_SUFFIX = / \(#\d+\)$/
// Lines a length limit must not break: trailers, URLs and indented code or quotes.
const UNWRAPPABLE = /^([A-Za-z-]+: |\s{2,}|\t|>|\[\d+\] )|https?:\/\//

/** Strips the comment lines git puts in the editor, and trailing blank lines. */
export function clean(message) {
  const lines = message.replace(/\r\n/g, '\n').split('\n').filter((line) => !line.startsWith('#'))
  while (lines.length && lines.at(-1).trim() === '') lines.pop()
  return lines
}

/**
 * Checks one commit message. Returns { errors, warnings }, each a list of strings.
 * An error fails the check; a warning is printed and does not.
 */
export function lintMessage(message, { titleOnly = false } = {}) {
  const errors = []
  const warnings = []
  const lines = clean(message)
  const subject = (lines[0] ?? '').replace(PR_SUFFIX, '')

  if (subject.trim() === '') return { errors: ['the subject is empty'], warnings }

  // Git writes these itself; they follow no author's style.
  if (/^(Merge |Revert ")/.test(subject)) return { errors, warnings }

  if (/^(fixup|squash|amend)! /.test(subject)) {
    errors.push('a fixup!/squash! commit must be squashed before it is merged')
    return { errors, warnings }
  }

  if (subject.length > SUBJECT_MAX) {
    errors.push(`the subject is ${subject.length} characters; keep it to ${SUBJECT_MAX}`)
  }
  if (subject !== subject.trim()) errors.push('the subject has leading or trailing spaces')
  if (/[.]$/.test(subject)) errors.push('the subject ends with a full stop')

  const match = PREFIX.exec(subject)
  if (!match) {
    errors.push(`the subject must start with "type: " or "type(scope): ", where type is one of: ${TYPES.join(', ')}`)
  } else {
    const [, type, , , summary] = match
    if (!TYPES.includes(type)) errors.push(`"${type}" is not a known type; use one of: ${TYPES.join(', ')}`)
    const first = summary.split(/\s+/)[0].toLowerCase()
    if (NOT_IMPERATIVE.has(first)) {
      errors.push(`write the subject as a command ("fix …", not "${first} …")`)
    }
  }

  if (titleOnly) return { errors, warnings }

  if (lines.length > 1 && lines[1].trim() !== '') {
    errors.push('leave a blank line between the subject and the body')
  }
  lines.slice(2).forEach((line, index) => {
    if (line.length > BODY_LINE_MAX && !UNWRAPPABLE.test(line)) {
      warnings.push(`body line ${index + 3} is ${line.length} characters; wrap at ${BODY_LINE_MAX}`)
    }
  })
  return { errors, warnings }
}
