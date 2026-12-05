# 0001. Fall back to repo content when the API is down or unset

- **Status:** Accepted, 2026-11-20 (PR #33, which introduced the fallback)
- **Deciders:** the owner

## Context

Before PR #33 the Vercel frontend depended on the Railway API for every page. When the
API returned 404 the site rendered with no profile or projects and a contact form that
failed (PR #33, "Why"). The Vercel footprint was meant to stay small, and the API runs
on a different platform from the site and deploys separately.

## Decision

The public site keeps its content in `frontend/src/content/index.ts`.
`frontend/src/lib/api.ts` is the single seam. With `BACKEND_URL` set, pages read from the
API on the server. If the API is unreachable, slow (5 s limit), erroring or returns bad
JSON, the page renders from the repo content and logs a warning. Without `BACKEND_URL`
(previews and local runs) the site runs entirely from that file.

## Consequences

Good:

- The site stays up through an API outage, and a preview or local run needs no backend,
  database or credentials (README, "Quick start").
- Pages are static and re-rendered at most hourly, so the API sees about one request per
  page per hour (DEPLOYMENT.md, Vercel).

Bad:

- Content lives in two places. The Supabase rows are what production shows, and the file
  "must be kept in step with them" (DEPLOYMENT.md, "Where things stand").
- Certifications, the "In the works" list, education and research exist only in the file;
  the API has no endpoint for them.
- A stale fallback is served silently during an outage. `SeedRunner.java` still seeds an
  old placeholder persona into empty tables, so a fresh database would hold different
  content from the file (DEPLOYMENT.md, "Where things stand", and outstanding item 5).

## Alternatives considered

- **Read the API only.** This was the state before PR #33, and it left the site with no
  profile or projects when the API returned 404. The repo records this as the failure
  that motivated the change; it does not record other options.

## Links

- [PR #33](https://github.com/justcallmepratt/personal-web-app/pull/33): the rework that added the fallback
- [DEPLOYMENT.md, Where things stand](../DEPLOYMENT.md#where-things-stand)
- [README.md, Architecture](../../README.md#architecture): the dashed fallback line
- [`frontend/src/lib/api.ts`](../../frontend/src/lib/api.ts) and
  [`frontend/src/content/index.ts`](../../frontend/src/content/index.ts)
