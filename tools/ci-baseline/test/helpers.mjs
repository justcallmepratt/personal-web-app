import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after } from 'node:test'

const dirs = []
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

/** A temporary directory holding the given files ({ 'path/name': 'content' }). */
export function repo(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ci-baseline-'))
  dirs.push(root)
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  return root
}

/** A repository with nothing for any rule to complain about. */
export const CLEAN = {
  '.gitignore': 'node_modules/\n.env\n',
  'AGENTS.md': '# Agent instructions\n',
  '.gitattributes': '* text=auto eol=lf\n',
  '.github/workflows/ci.yml': 'name: CI\n',
  Makefile: 'verify:\n\tnpm test\n',
  'package.json': JSON.stringify({ dependencies: { pg: '8.0.0' } }),
  'package-lock.json': '{}',
  Dockerfile: 'FROM node:22.11-alpine\nUSER node\nCMD ["node", "server.js"]\n',
  'docker-compose.yml': 'services:\n  db:\n    environment:\n      POSTGRES_PASSWORD: ${DB_PASSWORD:?set DB_PASSWORD}\n',
  '.env.example': 'PORT=8080\nDB_PASSWORD=\n',
}
