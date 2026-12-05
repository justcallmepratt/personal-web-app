import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'

// A loading.tsx wraps its page in a Suspense boundary. Next then prerenders the
// page with the fallback in the HTML and the real content in a hidden element
// that only a script reveals, so with JavaScript off a visitor sees just the
// skeleton. Every page here is static, so none may sit under a loading.tsx
// (the root one wraps all of them). If a route ever becomes genuinely dynamic,
// add its directory to ALLOWED with the reason, and keep it off static routes.
const ALLOWED: string[] = []

function loadingFiles(dir: string, base = dir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? loadingFiles(join(dir, d.name), base)
    : /^loading\.(tsx|jsx|ts|js)$/.test(d.name) ? [join(dir, d.name).slice(base.length + 1)]
    : [])
}

describe('loading boundaries', () => {
  it('none above a static page (they hide prerendered content from visitors without JavaScript)', () => {
    const found = loadingFiles(join(process.cwd(), 'src/app')).filter((f) => !ALLOWED.includes(f))
    expect(found).toEqual([])
  })
})
