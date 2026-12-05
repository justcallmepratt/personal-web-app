# 0002. Serve apps on one domain with Vercel microfrontends

- **Status:** Accepted, 2026-11-20 (PR #33 states the target architecture; PR #36 adds the admin app built for it)
- **Deciders:** the owner

## Context

The owner wanted the public site and an owner-only admin app on the same domain, with the
number of Vercel projects kept small (PR #33, "Why"). The admin app was built as its own
Next.js app (PR #36). Vercel Microfrontends does not support `basePath`, so PR #36
dropped the `basePath: '/admin'` that its brief asked for and kept every route under
`src/app/admin/`.

## Decision

Apps share `justcallmepratt.dev` through Vercel Microfrontends, with `frontend` as the
default application. `frontend/microfrontends.json` lists `frontend` and `admin`
(`/admin` and `/admin/:path*`); every other path is served by the public site. `admin`
is a separate Vercel project in the same group, with root directory `apps/admin`.
`apps/kafka` is not in the group. The Kafka demo runs from `frontend` at `/projects/kafka`,
and `/kafka` redirects there (308).

## Consequences

Good:

- One domain, and the browser only talks to Vercel (DEPLOYMENT.md, "Where things stand").
- Rollback is removing the app's entry from `microfrontends.json` and redeploying
  `frontend` (DEPLOYMENT.md, Microfrontends).

Bad:

- Every key under `applications` must be a project already in the group. If it is not,
  Vercel fails the `frontend` deployment; this happened in PR #101.
- No `basePath`, and no `public/` directory in the apps, because files there are not
  covered by the asset prefix.
- Moving between the public site and an app is a full page load.
- A third microfrontends project is a paid extra (Hobby and Pro include two).
- The Kafka demo exists twice (`frontend` and `apps/kafka`). If the separate project is
  ever added, a demo change has to be made in both until one is deleted.

## Alternatives considered

- **A third microfrontends project for the Athlink demo (PR #101).** Vercel failed the
  `frontend` deployment because `microfrontends.json` named an app the group did not
  contain, and a third project would be billed extra. The PR was closed on 2026-11-24 in
  favour of a separate Vercel project that is only linked from the site.
- **A separate `kafka` project in the group.** Not needed, because the demo works from
  `frontend`; it would be the third project and a paid extra. The checklist for adding
  it later is in DEPLOYMENT.md.
- **`basePath: '/admin'`.** Not supported by Vercel Microfrontends as documented on
  2026-11-20 (PR #36).

## Links

- [PR #33](https://github.com/justcallmepratt/personal-web-app/pull/33), [PR #36](https://github.com/justcallmepratt/personal-web-app/pull/36), [PR #101](https://github.com/justcallmepratt/personal-web-app/pull/101) (closed)
- [DEPLOYMENT.md, Microfrontends](../DEPLOYMENT.md#microfrontends-kafka-and-admin)
- [DEPLOYMENT.md, Athlink demo](../DEPLOYMENT.md#athlink-demo)
- [DEPLOYMENT.md, Turn on admin](../DEPLOYMENT.md#turn-on-admin)
- [`frontend/microfrontends.json`](../../frontend/microfrontends.json) and
  [`frontend/next.config.ts`](../../frontend/next.config.ts)
