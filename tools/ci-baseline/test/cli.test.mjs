import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { EXIT_FAILED, EXIT_OK, EXIT_USAGE, run } from '../src/cli.mjs'
import { CLEAN, repo } from './helpers.mjs'

const BIN = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'ci-baseline.mjs')

function io(stdin = '') {
  const out = []
  const err = []
  return { out: (s) => out.push(s), err: (s) => err.push(s), stdin: () => stdin, text: () => out.join(''), errors: () => err.join('') }
}

test('check: exit 0 on a clean repo, 1 with an error', async () => {
  const clean = io()
  assert.equal(await run(['check', repo(CLEAN)], clean), EXIT_OK)
  assert.match(clean.text(), /No findings/)

  const dirty = io()
  assert.equal(await run(['check', repo({ ...CLEAN, '.env.example': 'API_TOKEN=abc\n' })], dirty), EXIT_FAILED)
  assert.match(dirty.text(), /error {3}example-env-secret/)
})

test('check: warnings alone do not fail', async () => {
  const files = { ...CLEAN }
  delete files['.gitattributes']
  assert.equal(await run(['check', repo(files)], io()), EXIT_OK)
})

test('check --json prints the findings', async () => {
  const out = io()
  await run(['check', repo({ ...CLEAN, '.env.example': 'API_TOKEN=abc\n' }), '--json'], out)
  assert.equal(JSON.parse(out.text())[0].rule, 'example-env-secret')
})

test('lint-commit reads stdin or a file', async () => {
  assert.equal(await run(['lint-commit'], io('fix: close the pool\n')), EXIT_OK)
  const bad = io('Fixed stuff\n')
  assert.equal(await run(['lint-commit'], bad), EXIT_FAILED)
  assert.match(bad.errors(), /error: the subject must start with/)

  const dir = repo()
  const file = join(dir, 'COMMIT_EDITMSG')
  writeFileSync(file, 'docs: add the runbook\n\n# Please enter the commit message\n')
  assert.equal(await run(['lint-commit', file], io()), EXIT_OK)
})

test('usage errors exit 2', async () => {
  assert.equal(await run([], io()), EXIT_USAGE)
  assert.equal(await run(['deploy'], io()), EXIT_USAGE)
  assert.equal(await run(['init'], io()), EXIT_USAGE)
  assert.equal(await run(['check', '--fast'], io()), EXIT_USAGE)
  assert.equal(await run(['help'], io()), EXIT_OK)
})

test('the binary runs end to end: init, then the hook rejects a bad message', () => {
  const target = repo()
  const init = spawnSync(process.execPath, [BIN, 'init', target], { encoding: 'utf8' })
  assert.equal(init.status, 0, init.stderr)
  assert.match(init.stdout, /create {5}Makefile/)

  const hook = join(target, '.githooks', 'commit-msg')
  const msg = join(target, 'MSG')
  writeFileSync(msg, 'updated things\n')
  const rejected = spawnSync(hook, [msg], { cwd: target, encoding: 'utf8' })
  assert.equal(rejected.status, 1)
  writeFileSync(msg, 'chore: add the CI baseline\n')
  assert.equal(spawnSync(hook, [msg], { cwd: target, encoding: 'utf8' }).status, 0)
})
