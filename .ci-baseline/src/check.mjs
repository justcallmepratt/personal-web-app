// Static checks for a repository against the baseline.
//
// Each rule reads files only, never runs the project, and reports findings as
// { rule, level, file, message, practice }. "error" fails `ci-baseline check`; "warning"
// does not. A rule that has nothing to look at (no Dockerfile, say) reports nothing.
//
// The rules are deliberately few. Each one stands for a mistake that was actually made
// in `personal-web-app` and would have been caught before review.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, relative } from 'node:path'

const SKIP_DIRS = new Set([
  '.git', 'node_modules', '.next', 'dist', 'build', 'out', 'target', 'coverage', 'vendor', '.venv', '.ci-baseline',
])
// The last word of a variable name that says it holds a secret.
const SECRET_NAME = /(PASSWORD|PASS|SECRET|TOKEN|API_KEY|APIKEY|PRIVATE_KEY|ACCESS_KEY|CREDENTIALS?)$/

/** Every file under root, relative to it, skipping dependency and build directories. */
export function listFiles(root) {
  const files = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name))
      } else if (entry.isFile()) {
        files.push(relative(root, join(dir, entry.name)))
      }
    }
  }
  walk(root)
  return files.sort()
}

const finding = (rule, level, file, message, practice) => ({ rule, level, file, message, practice })

// ── Factor III: config ──────────────────────────────────────────────────────────────

/** A compose file must not invent a secret when the variable is unset: ${DB_PASSWORD:-password}. */
export function composeSecretDefaults(root, files) {
  const out = []
  for (const file of files.filter((f) => /(^|\/)(docker-)?compose[^/]*\.ya?ml$/.test(f))) {
    const lines = readFileSync(join(root, file), 'utf8').split('\n')
    lines.forEach((line, i) => {
      for (const [, name, op, value] of line.matchAll(/\$\{([A-Z0-9_]+)(:?-)([^}]*)\}/g)) {
        if (SECRET_NAME.test(name) && value !== '') {
          out.push(finding('compose-secret-default', 'error', `${file}:${i + 1}`,
            `\${${name}${op}…} falls back to a built-in secret; use \${${name}:?message} so it must be set`,
            '12F III config'))
        }
      }
    })
  }
  return out
}

