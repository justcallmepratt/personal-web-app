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
import { coversDirectory, parseDependabot } from './dependabot.mjs'
import { ignoreMatcher } from './gitignore.mjs'
import { analyzeWorkflow } from './workflows.mjs'

const SKIP_DIRS = new Set([
  '.git', 'node_modules', '.next', 'dist', 'build', 'out', 'target', 'coverage', 'vendor', '.venv', '.ci-baseline',
])
// The last word of a variable name that says it holds a secret.
const SECRET_NAME = /(PASSWORD|PASS|SECRET|TOKEN|API_KEY|APIKEY|PRIVATE_KEY|ACCESS_KEY|CREDENTIALS?)$/
// Secret names the list above misses: ADMIN_PASSWORD_HASH, JWT_SIGNING_KEY, STRIPE_SECRET_KEY, ...
const SECRET_VARIANT_NAME = /(^|_)(PASSWORD_HASH|SIGNING_KEY|SECRET_KEY|ENCRYPTION_KEY|PRIVATE_KEY)$/
// scheme://user:password@host, where the password is not itself a ${VAR} or $VAR reference.
const URL_WITH_PASSWORD = /\b[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:(?!\$)[^/\s@]+@/i
const COMPOSE_FILE = /(^|\/)(docker-)?compose[^/]*\.ya?ml$/
const EXAMPLE_ENV_FILE = /(^|\/)\.env\.(example|sample|template)$/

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

const readLines = (root, file) => readFileSync(join(root, file), 'utf8').split('\n')
const readGitignore = (root) => (existsSync(join(root, '.gitignore')) ? readFileSync(join(root, '.gitignore'), 'utf8') : '')
const finding = (rule, level, file, message, practice) => ({ rule, level, file, message, practice })

// ── Factor III: config ──────────────────────────────────────────────────────────────

/** A compose file must not invent a secret when the variable is unset: ${DB_PASSWORD:-password}. */
export function composeSecretDefaults(root, files) {
  const out = []
  for (const file of files.filter((f) => COMPOSE_FILE.test(f))) {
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
  for (const file of files.filter((f) => EXAMPLE_ENV_FILE.test(f))) {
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

/** Why a sample value is a secret the two rules above miss, or null. A reference like ${VAR} is not one. */
function secretVariant(name, value) {
  if (value === '' || /^\$\{[^}]*\}$/.test(value)) return null
  // A name the error rules already cover is reported by them, not twice.
  if (SECRET_NAME.test(name)) return null
  if (SECRET_VARIANT_NAME.test(name)) return `${name} has a value; secrets of this shape (hash, signing, encryption and secret keys) stay blank`
  if (URL_WITH_PASSWORD.test(value)) return `${name} holds a URL with a password in it; keep credentials out of sample values`
  return null
}

/**
 * Secret names that compose-secret-default and example-env-secret do not recognise
 * (ADMIN_PASSWORD_HASH, JWT_SIGNING_KEY, STRIPE_SECRET_KEY, ENCRYPTION_KEY), and any value
 * that is a URL with a password. Checked in example env files and in compose defaults.
 */
export function secretNameVariants(root, files) {
  const out = []
  const add = (file, i, message) => out.push(finding('secret-name-variants', 'warning', `${file}:${i + 1}`, message, '12F III config'))
  for (const file of files.filter((f) => COMPOSE_FILE.test(f))) {
    readLines(root, file).forEach((line, i) => {
      for (const [, name, , value] of line.matchAll(/\$\{([A-Z0-9_]+)(:?-)([^}]*)\}/g)) {
        const why = secretVariant(name, value)
        if (why) add(file, i, why.replace(' has a value;', ' has a default;'))
      }
    })
  }
  for (const file of files.filter((f) => EXAMPLE_ENV_FILE.test(f))) {
    readLines(root, file).forEach((line, i) => {
      const match = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line)
      if (!match) return
      // Same as example-env-secret: surrounding quotes and spaces do not count. An unquoted
      // trailing comment does not either.
      const value = match[2].replace(/(^|\s+)#.*$/, '').replace(/^["']|["']$/g, '').trim()
      const why = secretVariant(match[1], value)
      if (why) add(file, i, why)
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

/** .env.local, .env.production and the like hold real values too; each must be ignored. */
export function envVariantIgnored(root, files) {
  const variants = files.filter((f) => /^\.env\.(?!(example|sample|template|dist)$).+/.test(basename(f)))
  if (variants.length === 0) return []
  const isIgnored = ignoreMatcher(readGitignore(root))
  return variants.filter((f) => !isIgnored(f)).map((f) =>
    finding('env-variant-not-ignored', 'warning', f, `${basename(f)} is not ignored by .gitignore; it would be committed with its secrets`, '12F III config'))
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

/**
 * GitHub Actions hygiene: actions pinned to a commit, a token with least privilege, no
 * pull_request_target, and no untrusted text expanded into a shell script.
 */
export function workflowSecurity(root, files) {
  const out = []
  for (const file of files.filter((f) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(f))) {
    for (const { rule, line, message } of analyzeWorkflow(readFileSync(join(root, file), 'utf8'))) {
      out.push(finding(rule, 'warning', `${file}:${line}`, message, 'supply chain, least privilege'))
    }
  }
  return out
}

const dirOf = (file) => (file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : '')
// What Dependabot can update, by the file that shows the ecosystem is in use.
const NPM_LOCKFILES = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb', 'npm-shrinkwrap.json']
const MANIFESTS = [
  ['npm', (f, files) => basename(f) === 'package.json' && NPM_LOCKFILES.some((l) => files.includes(join(dirOf(f), l)))],
  ['maven', (f) => basename(f) === 'pom.xml'],
  ['gomod', (f) => basename(f) === 'go.mod'],
  ['docker', (f) => /^Dockerfile(\..+)?$/.test(basename(f))],
  ['github-actions', (f) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(f)],
]

/** Dependabot should watch every ecosystem the repository uses, in every directory it uses it. */
export function dependabotCoverage(root, files) {
  const config = ['.github/dependabot.yml', '.github/dependabot.yaml'].find((f) => files.includes(f))
  const usesActions = files.some((f) => MANIFESTS.at(-1)[1](f))
  if (!config) {
    return usesActions
      ? [finding('no-dependabot', 'warning', '.', 'no .github/dependabot.yml; dependency and action updates depend on someone remembering', 'supply chain')]
      : []
  }
  const entries = parseDependabot(readFileSync(join(root, config), 'utf8'))
  const out = []
  for (const [ecosystem, matches] of MANIFESTS) {
    const seen = new Set()
    for (const file of files.filter((f) => matches(f, files))) {
      // Workflows are one place to Dependabot, whichever way the entry names it.
      const dir = ecosystem === 'github-actions' ? '/' : `/${dirOf(file)}`
      if (seen.has(dir)) continue
      seen.add(dir)
      const covered = entries.some((e) => e.ecosystem === ecosystem
        && e.directories.some((d) => coversDirectory(d, dir) || (ecosystem === 'github-actions' && coversDirectory(d, '/.github/workflows'))))
      if (!covered) {
        out.push(finding('dependabot-coverage', 'warning', file,
          `dependabot.yml has no "${ecosystem}" entry for ${dir}; its dependencies are never updated automatically`, 'supply chain'))
      }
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

// ── Documentation ───────────────────────────────────────────────────────────────────

// The README standard's core sections, each as a heading pattern. "License" counts too.
const README_SECTIONS = [
  ['Quick start', /quick[\s-]*start/i],
  ['Architecture', /architecture/i],
  ['Run it locally', /run(ning)? it locally/i],
  ['Licence', /licen[cs]e/i],
]

/** Every project has a detailed README, not a stub: it must exist and have the core sections. */
export function readme(root, files) {
  const file = files.find((f) => /^readme(\.(md|markdown))?$/i.test(f))
  if (!file) {
    return [finding('no-readme', 'warning', '.', 'no README.md; `init` adds a skeleton with the standard sections', 'README standard')]
  }
  const headings = readFileSync(join(root, file), 'utf8').split('\n')
    .filter((line) => /^#{1,6}\s/.test(line)).join('\n')
  const missing = README_SECTIONS.filter(([, pattern]) => !pattern.test(headings)).map(([name]) => name)
  return missing.length === 0 ? []
    : [finding('readme-missing-sections', 'warning', file, `no heading for: ${missing.join(', ')}`, 'README standard')]
}

// ── AI engineering ──────────────────────────────────────────────────────────────────

const SOURCE = /\.(m?[jt]sx?|cjs|py|java|kt|go|rb|cs|php|rs|swift)$/
// A file is a test if it sits in a test directory or is named *.test.* / *.spec.*.
const TEST_DIR = /(^|\/)(test|tests|__tests__|spec|e2e)\//
const TEST_FILE = /\.(test|spec)\.[^/]+$/
const isTest = (file) => TEST_DIR.test(file) || TEST_FILE.test(file)

/** Agents need the project's rules in a file they read: AGENTS.md, imported by CLAUDE.md. */
export function agentInstructions(root, files) {
  return files.includes('AGENTS.md') || files.includes('CLAUDE.md') ? []
    : [finding('no-agent-instructions', 'warning', '.', 'no AGENTS.md or CLAUDE.md; coding agents start without the project\'s rules', 'AI engineering')]
}

/** Personal agent settings hold local paths and grants; they must not be shared by accident. */
export function claudeLocalSettings(root, files) {
  const local = files.filter((f) => f.endsWith('.claude/settings.local.json'))
  if (local.length === 0) return []
  const isIgnored = ignoreMatcher(readGitignore(root))
  const unignored = local.filter((f) => !isIgnored(f))
  return unignored.map((f) =>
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

// ── Hosting cost ────────────────────────────────────────────────────────────────────
//
// Warnings only: each one is a cost that was actually paid in `personal-web-app`, but
// whether it matters depends on the platform and the traffic.

const readJson = (root, file) => {
  try { return JSON.parse(readFileSync(join(root, file), 'utf8')) } catch { return null }
}
const RAILWAY_TOML = /(^|\/)railway\.toml$/
const RAILWAY_JSON = /(^|\/)railway\.json$/

/**
 * In a repository with several Vercel projects, each vercel.json should skip its build when
 * nothing under its root directory changed; otherwise every push builds every project.
 */
export function vercelIgnoreCommand(root, files) {
  const configs = files.filter((f) => /(^|\/)vercel\.json$/.test(f))
  if (configs.length < 2) return []
  return configs
    .filter((file) => { const json = readJson(root, file); return json && !json.ignoreCommand })
    .map((file) => finding('vercel-no-ignore-command', 'warning', file,
      'one of several Vercel projects with no ignoreCommand: every push builds it, even when nothing under it changed (in a JS workspace, the "Skip unaffected projects" setting does this instead)',
      'hosting cost'))
}

/** A Railway service in a subdirectory should redeploy only when that subdirectory changes. */
export function railwayWatchPatterns(root, files) {
  const out = []
  for (const file of files.filter((f) => f.includes('/') && (RAILWAY_TOML.test(f) || RAILWAY_JSON.test(f)))) {
    const watched = RAILWAY_JSON.test(file)
      ? Array.isArray(readJson(root, file)?.build?.watchPatterns)
      : readLines(root, file).some((l) => /^\s*watchPatterns\s*=/.test(l))
    if (!watched) {
      out.push(finding('railway-no-watch-patterns', 'warning', file,
        `no watchPatterns: every push to the branch redeploys this service, even when nothing under ${dirOf(file)}/ changed`,
        'hosting cost'))
    }
  }
  return out
}

const JAVA_START = /(^|[\s"'[,])java["',]*\s/
const RAM_PERCENTAGE = /-XX:(Max|Initial|Min)RAMPercentage/
const FIXED_HEAP = /-Xmx\d|-XX:MaxHeapSize=/

/**
 * A JVM on Railway that sizes its heap as a percentage of the container limit: that limit is
 * the plan's maximum, not what the service needs, and memory used is billed by the minute.
 * Only services with a Railway config are checked; under a small, explicit container limit
 * (Kubernetes, say) a percentage is the usual advice.
 */
export function jvmHeapFromContainer(root, files) {
  const out = []
  const railwayDirs = new Set(files.filter((f) => RAILWAY_TOML.test(f) || RAILWAY_JSON.test(f)).map(dirOf))
  for (const dir of railwayDirs) {
    const prefix = dir ? `${dir}/` : ''
    const candidates = files.filter((f) => f.startsWith(prefix) && !f.slice(prefix.length).includes('/')
      && (/(^|\/)Dockerfile[^/]*$/.test(f) || RAILWAY_TOML.test(f) || RAILWAY_JSON.test(f)))
    const texts = candidates.map((f) => [f, readFileSync(join(root, f), 'utf8').replace(/\\\r?\n/g, ' ')])
    // A fixed heap anywhere (an ENV JAVA_TOOL_OPTIONS in the Dockerfile counts) settles it.
    if (texts.some(([, t]) => FIXED_HEAP.test(t))) continue
    for (const [file, text] of texts) {
      text.split('\n').forEach((line, i) => {
        if (line.trim().startsWith('#') || !RAM_PERCENTAGE.test(line)) return
        if (!JAVA_START.test(line) && !/JAVA_(TOOL_)?OPTS|JAVA_TOOL_OPTIONS|JDK_JAVA_OPTIONS/.test(line)) return
        out.push(finding('jvm-heap-from-container', 'warning', `${file}:${i + 1}`,
          'the heap is a percentage of the container limit, which on Railway is the plan maximum; set a fixed -Xmx (JAVA_TOOL_OPTIONS lets the platform override it)',
          'hosting cost'))
      })
    }
  }
  return out
}

const KAFKA_RETENTION = /\bKAFKA_(CFG_)?LOG_RETENTION_(HOURS|MINUTES|MS|BYTES)\b/
const KAFKA_ROLL = /\bKAFKA_(CFG_)?LOG_(ROLL_(HOURS|MS)|SEGMENT_BYTES)\b/

/**
 * Kafka deletes a whole segment, and only once its newest record is past retention. The
 * active segment rolls at log.segment.bytes (1 GiB) or log.roll.hours (168), so on a topic
 * with a steady trickle of records it never ages out, and a 24-hour retention keeps a week.
 */
export function kafkaRetentionWithoutRoll(root, files) {
  const out = []
  for (const file of files.filter((f) => COMPOSE_FILE.test(f) || EXAMPLE_ENV_FILE.test(f))) {
    const lines = readLines(root, file)
    const live = (l) => !l.trim().startsWith('#')
    if (lines.some((l) => live(l) && KAFKA_ROLL.test(l))) continue
    const at = lines.findIndex((l) => live(l) && KAFKA_RETENTION.test(l))
    if (at >= 0) {
      out.push(finding('kafka-retention-without-roll', 'warning', `${file}:${at + 1}`,
        'Kafka retention is set, but a segment is deleted only when its newest record is past it, and the active one rolls at 1 GiB or 7 days; on a quiet topic with steady traffic that keeps a week. Also set KAFKA_LOG_ROLL_HOURS (or LOG_SEGMENT_BYTES)',
        'hosting cost'))
    }
  }
  return out
}

export const RULES = [
  composeSecretDefaults, exampleEnvSecrets, secretNameVariants, envFileIgnored, envVariantIgnored, lockfiles, dockerfiles, ciPresent, workflowSecurity, dependabotCoverage, oneCommandBuild, gitattributes, readme,
  agentInstructions, claudeLocalSettings, publicSecrets, hardcodedModelIds,
  vercelIgnoreCommand, railwayWatchPatterns, jvmHeapFromContainer, kafkaRetentionWithoutRoll,
]

/** Runs every rule on root. */
export function check(root) {
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new Error(`not a directory: ${root}`)
  const files = listFiles(root)
  return RULES.flatMap((rule) => rule(root, files))
}
