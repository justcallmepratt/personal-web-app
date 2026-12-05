import { NextResponse } from 'next/server'
import { clearedSessionCookie } from '@/lib/session'

// Sec-Fetch-Site values that mean the owner's own browser started the request:
// same-origin (the usual case), none (typed URL or bookmark). A missing header
// (old browsers, non-browser clients) is let through; a cross-site page cannot
// strip the header from a modern browser's request.
const OWN_REQUEST = new Set(['same-origin', 'none'])

/**
 * Where the inbox page sends a browser whose token the API rejected. Pages
 * cannot change cookies while rendering, so this clears the cookie and
 * continues to the login page.
 *
 * Any external page could otherwise sign the owner out by linking or
 * redirecting here, so a cross-site request is sent to the login page without
 * clearing the cookie.
 *
 * Legitimate expired-token case when the owner arrived from an external link:
 * the browser keeps `Sec-Fetch-Site: cross-site` through the whole redirect
 * chain, and the session cookie is SameSite=Strict, so it is not sent on that
 * chain at all. The inbox page then sees no cookie and goes to the login page
 * directly; if it did reach here, the request is cross-site, the cookie is left
 * alone and the owner lands on the login page, which only renders a form (it
 * never reads the cookie or redirects), so there is no redirect loop. The stale
 * cookie is cleared on the next same-origin visit, or expires on its own.
 */
export async function GET(request: Request) {
  const res = NextResponse.redirect(new URL('/admin/login?reason=expired', request.url), 303)
  const site = request.headers.get('sec-fetch-site')
  if (site === null || OWN_REQUEST.has(site)) res.cookies.set(clearedSessionCookie())
  res.headers.set('Cache-Control', 'no-store')
  return res
}
