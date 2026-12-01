import assert from 'node:assert/strict'
import { test } from 'node:test'
import { check } from '../src/check.mjs'
import { CLEAN, repo } from './helpers.mjs'

const rules = (files) => check(repo(files)).map((f) => `${f.level}:${f.rule}`)
const withClean = (overrides) => {
  const files = { ...CLEAN, ...overrides }
  for (const [k, v] of Object.entries(overrides)) if (v === null) delete files[k]
  return rules(files)
}

test('a clean repository has no findings', () => {
  assert.deepEqual(rules(CLEAN), [])
})

test('compose: a secret with a built-in fallback is an error; a required one is fine', () => {
  const compose = (value) => ({ 'docker-compose.yml': `services:\n  db:\n    environment:\n      X: ${value}\n` })
  assert.deepEqual(withClean(compose('${DB_PASSWORD:-password}')), ['error:compose-secret-default'])
  assert.deepEqual(withClean(compose('${JWT_SECRET-changeme}')), ['error:compose-secret-default'])
  // An empty fallback invents nothing; a non-secret may have a default.
  assert.deepEqual(withClean(compose('${MAIL_PASS:-}')), [])
  assert.deepEqual(withClean(compose('${MAIL_HOST:-smtp.example.com}')), [])
  assert.deepEqual(withClean({ 'compose.yaml': 'x: ${API_TOKEN:-abc}\n' }), ['error:compose-secret-default'])
})

test('example env: a secret with a value is an error, wherever the file is', () => {
  assert.deepEqual(withClean({ '.env.example': 'DB_PASSWORD=your-password\n' }), ['error:example-env-secret'])
  assert.deepEqual(withClean({ 'api/.env.example': 'export API_KEY="abc"\n' }), ['error:example-env-secret'])
  assert.deepEqual(withClean({ '.env.example': 'DB_PASSWORD=""\nPORT=8080\n# SECRET=x\n' }), [])
})

test('a .env file must be gitignored', () => {
  assert.deepEqual(withClean({ '.env': 'X=1\n', '.gitignore': 'node_modules/\n' }), ['error:env-not-ignored'])
  assert.deepEqual(withClean({ '.env': 'X=1\n' }), [])
})

test('a manifest needs a lockfile beside it or above it', () => {
  assert.deepEqual(withClean({ 'package-lock.json': null }), ['error:no-lockfile'])
  assert.deepEqual(withClean({ 'packages/web/package.json': JSON.stringify({ dependencies: { a: '1' } }) }), [])
  assert.deepEqual(withClean({ 'svc/go.mod': 'module x\n' }), ['error:no-lockfile'])
  assert.deepEqual(withClean({ 'svc/go.mod': 'module x\n', 'svc/go.sum': '' }), [])
  // Nothing to lock.
  assert.deepEqual(withClean({ 'tool/package.json': JSON.stringify({ name: 'tool' }) }), [])
})

test('Dockerfile: shell-form entrypoint is an error; root and unpinned bases are warnings', () => {
  assert.deepEqual(withClean({ Dockerfile: 'FROM node:22\nUSER node\nCMD node server.js\n' }), ['error:docker-shell-form'])
  assert.deepEqual(withClean({ Dockerfile: 'FROM node:22\nCMD ["node", "s.js"]\n' }), ['warning:docker-root'])
  assert.deepEqual(withClean({ Dockerfile: 'FROM node:22\nUSER root\nCMD ["node", "s.js"]\n' }), ['warning:docker-root'])
  assert.deepEqual(withClean({ Dockerfile: 'FROM node\nUSER node\nCMD ["node", "s.js"]\n' }), ['warning:docker-unpinned-base'])
  assert.deepEqual(withClean({ Dockerfile: 'FROM node:latest\nUSER node\nCMD ["node", "s.js"]\n' }), ['warning:docker-unpinned-base'])
})

test('Dockerfile: only the final stage counts, and stage names are not images', () => {
  const multi = [
    'FROM maven:3.9-eclipse-temurin-21 AS build',
    'RUN mvn package',
    'FROM build AS test',
    'FROM eclipse-temurin:21-jre',
    'USER app',
    'ENTRYPOINT ["java", \\',
    '  "-jar", "app.jar"]',
  ].join('\n')
  assert.deepEqual(withClean({ Dockerfile: multi }), [])
})

test('CI, a verify target and .gitattributes are expected', () => {
  assert.deepEqual(withClean({ '.github/workflows/ci.yml': null }), ['error:no-ci'])
  assert.deepEqual(withClean({ '.github/workflows/ci.yml': null, '.gitlab-ci.yml': 'x' }), [])
  assert.deepEqual(withClean({ Makefile: null }), ['warning:no-makefile'])
  assert.deepEqual(withClean({ Makefile: 'build:\n\ttrue\n' }), ['warning:no-verify-target'])
  assert.deepEqual(withClean({ '.gitattributes': null }), ['warning:no-gitattributes'])
})

test('dependency and build directories are not scanned', () => {
  assert.deepEqual(withClean({ 'node_modules/x/.env.example': 'API_KEY=abc\n', 'target/Dockerfile': 'FROM x\nCMD run\n' }), [])
})

test('findings name the file and line', () => {
  const [f] = check(repo({ ...CLEAN, '.env.example': 'PORT=1\nDB_PASSWORD=x\n' }))
  assert.equal(f.file, '.env.example:2')
  assert.equal(f.practice, '12F III config')
})

test('a missing directory is an error', () => {
  assert.throws(() => check('/no/such/dir'), /not a directory/)
})
