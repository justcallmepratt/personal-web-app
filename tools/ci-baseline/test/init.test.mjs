import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { check } from '../src/check.mjs'
import { init, plan, VENDOR_DIR } from '../src/init.mjs'
import { repo } from './helpers.mjs'

test('init copies the templates and vendors the tool', () => {
  const target = repo()
  const result = init(target)
  assert.equal(result.created.length, plan().length)
  for (const file of ['.github/workflows/ci.yml', 'Makefile', '.githooks/commit-msg', 'docs/CI_CD.md',
    'AGENTS.md', 'CLAUDE.md', '.claude/settings.json', 'docs/AI_ENGINEERING.md',
    `${VENDOR_DIR}/bin/ci-baseline.mjs`, `${VENDOR_DIR}/src/check.mjs`]) {
    assert.ok(existsSync(join(target, file)), file)
  }
  assert.ok(statSync(join(target, '.githooks/commit-msg')).mode & 0o100, 'the hook is executable')
  const settings = JSON.parse(readFileSync(join(target, '.claude/settings.json'), 'utf8'))
  assert.ok(settings.permissions.deny.includes('Read(./.env)'), 'agents may not read .env')
})

test('init keeps existing files unless forced', () => {
  const target = repo({ Makefile: 'mine\n' })
  const kept = init(target)
  assert.ok(kept.skipped.includes('Makefile'))
  assert.equal(readFileSync(join(target, 'Makefile'), 'utf8'), 'mine\n')

  const forced = init(target, { force: true })
  assert.ok(forced.overwritten.includes('Makefile'))
  assert.notEqual(readFileSync(join(target, 'Makefile'), 'utf8'), 'mine\n')
})

test('a dry run writes nothing', () => {
  const target = repo()
  const result = init(target, { dryRun: true })
  assert.ok(result.created.length > 0)
  assert.equal(existsSync(join(target, 'Makefile')), false)
})

test('a freshly initialised repository passes its own baseline check', () => {
  const target = repo()
  init(target)
  // The baseline ships no Dockerfile or manifest; give it the smallest app that has both.
  writeFileSync(join(target, 'Dockerfile'), 'FROM node:22.11-alpine\nUSER node\nCMD ["node", "server.js"]\n')
  assert.deepEqual(check(target), [])
})

test('init refuses a missing directory', () => {
  assert.throws(() => init('/no/such/dir'), /not a directory/)
})