/** An example env file documents names. A value for a secret there gets copied and used. */
export function exampleEnvSecrets(root, files) {
  const out = []
  for (const file of files.filter((f) => /(^|\/)\.env\.(example|sample|template)$/.test(f))) {
    const lines = readFileSync(join(root, file), 'utf8').split('\n')
    lines.forEach((line, i) => {
      const match = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line)
      if (match && SECRET_NAME.test(match[1]) && match[2].replace(/^["']|["']$/g, '').trim() !== '') {
        out.push(finding('example-env-secret', 'error', `${file}:${i + 1}`,
          `${match[1]} has a value; leave secrets blank in an example file`, '12F III config'))
      }
    })
  }
  return out
}

/** A real .env must be ignored by git, wherever it sits. */
export function envFileIgnored(root, files) {
  const envFiles = files.filter((f) => basename(f) === '.env')
  if (envFiles.length === 0) return []
  const ignore = existsSync(join(root, '.gitignore')) ? readFileSync(join(root, '.gitignore'), 'utf8') : ''
  const ignored = ignore.split('\n').map((l) => l.trim()).some((l) => l === '.env' || l === '**/.env' || l === '.env*')
  return ignored ? [] : envFiles.map((f) =>
    finding('env-not-ignored', 'error', f, '.env is not listed in .gitignore; it would be committed', '12F III config'))
}

// ── Factor II: dependencies ─────────────────────────────────────────────────────────

const LOCKFILES = {
  'package.json': ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb', 'npm-shrinkwrap.json'],
  'go.mod': ['go.sum'],
  'Cargo.toml': ['Cargo.lock'],
  'pyproject.toml': ['poetry.lock', 'uv.lock', 'pdm.lock', 'requirements.txt'],
  Gemfile: ['Gemfile.lock'],
}

/** A manifest without a lockfile builds differently on every machine. */
export function lockfiles(root, files) {
  const out = []
  for (const file of files) {
    const wanted = LOCKFILES[basename(file)]
    if (!wanted) continue
    const dir = file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : ''
    // A package.json with no dependencies has nothing to lock.
    if (basename(file) === 'package.json') {
      const pkg = JSON.parse(readFileSync(join(root, file), 'utf8'))
      if (!pkg.dependencies && !pkg.devDependencies && !pkg.optionalDependencies) continue
    }
    // In a workspace the lockfile sits higher up; the manifest's directory or any
    // ancestor up to the root counts.
    const parts = dir ? dir.split('/') : []
    const dirs = ['', ...parts.map((_, n) => parts.slice(0, n + 1).join('/'))]
    if (!dirs.some((d) => wanted.some((lock) => existsSync(join(root, d, lock))))) {
      out.push(finding('no-lockfile', 'error', file, `no lockfile (${wanted.join(', ')}) next to it or above it`,
        '12F II dependencies'))
    }
  }
  return out
}

// ── Factor IX: disposability, and container hygiene ─────────────────────────────────

/** Dockerfile rules: exec-form entrypoint (signals reach the app), non-root user, pinned base. */
export function dockerfiles(root, files) {
  const out = []
  for (const file of files.filter((f) => /(^|\/)Dockerfile[^/]*$/.test(f))) {
    // Join continuation lines so an instruction reads as one line.
    const text = readFileSync(join(root, file), 'utf8').replace(/\\\r?\n/g, ' ')
    const lines = text.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    const stages = lines.filter((l) => /^FROM\s/i.test(l))
    // Only the final stage runs in production.
    const lastFrom = lines.findLastIndex((l) => /^FROM\s/i.test(l))
    const runtime = lines.slice(lastFrom)

    for (const from of stages) {
      const image = from.split(/\s+/)[1] ?? ''
      if (image === 'scratch' || /^\$/.test(image) || stages.some((s) => new RegExp(`\\sAS\\s+${image}$`, 'i').test(s))) continue
      if ((!image.includes(':') && !image.includes('@')) || /:latest$/.test(image)) {
        out.push(finding('docker-unpinned-base', 'warning', file, `${image} is not pinned to a version`, '12F X parity'))
      }
    }
    for (const line of runtime.filter((l) => /^(ENTRYPOINT|CMD)\s/i.test(l))) {
      if (!/^(ENTRYPOINT|CMD)\s+\[/i.test(line)) {
        out.push(finding('docker-shell-form', 'error', file,
          `${line.split(/\s/)[0]} uses shell form; a shell becomes PID 1 and SIGTERM never reaches the app. Use the JSON form`,
          '12F IX disposability'))
      }
    }
    const user = runtime.filter((l) => /^USER\s/i.test(l)).at(-1)
    if (!user || /^USER\s+(root|0)(:|\s|$)/i.test(user)) {
      out.push(finding('docker-root', 'warning', file, 'the final stage runs as root; add a USER', 'least privilege'))
    }
  }
  return out
}

// ── Fowler: continuous integration ──────────────────────────────────────────────────

/** Every push must build and test somewhere other than a laptop. */
export function ciPresent(root, files) {
  const hasCi = files.some((f) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(f))
    || ['.gitlab-ci.yml', '.circleci/config.yml', 'Jenkinsfile', 'azure-pipelines.yml'].some((f) => files.includes(f))
  return hasCi ? [] : [finding('no-ci', 'error', '.', 'no CI configuration found', 'Fowler: self-testing build')]
}

/** One command builds and tests: `make verify` is the contract the pipeline calls. */
export function oneCommandBuild(root, files) {
  if (!files.includes('Makefile')) {
    return [finding('no-makefile', 'warning', '.', 'no Makefile with a verify target; CI and people should run the same command', 'Fowler: automate the build')]
  }
  const text = readFileSync(join(root, 'Makefile'), 'utf8')
  return /^verify\s*:/m.test(text) ? []
    : [finding('no-verify-target', 'warning', 'Makefile', 'no "verify" target', 'Fowler: automate the build')]
}

// ── Git hygiene ─────────────────────────────────────────────────────────────────────

/** Line endings are decided by the repository, not by each contributor's settings. */
export function gitattributes(root, files) {
  return files.includes('.gitattributes') ? []
    : [finding('no-gitattributes', 'warning', '.', 'no .gitattributes; line endings will depend on each machine', 'git hygiene')]
}

// ── AI engineering ──────────────────────────────────────────────────────────────────

const SOURCE = /\.(m?[jt]sx?|cjs|py|java|kt|go|rb|cs|php|rs|swift)$/
// A file is a test if it sits in a test directory or is named *.test.* / *.spec.*.
const TEST_DIR = /(^|\/)(test|tests|__tests__|spec|e2e)\//
const TEST_FILE = /\.(test|spec)\.[^/]+$/
const isTest = (file) => TEST_DIR.test(file) || TEST_FILE.test(file)
const readLines = (root, file) => readFileSync(join(root, file), 'utf8').split('\n')

/** Agents need the project's rules in a file they read: AGENTS.md, imported by CLAUDE.md. */
export function agentInstructions(root, files) {
  return files.includes('AGENTS.md') || files.includes('CLAUDE.md') ? []
    : [finding('no-agent-instructions', 'warning', '.', 'no AGENTS.md or CLAUDE.md; coding agents start without the project\'s rules', 'AI engineering')]
}

/** Personal agent settings hold local paths and grants; they must not be shared by accident. */
export function claudeLocalSettings(root, files) {
  const local = files.filter((f) => f.endsWith('.claude/settings.local.json'))
  if (local.length === 0) return []
  const ignore = existsSync(join(root, '.gitignore')) ? readFileSync(join(root, '.gitignore'), 'utf8') : ''
  const ignored = ignore.split('\n').map((l) => l.trim().replace(/^\//, ''))
    .some((l) => ['.claude/', '.claude', '.claude/settings.local.json', '**/.claude/settings.local.json', '*.local.json'].includes(l))
  return ignored ? [] : local.map((f) =>
    finding('claude-local-settings', 'error', f, 'personal agent settings are not gitignored; add .claude/settings.local.json to .gitignore', 'AI engineering'))
}

// A variable whose prefix makes the bundler ship it to the browser.
const PUBLIC_NAME = '((?:NEXT_PUBLIC|VITE|REACT_APP|EXPO_PUBLIC|PUBLIC|NUXT_PUBLIC|GATSBY)_[A-Z0-9_]*?(?:API_KEY|APIKEY|SECRET|TOKEN|PASSWORD|PRIVATE_KEY))\\b'
// Only a read of the environment counts, not any identifier that happens to match.
const PUBLIC_SECRET_IN_CODE = new RegExp(`\\benv\\.${PUBLIC_NAME}`)
const PUBLIC_SECRET_IN_ENV = new RegExp(`^\\s*(?:export\\s+)?${PUBLIC_NAME}\\s*=`)
const ENV_FILE = /(^|\/)\.env(\.[a-z]+)?$/

/** A key in a public-prefixed variable is in every visitor's browser. AI keys leak this way most. */
export function publicSecrets(root, files) {
  const out = []
  for (const file of files.filter((f) => ENV_FILE.test(f) || (SOURCE.test(f) && !isTest(f)))) {
    const pattern = ENV_FILE.test(file) ? PUBLIC_SECRET_IN_ENV : PUBLIC_SECRET_IN_CODE
    readLines(root, file).forEach((line, i) => {
      const match = pattern.exec(line)
      if (match) {
        out.push(finding('public-secret', 'error', `${file}:${i + 1}`,
          `${match[1]} is bundled into client code; keep keys server-side and call the API from the server`, '12F III config, AI engineering'))
      }
    })
  }
  return out
}

// Model IDs as string literals: claude-…, gpt-4…, o3-mini, gemini-1.5-…
const MODEL_ID = /["'`]((?:claude-(?:opus|sonnet|haiku|fable|instant|[0-9])|gpt-[0-9]|o[0-9]-|gemini-[0-9]|mistral-|llama-?[0-9])[A-Za-z0-9.:@_-]*)["'`]/

/** A model ID in code turns a model upgrade into a code change; it belongs in config. */
export function hardcodedModelIds(root, files) {
  const out = []
  for (const file of files.filter((f) => SOURCE.test(f) && !isTest(f))) {
    readLines(root, file).forEach((line, i) => {
      const match = MODEL_ID.exec(line)
      if (match) {
        out.push(finding('hardcoded-model-id', 'warning', `${file}:${i + 1}`,
          `model "${match[1]}" is written into code; read it from config (e.g. LLM_MODEL) so an upgrade is a config change`, '12F III config, AI engineering'))
      }
    })
  }
  return out
}

export const RULES = [
  composeSecretDefaults, exampleEnvSecrets, envFileIgnored, lockfiles, dockerfiles, ciPresent, oneCommandBuild, gitattributes,
  agentInstructions, claudeLocalSettings, publicSecrets, hardcodedModelIds,
]

/** Runs every rule on root. */
export function check(root) {
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new Error(`not a directory: ${root}`)
  const files = listFiles(root)
  return RULES.flatMap((rule) => rule(root, files))
}
