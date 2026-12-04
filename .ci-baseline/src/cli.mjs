// Command-line entry point. Parses arguments, calls one command, prints, returns an exit code.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { check } from './check.mjs'
import { lintMessage } from './commit.mjs'
import { init, version } from './init.mjs'

export const EXIT_OK = 0
export const EXIT_FAILED = 1
export const EXIT_USAGE = 2

export const USAGE = `Usage: ci-baseline <command> [options]

Commands:
  init <dir> [--force] [--dry-run]   Copy the baseline (workflows, Makefile, hooks, docs)
                                     into <dir>. Existing files are kept unless --force.
  check [dir] [--json]               Check a repository against the baseline (default: .).
  lint-commit [file] [--title]       Check a commit message from <file>, or stdin if no
                                     file is given. --title checks a PR title only.
  version                            Print the baseline version this copy is.
  help                               Show this text.
`

function parse(args) {
  const flags = new Set(args.filter((a) => a.startsWith('--')))
  const positional = args.filter((a) => !a.startsWith('--'))
  return { flags, positional }
}

function unknownFlags(flags, allowed, io) {
  const unknown = [...flags].filter((f) => !allowed.includes(f))
  if (unknown.length) io.err(`Unknown option: ${unknown.join(', ')}\n\n${USAGE}`)
  return unknown.length > 0
}

function runInit({ flags, positional }, io) {
  if (unknownFlags(flags, ['--force', '--dry-run'], io)) return EXIT_USAGE
  if (positional.length !== 1) {
    io.err(`init needs exactly one directory\n\n${USAGE}`)
    return EXIT_USAGE
  }
  const dryRun = flags.has('--dry-run')
  const result = init(resolve(positional[0]), { force: flags.has('--force'), dryRun })
  const verb = dryRun ? 'would ' : ''
  io.out(`ci-baseline ${version()}\n`)
  for (const f of result.created) io.out(`${verb}create     ${f}\n`)
  for (const f of result.overwritten) io.out(`${verb}overwrite  ${f}\n`)
  for (const f of result.skipped) io.out(`keep       ${f} (exists; --force replaces it)\n`)
  if (!dryRun) {
    io.out(`\nNext:\n  git config core.hooksPath .githooks\n  edit the Makefile targets marked TODO\n  read docs/CI_CD.md\n`)
  }
  return EXIT_OK
}

function runCheck({ flags, positional }, io) {
  if (unknownFlags(flags, ['--json'], io)) return EXIT_USAGE
  if (positional.length > 1) {
    io.err(`check takes at most one directory\n\n${USAGE}`)
    return EXIT_USAGE
  }
  const findings = check(resolve(positional[0] ?? '.'))
  const failed = findings.some((f) => f.level === 'error')
  if (flags.has('--json')) {
    io.out(`${JSON.stringify(findings, null, 2)}\n`)
  } else if (findings.length === 0) {
    io.out('No findings.\n')
  } else {
    for (const f of findings) io.out(`${f.level.padEnd(7)} ${f.rule}  ${f.file}\n        ${f.message} [${f.practice}]\n`)
    const errors = findings.filter((f) => f.level === 'error').length
    io.out(`\n${errors} error(s), ${findings.length - errors} warning(s)\n`)
  }
  return failed ? EXIT_FAILED : EXIT_OK
}

function runLintCommit({ flags, positional }, io) {
  if (unknownFlags(flags, ['--title'], io)) return EXIT_USAGE
  if (positional.length > 1) {
    io.err(`lint-commit takes at most one file\n\n${USAGE}`)
    return EXIT_USAGE
  }
  const message = positional.length ? readFileSync(positional[0], 'utf8') : io.stdin()
  const { errors, warnings } = lintMessage(message, { titleOnly: flags.has('--title') })
  for (const w of warnings) io.err(`warning: ${w}\n`)
  for (const e of errors) io.err(`error: ${e}\n`)
  return errors.length ? EXIT_FAILED : EXIT_OK
}

const defaultIo = {
  out: (s) => process.stdout.write(s),
  err: (s) => process.stderr.write(s),
  stdin: () => readFileSync(0, 'utf8'),
}

/** Runs one command. Returns the exit code; never calls process.exit. */
export async function run(args, io = defaultIo) {
  const [command, ...rest] = args
  const parsed = parse(rest)
  switch (command) {
    case 'init': return runInit(parsed, io)
    case 'check': return runCheck(parsed, io)
    case 'lint-commit': return runLintCommit(parsed, io)
    case 'version': case '--version':
      io.out(`ci-baseline ${version()}\n`)
      return EXIT_OK
    case 'help': case '--help': case '-h': case undefined:
      io.out(USAGE)
      return command === undefined ? EXIT_USAGE : EXIT_OK
    default:
      io.err(`Unknown command: ${command}\n\n${USAGE}`)
      return EXIT_USAGE
  }
}
