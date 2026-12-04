import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import SkipLink, { MAIN_CONTENT_ID } from '@/components/layout/SkipLink'
import ExperienceTimeline from '@/components/sections/ExperienceTimeline'
import ProjectsGrid from '@/components/sections/ProjectsGrid'
import HUDChrome from '@/components/layout/HUDChrome'
import NeonButton from '@/components/ui/NeonButton'
import { BOOT_DURATION_MS } from '@/lib/fxScript'
import { accents } from '@/lib/theme'
import type { Experience, Project } from '@/lib/types'

const css = readFileSync(path.resolve(__dirname, '../../app/globals.css'), 'utf8')

// ── WCAG contrast helpers ───────────────────────────────────────────────────
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
function token(name: string) {
  const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9A-Fa-f]{6});`))
  if (!match) throw new Error(`token ${name} not found in globals.css`)
  return match[1]
}

// Every surface text is drawn on: page, cp-panel, and the HUD panel.
const BACKGROUNDS = ['#000000', token('cp-panel'), '#111318']

describe('colour contrast (WCAG AA)', () => {
  it.each(['cp-text', 'cp-teal', 'cp-yellow', 'cp-red', 'cp-muted'])(
    'text token %s is at least 4.5:1 on every background',
    (name) => {
      for (const bg of BACKGROUNDS) {
        expect(contrast(token(name), bg)).toBeGreaterThanOrEqual(4.5)
      }
    },
  )

  it('field borders are at least 3:1 on every background', () => {
    for (const bg of BACKGROUNDS) {
      expect(contrast(token('cp-border-strong'), bg)).toBeGreaterThanOrEqual(3)
    }
  })

  it('the deep red is kept for fills only and the inline accent text colours pass', () => {
    expect(token('cp-red-deep').toUpperCase()).toBe('#C5003C')
    expect(accents.red.text.toUpperCase()).toBe(token('cp-red').toUpperCase())
    for (const { text } of Object.values(accents)) {
      for (const bg of BACKGROUNDS) {
        expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('accent text uses the text colour while borders keep the line colour', () => {
    const { container } = render(<HUDChrome title="Panel"><span>x</span></HUDChrome>)
    const panel = container.firstElementChild as HTMLElement
    expect(panel.style.borderColor).toBe('rgb(197, 0, 60)')
    expect((panel.firstElementChild as HTMLElement).style.color).toBe('rgb(255, 46, 87)')

    render(<NeonButton>Go</NeonButton>)
    const button = screen.getByRole('button', { name: 'Go' })
    expect(button.style.color).toBe('rgb(255, 46, 87)')
    expect(button.style.borderColor).toBe('rgb(197, 0, 60)')
  })
})

describe('globals.css motion and focus rules', () => {
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))

  it('has a reduced-motion block that stops animations and transitions', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
    expect(reduced).toMatch(/animation-duration:\s*0\.01ms\s*!important/)
    expect(reduced).toMatch(/animation-iteration-count:\s*1\s*!important/)
    expect(reduced).toMatch(/transition-duration:\s*0\.01ms\s*!important/)
  })

  it('removes the glitch copies and the cursor blink under reduced motion', () => {
    expect(reduced).toMatch(/\.glitch-text::before,\s*\.glitch-text::after\s*\{[^}]*content:\s*none/)
    expect(reduced).toMatch(/\.terminal-cursor::after\s*\{[^}]*animation:\s*none/)
  })

  it('defines a visible :focus-visible outline and never removes outlines globally', () => {
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--color-cp-focus\)/)
    expect(css).not.toMatch(/outline:\s*(none|0)\s*;/)
  })

  it('hides decorative generated content from assistive tech', () => {
    expect(css).toContain('content: attr(data-text) / "";')
    expect(css).toContain('content: "▍" / "";')
  })
})

describe('immersion layer motion is opt-in', () => {
  const motionStart = css.indexOf('@media screen and (prefers-reduced-motion: no-preference)')
  const motionEnd = css.indexOf('/* FX switched off')
  const outside = css.slice(0, motionStart) + css.slice(motionEnd)

  it('keeps every moving effect inside the no-preference block', () => {
    expect(motionStart).toBeGreaterThan(-1)
    expect(motionEnd).toBeGreaterThan(motionStart)
    for (const name of ['boot-out', 'boot-line', 'boot-fill', 'route-in', 'route-out', 'panel-in', 'sheen', 'beam', 'btn-glitch', 'led-pulse']) {
      expect(css).toContain(`@keyframes ${name}`)
      expect(outside).not.toMatch(new RegExp(`animation:\\s*${name}\\b`))
    }
    // Scroll-driven animations ignore the reduced-motion duration override.
    expect(outside).not.toContain('animation-timeline')
  })

  it('hides the boot screen unless motion is allowed, FX is on and it has not played', () => {
    expect(css).toMatch(/\.boot-screen\s*\{[^}]*display:\s*none/)
    expect(css).toMatch(/html:not\(\[data-fx="off"\]\):not\(\[data-booted\]\) \.boot-screen\s*\{[^}]*display:\s*flex/)
  })

  it('times the boot screen in CSS to match BOOT_DURATION_MS', () => {
    const match = css.match(/animation:\s*boot-out\s+([\d.]+)s\s+ease-in\s+([\d.]+)s/)
    expect(match).not.toBeNull()
    expect(Math.round((Number(match![1]) + Number(match![2])) * 1000)).toBe(BOOT_DURATION_MS)
    expect(BOOT_DURATION_MS).toBe(1500)
  })

  it('keeps the page background on <html> so the backdrop layers behind the content show', () => {
    expect(css).toMatch(/\nhtml\s*\{[^}]*background-color:\s*#000000/)
    expect(css).not.toMatch(/\nbody\s*\{[^}]*background/)
    expect(css).toMatch(/\.hud-backdrop\s*\{[^}]*z-index:\s*-1/)
  })

  it('keeps focused controls clear of the sticky navbar and the fixed status bar', () => {
    expect(css).toMatch(/scroll-padding-top:\s*\d+px/)
    expect(css).toMatch(/scroll-padding-bottom:\s*\d+px/)
  })

  it('fades the old view-transition snapshot only inside the motion block, FX on', () => {
    const motion = css.slice(motionStart, motionEnd)
    expect(motion).toContain('html:not([data-fx="off"])::view-transition-old(.route)')
    expect(motion).toMatch(/::view-transition-old\(\.route\)\s*\{[^}]*animation:\s*route-out/)
    // The new snapshot is live and shows the wrapper's own wipe: giving it a
    // wipe too would play two.
    expect(css).not.toMatch(/::view-transition-new\(\.route\)\s*\{[^}]*animation:\s*route-in/)
  })

  it('always runs the wrapper wipe, so first load, clicks and back/forward each get one', () => {
    const motion = css.slice(motionStart, motionEnd)
    expect(motion).toMatch(/html:not\(\[data-fx="off"\]\) \.route-enter\s*\{[^}]*animation:\s*route-in/)
    // No rule may switch it off (it would restart when that rule stops matching).
    expect(css).not.toMatch(/\.route-enter\s*\{[^}]*animation:\s*none/)
    expect(css).not.toMatch(/active-view-transition/)
  })

  it('switches the default crossfade off where the .route class selectors do not parse', () => {
    // Without this, such a browser drops the rule list that turns the default
    // crossfade off and would crossfade with FX off or reduced motion.
    expect(outside).toMatch(/@supports not selector\(::view-transition-new\(\.route\)\)\s*\{\s*::view-transition-old\(\*\),\s*::view-transition-new\(\*\),\s*::view-transition-group\(\*\)\s*\{\s*animation:\s*none/)
  })

  it('turns the browser default view-transition animations off outside the motion block', () => {
    expect(outside).toMatch(/::view-transition-old\(\.route\),\s*::view-transition-new\(\.route\),\s*::view-transition-group\(\.route\)\s*\{\s*animation:\s*none/)
    expect(outside).toMatch(/::view-transition-group\(root\)\s*\{\s*animation:\s*none/)
    expect(outside).toMatch(/::view-transition-old\(root\)\s*\{\s*display:\s*none/)
    expect(outside).toMatch(/::view-transition-new\(root\)\s*\{[^}]*animation:\s*none[^}]*mix-blend-mode:\s*normal/)
    expect(outside).not.toMatch(/::view-transition-old\(\.route\)\s*\{[^}]*route-out/)
  })

  it('gates each effect on the FX switch', () => {
    const motion = css.slice(motionStart, motionEnd)
    for (const selector of ['.route-enter', '.crt-overlay::before', '.hud-panel', '.neon-btn:hover', '.hud-led']) {
      expect(motion).toContain(`html:not([data-fx="off"]) ${selector}`)
    }
    expect(css).toMatch(/html\[data-fx="off"\] \.glitch-text::after\s*\{[^}]*content:\s*none/)
    expect(css).toMatch(/html\[data-fx="off"\] \.terminal-cursor::after\s*\{[^}]*animation:\s*none/)
  })
})

// WCAG 2.3.1 (three flashes or below threshold). A flash only counts over an
// area of about 21,800 px² at 1024×768, so the rules here keep every fast
// change small and every large change slow and single.
describe('flashing stays under the WCAG 2.3.1 threshold', () => {
  const declarations = Array.from(css.matchAll(/animation:\s*([a-z-]+)\s+([\d.]+)s([^;]*);/g), (m) => ({
    name: m[1],
    seconds: Number(m[2]),
    rest: m[3],
  }))

  it('loops nothing faster than once a second', () => {
    const looping = declarations.filter((d) => d.rest.includes('infinite'))
    expect(looping.map((d) => d.name).sort()).toEqual(['beam', 'blink', 'glitch', 'glitch', 'led-pulse'])
    for (const d of looping) expect(d.seconds).toBeGreaterThanOrEqual(1)
  })

  it('keeps the glitch to one short burst of thin slices per cycle', () => {
    const glitch = css.slice(css.indexOf('@keyframes glitch {'), css.indexOf('@keyframes blink'))
    // Hidden from 0% to 92%: the burst is the last 8% of the cycle.
    expect(glitch).toMatch(/0%,\s*92%,\s*100%\s*\{\s*clip-path:\s*inset\(100% 0 0 0\)/)
    const slices = Array.from(glitch.matchAll(/clip-path:\s*inset\((\d+)%? 0 (\d+)%? 0\)/g), (m) => 100 - Number(m[1]) - Number(m[2]))
      .filter((visible) => visible > 0)
    expect(slices).toHaveLength(4)
    // Each slice shows at most a fifth of the text's height.
    for (const visible of slices) expect(visible).toBeLessThanOrEqual(20)
  })

  it('changes a full-viewport layer only slowly or once', () => {
    const fullScreen = (selector: string) =>
      Array.from(css.matchAll(new RegExp(`${selector}[^{]*\\{[^}]*animation:\\s*([a-z-]+)[^;]*;`, 'g')), (m) => m[1])
    expect(fullScreen('\\.boot-screen')).toEqual(['boot-out'])
    expect(fullScreen('\\.crt-overlay::before')).toEqual(['beam'])
    expect(css).not.toMatch(/\.(hud-backdrop|crt-overlay)\s*\{[^}]*animation/)
    expect(css).toMatch(/animation:\s*boot-out\s+[\d.]+s\s+ease-in\s+[\d.]+s\s+forwards/)
    for (const name of ['flicker', 'strobe', 'neon-pulse']) expect(css).not.toContain(`@keyframes ${name}`)
  })
})

describe('HUD decorations on paper', () => {
  it('only switches the corner brackets and the scroll gauge on for screens', () => {
    expect(css).toMatch(/@media screen and \(min-width: 768px\) \{\s*\.hud-corner \{ display: block; \}/)
    expect(css).toMatch(/@media screen and \(min-width: 1024px\) \{\s*\.hud-gauge \{ display: block; \}/)
    expect(css).not.toMatch(/@media \(min-width: \d+px\) \{\s*\.hud-/)
  })
})

describe('contextual HUD', () => {
  it('dims the decoration and stops its motion on long-read pages, keeping the useful readouts', () => {
    expect(css).toMatch(/html\[data-hud="quiet"\] \.crt-overlay\s*\{[^}]*opacity:\s*0\.35/)
    expect(css).toMatch(/html\[data-hud="quiet"\] \.crt-overlay::before\s*\{[^}]*content:\s*none/)
    expect(css).toMatch(/html\[data-hud="quiet"\] \.cursor-glow\s*\{[^}]*display:\s*none/)
    expect(css).not.toMatch(/data-hud="quiet"\] \.(hud-status|hud-gauge)/)
    // After the motion block, so it wins over the beam rule of equal specificity.
    expect(css.indexOf('html[data-hud="quiet"] .crt-overlay::before')).toBeGreaterThan(
      css.indexOf('html:not([data-fx="off"]) .crt-overlay::before'),
    )
  })
})

describe('chamfered frame', () => {
  const bevel = css.slice(css.indexOf('@supports (corner-top-right-shape: bevel)'))

  it('draws the cut edge in the element border colour where the corner is clipped', () => {
    expect(css).toMatch(/\n\.hud-clip\s*\{[^}]*position:\s*relative;[^}]*clip-path:\s*polygon\(/)
    expect(css).toMatch(/\n\.hud-clip::before\s*\{[^}]*border-color:\s*inherit;[^}]*rotate\(45deg\);[^}]*pointer-events:\s*none/)
  })

  it('bevels the corner instead where supported, so the border, glow and focus ring follow it', () => {
    expect(bevel).toMatch(/\.hud-clip\s*\{[^}]*clip-path:\s*none;[^}]*corner-top-right-shape:\s*bevel;[^}]*overflow:\s*clip/)
    expect(bevel).toMatch(/\.hud-clip::before\s*\{[^}]*content:\s*none/)
    expect(css).toMatch(/@supports \(corner-top-right-shape: bevel\) \{\s*\.hud-clip:focus-visible\s*\{[^}]*outline-offset:\s*3px/)
  })

  it('leaves ::after free for the panel sheen', () => {
    expect(css).not.toMatch(/\.hud-clip::after/)
  })
})

describe('SkipLink', () => {
  it('links to the main content landmark', () => {
    render(<SkipLink />)
    const link = screen.getByRole('link', { name: 'Skip to content' })
    expect(link).toHaveAttribute('href', `#${MAIN_CONTENT_ID}`)
    expect(link).toHaveClass('skip-link')
  })

  it('is hidden by transform (not display) so it stays focusable, and shows on focus', () => {
    expect(css).toMatch(/\.skip-link\s*\{[^}]*transform:\s*translateY\(-200%\)/)
    expect(css).toMatch(/\.skip-link:focus\s*\{[^}]*transform:\s*translateY\(0\)/)
    expect(css).not.toMatch(/\.skip-link\s*\{[^}]*display:\s*none/)
  })
})

