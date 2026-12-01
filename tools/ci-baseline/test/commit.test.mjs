import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clean, lintMessage, SUBJECT_MAX } from '../src/commit.mjs'

const ok = (message, opts) => assert.deepEqual(lintMessage(message, opts).errors, [], message)
const fails = (message, pattern, opts) => {
  const { errors } = lintMessage(message, opts)
  assert.ok(errors.some((e) => pattern.test(e)), `${JSON.stringify(message)} → ${JSON.stringify(errors)}`)
}

test('accepts conventional, imperative subjects', () => {
  ok('fix: close the pool on shutdown')
  ok('feat(api): add an idempotency key to POST /orders')
  ok('refactor(db)!: drop the legacy users view')
  ok('docs: explain the expand/contract rule\n\nMigrations run before the new code starts.\n')
})

test('ignores the PR number GitHub appends to a squash commit', () => {
  const subject = `fix: ${'x'.repeat(SUBJECT_MAX - 5)}`
  assert.equal(subject.length, SUBJECT_MAX)
  ok(`${subject} (#131)`)
})

test('rejects a subject over the limit', () => {
  fails(`fix: ${'x'.repeat(SUBJECT_MAX)}`, /characters; keep it to 72/)
})

test('rejects a missing or unknown type', () => {
  fails('Close the pool on shutdown', /must start with "type: "/)
  fails('bugfix: close the pool', /"bugfix" is not a known type/)
  fails('Fix: close the pool', /must start with/)
})

test('rejects a subject written as a report instead of a command', () => {
  fails('fix: fixed the pool on shutdown', /as a command/)
  fails('feat(api): adds idempotency keys', /as a command/)
})

test('rejects a trailing full stop and stray spaces', () => {
  fails('fix: close the pool.', /full stop/)
  fails('fix: close the pool ', /spaces/)
})

test('rejects an empty message, and fixup commits', () => {
  fails('', /empty/)
  fails('# only a comment\n', /empty/)
  fails('fixup! fix: close the pool', /squashed/)
})

test('lets through messages git writes itself', () => {
  ok("Merge branch 'main' into feature")
  ok('Revert "fix: close the pool on shutdown"\n\nThis reverts commit abc123.')
})

test('requires a blank line after the subject', () => {
  fails('fix: close the pool\nbecause it leaked', /blank line/)
})

test('warns, without failing, on long body lines; URLs and trailers are exempt', () => {
  const long = 'word '.repeat(20).trim()
  const message = `fix: close the pool\n\n${long}\nSee https://example.com/${'a'.repeat(80)}\nCo-Authored-By: ${'A'.repeat(80)}\n`
  const { errors, warnings } = lintMessage(message)
  assert.deepEqual(errors, [])
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /body line 3/)
})

test('a PR title is checked as a subject only', () => {
  ok('fix: close the pool', { titleOnly: true })
  fails('Close the pool', /must start with/, { titleOnly: true })
})

test('clean drops git comments, CRLF and trailing blank lines', () => {
  assert.deepEqual(clean('fix: a\r\n\r\nbody\r\n# comment\r\n\r\n'), ['fix: a', '', 'body'])
})
