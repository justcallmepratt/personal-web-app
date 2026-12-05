// Copies the baseline into a project.
//
// Two things are copied:
//   templates/  → the project root (workflows, Makefile, hooks, docs, ...)
//   bin/, src/  → .ci-baseline/ in the project, so its CI runs this exact version of
//                 the checks with no download and no dependency.
//
// Existing files are never overwritten unless `force` is set. Overwriting someone's
// working CI by surprise is the one thing this command must not do.
//
// README.md is never overwritten, even with `force`: it is the project's own writing.
// If one exists, the skeleton goes beside it as README.template.md instead.
//
// SECURITY.md is handled the same way, with SECURITY.template.md. GitHub reads a security
// policy from the root, docs/ or .github/, so a policy in any of them counts as the
// project's own.

import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const TOOL_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const VENDOR_DIR = '.ci-baseline'
export const README = 'README.md'
export const README_TEMPLATE = 'README.template.md'
export const SECURITY = 'SECURITY.md'
export const SECURITY_TEMPLATE = 'SECURITY.template.md'
// Any README GitHub would show counts as the project's own, whatever its case or format.
const EXISTING_README = /^readme(\.(md|markdown|rst|txt|adoc))?$/i
const EXISTING_SECURITY = /^security(\.(md|markdown|rst|txt|adoc))?$/i

/** The kit's version: package.json beside bin/ and src/, here or in a project's .ci-baseline/. */
export function version(toolRoot = TOOL_ROOT) {
  return JSON.parse(readFileSync(join(toolRoot, 'package.json'), 'utf8')).version
}

function walk(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? walk(path, base) : [relative(base, path)]
  })
}

/** The copy plan: [{ from, to }] with `to` relative to the target directory. */
export function plan(toolRoot = TOOL_ROOT) {
  const templates = walk(join(toolRoot, 'templates')).map((file) => ({
    from: join(toolRoot, 'templates', file),
    to: file,
  }))
  const vendored = ['bin', 'src'].flatMap((dir) => walk(join(toolRoot, dir)).map((file) => ({
    from: join(toolRoot, dir, file),
    to: join(VENDOR_DIR, dir, file),
  })))
  // package.json carries the version, so a project records which baseline it runs.
  vendored.push({ from: join(toolRoot, 'package.json'), to: join(VENDOR_DIR, 'package.json') })
  return [...templates, ...vendored]
}

/**
 * Copies the plan into target. Returns { created, overwritten, skipped }, lists of
 * paths relative to target. With dryRun, reports what would happen and writes nothing.
 */
export function init(target, { force = false, dryRun = false, toolRoot = TOOL_ROOT } = {}) {
  if (!existsSync(target) || !statSync(target).isDirectory()) throw new Error(`not a directory: ${target}`)
  const result = { created: [], overwritten: [], skipped: [] }
  const hasReadme = readdirSync(target).some((name) => EXISTING_README.test(name))
  const hasSecurity = ['.', 'docs', '.github'].some((dir) => {
    const path = join(target, dir)
    return existsSync(path) && statSync(path).isDirectory()
      && readdirSync(path, { withFileTypes: true }).some((e) => e.isFile() && EXISTING_SECURITY.test(e.name))
  })
  for (const { from, to: planned } of plan(toolRoot)) {
    let to = planned
    if (to === README && hasReadme) {
      result.skipped.push(README)
      to = README_TEMPLATE
    }
    if (to === SECURITY && hasSecurity) {
      result.skipped.push(SECURITY)
      to = SECURITY_TEMPLATE
    }
    const dest = join(target, to)
    const exists = existsSync(dest)
    if (exists && !force) {
      result.skipped.push(to)
      continue
    }
    result[exists ? 'overwritten' : 'created'].push(to)
    if (dryRun) continue
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(from, dest)
    // Hooks and the CLI must stay executable; git checks the bit.
    if (statSync(from).mode & 0o111) chmodSync(dest, 0o755)
  }
  return result
}