describe('heading order', () => {
  const project: Project = {
    id: 1, title: 'Alpha', description: 'd', longDescription: '', tags: ['t'], stack: [],
    demoUrl: 'https://example.test/demo', repoUrl: 'https://example.test/repo', imageUrl: '',
    featured: false, sortOrder: 1, createdAt: '2026-01-01',
  }
  const job: Experience = {
    id: 1, company: 'Acme', role: 'Engineer', location: '', startDate: '2024-01-01', endDate: null,
    current: true, description: 'd', highlights: [], technologies: [], sortOrder: 1,
  }

  it('project cards are h2 directly under a page h1 (the /projects page)', () => {
    render(<ProjectsGrid projects={[project]} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Alpha' })).toBeInTheDocument()
  })

  it('project cards are h3 under a section h2 (home page featured list)', () => {
    render(<ProjectsGrid projects={[project]} headingLevel={3} />)
    expect(screen.getByRole('heading', { level: 3, name: 'Alpha' })).toBeInTheDocument()
  })

  it('experience roles are h2', () => {
    render(<ExperienceTimeline items={[job]} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Engineer' })).toBeInTheDocument()
  })

  it('card links name their project and say they open a new tab; glyphs are hidden', () => {
    render(<ProjectsGrid projects={[project]} />)
    expect(screen.getByRole('link', { name: 'DEMO: Alpha (opens in a new tab)' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'REPO: Alpha (opens in a new tab)' })).toBeInTheDocument()
  })
})
