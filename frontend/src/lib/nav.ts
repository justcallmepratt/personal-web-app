import { RESUME_PDF_PATH } from '@/lib/site'

export interface NavLink {
  href: string
  label: string
  /**
   * A path that needs a full page load: one served by another app of the
   * microfrontends group (see microfrontends.json) or a file. It renders as a
   * plain <a> rather than a client-side <Link>.
   */
  external?: boolean
}

/** The primary navigation, in menu order. */
export const navLinks: NavLink[] = [
  { href: '/',           label: 'HOME'       },
  { href: '/experience', label: 'EXPERIENCE' },
  { href: '/projects',   label: 'PROJECTS'   },
  { href: '/skills',     label: 'SKILLS'     },
  { href: '/certifications', label: 'CERTIFICATIONS' },
  { href: '/research', label: 'RESEARCH' },
  { href: '/resume',     label: 'RESUME'     },
  { href: '/contact',    label: 'CONTACT'    },
  // Owner-only: /admin sends anyone who is not signed in to its sign-in page.
  { href: '/admin',      label: 'ADMIN', external: true },
]

/** Places the command palette can reach that the menu does not list. */
export const extraDestinations: NavLink[] = [
  { href: '/projects/kafka', label: 'KAFKA LIVE DEMO' },
  { href: RESUME_PDF_PATH,   label: 'RESUME PDF', external: true },
  { href: '/credits',        label: 'CREDITS' },
]

/** Fired on `window` to open the command palette from anywhere. */
export const OPEN_PALETTE_EVENT = 'command-palette:open'

/** Case-insensitive match on every word typed, in any order. */
export function matchesQuery(label: string, query: string): boolean {
  const haystack = label.toLowerCase()
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => haystack.includes(word))
}

/** Fired on `window` to open the keyboard controls overlay from anywhere. */
export const OPEN_HELP_EVENT = 'keyboard-help:open'
