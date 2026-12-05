# Deployment

How the site is built, deployed and configured, and what is still outstanding. Written as
the current state; production facts carry the date they were checked. The roadmap and research notes this page used to link moved to Notion; see
"Planning docs" in the [README](../README.md#planning-docs). This replaces the earlier `REMAINING_WORK.md`, `DEPLOYMENT_OPTIONS.md` and
`docs/MIGRATION_TO_GITHUB_PAGES.md` (see git history).

## Where things stand

| Part | Where | State |
|---|---|---|
| Public site (`frontend/`) | Vercel project `frontend`, root directory `frontend`, <https://justcallmepratt.dev> (`www` redirects to it) | Live. Profile, projects and experience come from the API; the rest, and the fallback, from `frontend/src/content/index.ts` (below). The two research PDFs are static files in `frontend/public/research/`. |
| API (`backend/`) | Railway project `kafka-demo`, service `personal-web-app-api` | Deployed and healthy at `https://personal-web-app-api-production.up.railway.app`. **Used by the production site** (`BACKEND_URL`); previews have no `BACKEND_URL` and use the repo content. |
| API custom domain `api.justcallmepratt.dev` | Railway + Vercel DNS | Not attached ([item 4](#outstanding-work)). |
| Kafka demo | Site page `/projects/kafka`, relaying to Railway service `kafka-demo-api` | Live. This is the demo's only home; `/kafka` and everything under it redirect here (308, from `frontend`). |
| `apps/kafka` | Nothing | Built and tested in CI, **not deployed** (no `kafka` project; the microfrontends group holds only `frontend` and `admin`). Optional: [checklist](#if-you-want-the-separate-kafka-project-later). |
| `apps/admin` (`/admin`) | Vercel project `admin`, served at `justcallmepratt.dev/admin` through the microfrontends group | Deployed. Sign-in was not working on 2026-11-23 (the owner's password did not match the hash on Railway): [item 2](#outstanding-work). |
| Athlink demo | Its own repo [`justcallmepratt/Athllinkmvp-DEMO`](https://github.com/justcallmepratt/Athllinkmvp-DEMO) and its own Vercel project, <https://athllinkmvp-demo.vercel.app/> | Live, sample data only. Not part of this repo or the microfrontends group; the Athlink project card links to it. See [Athlink demo](#athlink-demo). |
| Database | Supabase Postgres | Used by the API (session pooler) and by the Kafka demo (`kafka_demo` schema). Schema applied by hand from `supabase/`; Flyway has never run there ([Schema and migrations](#schema-and-migrations)). |

```
                       justcallmepratt.dev (Vercel)
  browser ───────────▶ ┌──────────────────────────────────────────┐
                       │ frontend  (frontend/)   public pages      │
                       │   /kafka/* redirects to /projects/kafka   │
                       │ admin     (apps/admin)  /admin/*          │
                       └───────────────┬──────────────────────────┘
                                       │ server-side only
                                       ▼
        BACKEND_URL ─▶ Railway: personal-web-app-api ─▶ Supabase Postgres
        KAFKA_DEMO_URL ▶ Railway: kafka-demo-api ─▶ kafka broker + Supabase
```

- **The browser only talks to Vercel.** Pages fetch content from the API on the server;
  the contact form posts to the site's own `/api/contact`, which relays to the API. No CORS
  and no API URL in the client bundle.
- **Content lives in two places.** The Supabase rows (the owner's real profile, four
  projects, three roles) are what production shows.
  [`frontend/src/content/index.ts`](../frontend/src/content/index.ts) is the fallback and
  must be kept in step with them; certifications and the "In the works" list exist only
  there (the API has no endpoint for them).
- **The site survives a backend outage.** If the API is unreachable, slow (5 s limit) or
  erroring, pages render from `content/index.ts` and a warning is logged. Without
  `BACKEND_URL` (previews, local) the site runs entirely from that file.
- **`SeedRunner` is stale.** [`SeedRunner.java`](../backend/src/main/java/com/resume/SeedRunner.java)
  still seeds the old placeholder persona into *empty* tables (dev and docker profiles).
  The database was loaded with the real content separately, so production is unaffected,
  but a fresh database would get placeholder content. (On the `docker` profile it runs
  at every start but does nothing while the tables are filled.)

## Outstanding work

One list, in order. Nothing done is on it; what is done is in the Roadmap page in Notion
([Planning docs](../README.md#planning-docs)), which is no longer kept current. Items
that describe production are checks: this repository cannot show the live state.

1. **Check the GitHub environments of the deleted Vercel projects.** The unused Vercel
   projects `personal-web-app` and `backend` were removed (2026-11-23). If the GitHub
   environments they created (`… – backend`, `… – personal-web-app`) are still listed
   under the repository's Environments, delete them.
2. **Reset the admin password** ([Turn on admin](#turn-on-admin), step 3). A hash is set on
   Railway, but the owner's password did not match it on 2026-11-23. Make a new hash,
   set it, and sign in typing the password by hand (browser autofill may hold an older
   one).
3. **Turn on contact email** ([steps](#turn-on-contact-email)). The API stores each
   message but sends no email until `MAIL_USER` and `MAIL_PASS` are set on the Railway
   service; the Vercel variables serve the SMTP fallback and the `mailto:` link.
4. **Attach `api.justcallmepratt.dev`:** add it as a custom domain on the Railway
   service, create the CNAME Railway shows in the Vercel DNS zone, then change
   `BACKEND_URL` on Vercel to `https://api.justcallmepratt.dev` and redeploy. Set
   `CORS_ORIGIN` on Railway to `https://justcallmepratt.dev`.
5. **Fix stale content about the API itself.** The Supabase `projects` row for
   `justcallmepratt.dev` may still say the API is "built and tested in CI but not deployed
   yet" (the content file in the repo is already correct); check the live site and edit
   the row if so. `SeedRunner.java` is also still stale (see above).
6. **Security follow-ups** are tracked in [SECURITY_REVIEW.md](SECURITY_REVIEW.md) and the
   open-items table in [README.md](README.md#open-items) (Swagger #5, Content-Security-Policy
   #4, contact rate limit #3). Only the two CodeQL alerts to dismiss are not in the repo:
   they are listed under "Security follow-ups" in the
   [Roadmap page](https://app.notion.com/p/4225bf59b8cc81c2a80cd113cd9d99d8) in Notion.
7. **Product work, not operations:** Vercel Web Analytics (decided, not
   added); turning on the weekly market research (built, off:
   [steps](#turn-on-market-research)); the monorepo move (later);
   and an optional separate `kafka` project. See the [Roadmap page](https://app.notion.com/p/4225bf59b8cc81c2a80cd113cd9d99d8).

To verify the database against the migrations, see [Schema and migrations](#schema-and-migrations).

## Vercel

Every push to `main` deploys production and every PR gets a preview; CI does not deploy.

- **Project `frontend`:** root directory `frontend`; `justcallmepratt.dev` attached,
  `www.justcallmepratt.dev` redirects to it (308). The original
  `frontend-liard-theta-28.vercel.app` address still works.
- **`NEXT_PUBLIC_SITE_URL`** is `https://justcallmepratt.dev` (canonical URLs, Open Graph,
  sitemap). `NEXT_PUBLIC_API_URL` is not read by any code; delete it if it is still there.
- **Builds are skipped when nothing changed.** Each project's `vercel.json` sets an
  `ignoreCommand` that exits 0 (skip) when nothing under that project's root directory
  changed since its last deployment (`VERCEL_GIT_PREVIOUS_SHA`), and for any
  `dependabot/*` branch, whose previews CI already covers. So backend-only, docs-only
  and other-app pushes cost no build. When Vercel sets no previous SHA (a branch's
  first deployment) the project always builds: comparing with only the last commit
  would skip a first push whose last commit touched docs but whose earlier commits
  changed the app. If the previous SHA is missing from Vercel's shallow clone,
  `git diff` fails and the project builds too. Both fall on the safe side. To force a
  build, redeploy from the dashboard.
- **Spend ceiling is set** under Billing → Spend Management (dashboard, not in the repo).
- **Footprint:** two projects in this repository's team, `frontend` and `admin`, none for
  services. A separate `kafka` project is optional and not planned. The Athlink demo is a
  third project, deployed from its own repository.
  Pages are static and re-rendered at most hourly (`REVALIDATE_SECONDS` in
  `frontend/src/lib/api.ts`), so the API sees about one request per page per hour. The
  functions are `POST /api/contact` (25 s max; bodies over 16 KB rejected before reading;
  relay 4 s, MX lookup 2 s, SMTP 10 s) and the two Kafka relay routes.
- **How the resume PDF stays current:** `/resume.pdf` is never a file in the repo. It is
  a `GET` route handler (`frontend/src/app/resume.pdf/route.ts`) marked
  `dynamic = 'force-static'` with `revalidate = 3600`, so it behaves exactly like a
  page: rendered once at build time, served from Vercel's cache, and re-rendered in
  the background at most once an hour, when it reads the content API again. A content
  change in the API therefore reaches the PDF within about an hour with no deploy; a
  change to `frontend/src/content/index.ts` reaches it with the deploy that push
  triggers. No visitor request runs the generator, and nothing needs a headless
  browser: the PDF is written by the code in `frontend/src/lib/pdf/` and
  `lib/resumePdf.ts`, with no added dependency. To force a refresh sooner, redeploy.

### Environment variables for `frontend`

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | yes | Canonical URL for metadata and Open Graph. Read at build time. |
| `NEXT_PUBLIC_SITE_NAME` | no | Site title |
| `BACKEND_URL` | for live data | Base URL of the API. Server-only. Production only: set to the Railway address; previews do not have it. |
| `KAFKA_DEMO_URL`, `KAFKA_DEMO_TOKEN` | for the Kafka demo | Base URL of `kafka-demo-api`, and the secret matching its `DEMO_API_TOKEN` (sent as `X-Demo-Token`). Server-only; the URL is read at build and request time. |
| `MAIL_USER`, `MAIL_PASS` | for contact email | SMTP login for the direct path and the fallback. For Gmail, `MAIL_PASS` is an app password. Server-only. |
| `MAIL_HOST`, `MAIL_PORT` | no | Default `smtp.gmail.com` and 587 (465 uses TLS) |
| `CONTACT_NOTIFY_TO` | no | Recipient; defaults to `MAIL_USER` |
| `NEXT_PUBLIC_CONTACT_EMAIL` | recommended | Public address for the `mailto:` link in the form's error state and the "email me directly" line. Unset means no link. Read at build time. |
| `CONTACT_RATE_LIMIT_MAX`, `CONTACT_RATE_LIMIT_WINDOW` | no | Direct-SMTP path limit (default 3 per 3600 s, per instance, best effort) |
| `GITHUB_USERNAME`, `GITHUB_TOKEN` | no | The home page's GitHub activity section makes one request an hour (60/hour per IP unauthenticated). `GITHUB_USERNAME` overrides the default account (`DEFAULT_GITHUB_USERNAME` in `frontend/src/lib/github.ts`); a read-only token only raises the limit. |

Variable changes apply only to new deployments: redeploy after editing.

### Microfrontends: `kafka` and `admin`

`apps/kafka` and `apps/admin` are separate Next.js apps built to be served on the main
domain through Vercel Microfrontends, with `frontend` as the default application. The
group exists and holds `frontend` and `admin`; `kafka` is optional (see the end of this
section). In the repository:

- `frontend/next.config.ts` wraps its config in `withMicrofrontends`, and
  `frontend/microfrontends.json` lists `frontend` and `admin` (`/admin` and
  `/admin/:path*`); every other path is served by the public site.
- **Every key under `applications` must be a Vercel project already in the group.** If
  it names one the group does not contain, Vercel fails the `frontend` deployment (this
  is what happened in PR #101, see [Athlink demo](#athlink-demo)). Add the project to the
  group first, then the entry.
- `/kafka`, `/kafka/` and `/kafka/<anything>` are redirected by `frontend` to
  `/projects/kafka` (308; `frontend/src/lib/redirects.ts`, tested in
  `src/test/lib/redirects.test.ts`). The two addresses the micro-frontend would have
  served, `/kafka/api/produce` and `/kafka/api/messages`, redirect to the live relay
  routes `/api/kafka/produce` and `/api/kafka/messages`, method and query string kept.
- Both apps build standalone when no group exists (the build logs "no microfrontends.json
  found; building as a standalone app"; that is expected).
- Both apps put every route under `src/app/kafka/` or `src/app/admin/` and set no
  `basePath`, which Vercel Microfrontends does not support. Neither has a `public/`
  directory: files there are not covered by the asset prefix.

`admin` is deployed this way; [Turn on admin](#turn-on-admin) records how, for a
rebuild. Moving between the public site and an app is a full page load. **Rollback:**
remove the app's entry from `microfrontends.json` and redeploy `frontend`.

#### If you want the separate `kafka` project later

Not needed: the demo works from `frontend` at `/projects/kafka`. **Cost:** Hobby and Pro
include two microfrontends projects (`frontend` and `admin`); `kafka` would be the third,
which is a paid extra (on Pro, routing is also $2 per million routed requests). Confirm
the current price in the Vercel dashboard before starting. Then, in this order:

1. Create a Vercel project from this repository **in the same team as `frontend`**,
   named exactly `kafka`, root directory `apps/kafka`.
2. Set `KAFKA_DEMO_URL` and `KAFKA_DEMO_TOKEN` on it (Production and Preview), with the
   same values as on `frontend`. Check `https://<project>.vercel.app/kafka` sends a
   record. Do not attach domains.
3. Add `kafka` to the microfrontends group that has `frontend` as its default application
   (create the group if `admin` has not been done yet).
4. In `frontend`: restore the routing entry in `microfrontends.json`,

   ```json
   "kafka": { "routing": [{ "paths": ["/kafka", "/kafka/:path*"] }] }
   ```

   remove `kafkaRedirects` from `src/lib/redirects.ts` and update
   `src/test/lib/redirects.test.ts`, then deploy `frontend`.
5. Redeploy `kafka` so its assets get their own prefix.
6. Check `https://justcallmepratt.dev/kafka` sends a record.

Two cautions. The `/kafka` redirect is permanent (308), and browsers remember those:
someone who visited `/kafka` before the switch may keep landing on `/projects/kafka`
until their cache clears. So keep `/projects/kafka` working after the switch and **never
redirect `/projects/kafka` to `/kafka`** (a cached browser would loop). And once both
copies are live there are two demos to maintain; until one is deleted, a demo change
must be made in both `frontend` and `apps/kafka`.

## Railway: the API

Service `personal-web-app-api` in the Railway project `kafka-demo` (the same project that
holds the Kafka demo services), created from this GitHub repository with root directory
`backend`. Railway rebuilds on every push to `main`; no CI job or deploy hook is involved.

- **Build and health check** are managed by Railway Infrastructure as Code, in
  [`.railway/railway.ts`](../.railway/railway.ts): Dockerfile build (Maven, then Amazon
  Corretto 21), redeploy only on changes under `backend/`, health check `/actuator/health`
  (60 s). Variables stay unmanaged: they live on the service, never in the file.
  - **To change a setting:** edit `.railway/railway.ts`, then `railway config plan` and
    `railway config apply` from the repository root, linked to `kafka-demo` /
    `personal-web-app-api` / `production`. Both need Railway's SDK
    (`npm install railway`, not committed: the repository has no root `package.json`).
    Railway doesn't read `.railway/` on deploy; a change takes effect only when applied.
  - **Restart policy** (on failure, 3 retries) has no field in the IaC format, so it is set
    in the dashboard (service → Settings → Deploy).
  - **Known quirk:** `plan` keeps showing `build.builder ("DOCKERFILE" → "dockerfile")`.
    That is a difference of letter case between Railway and the CLI, not a real change.
  - **History:** until 2026-12-05 these settings came from `backend/railway.toml`
    (Config as Code, which Railway stops reading on 2027-01-01). The service had no explicit
    config-file path, so `railway config migrate cutover` had nothing to switch; the
    settings were applied with `railway config apply` (plan: 0 to add, 2 to change,
    0 to destroy), and the file was then deleted.
  - The service answers 200 at
  `https://personal-web-app-api-production.up.railway.app/actuator/health`.
- **Database:** the existing Supabase project, through the **session pooler** (port 5432),
  not the direct `db.<ref>.supabase.co` host, which is IPv6-only on the free plan. How the
  schema gets there: [Schema and migrations](#schema-and-migrations).
- **The database variables are references** to the same variables on the Railway service
  `kafka-demo-api`, not copies. Changing or removing them there changes this service
  too.
- **Which variables are set** on the service is not visible from this repository. As
  reported by the owner on 2026-11-20: `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`,
  `SPRING_DATASOURCE_PASSWORD` (references) and `JWT_SECRET`; `ADMIN_USERNAME` is
  `psachan` (the code default is `admin`). Check `SPRING_PROFILES_ACTIVE`, `DB_POOL_SIZE`
  and `CORS_ORIGIN` in the dashboard; the service is healthy, so the profile and
  datasource are right. Without `ADMIN_PASSWORD_HASH` admin sign-in answers 503 "Admin
  not configured"; without `MAIL_*` contact messages are stored but no email is sent;
  the market research stays off ([Turn on market research](#turn-on-market-research)).

| Variable | Value |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `docker` |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://<pooler-host>:5432/postgres?sslmode=require` |
| `SPRING_DATASOURCE_USERNAME` | pooler username, `postgres.<project-ref>` |
| `SPRING_DATASOURCE_PASSWORD` | the Supabase database password |
| `DB_POOL_SIZE` | `5` (the pooler caps connections on the free plan) |
| `JWT_SECRET` | `openssl rand -base64 32` |
| `ADMIN_PASSWORD_HASH` | bcrypt hash of the admin password ([how to make it](#turn-on-admin)) |
| `ADMIN_USERNAME` | admin username (default `admin`; `psachan` in production). The sign-in rate limit needs no variable |
| `ADMIN_LOGIN_MAX_ATTEMPTS`, `ADMIN_LOGIN_MAX_ATTEMPTS_OVERALL`, `ADMIN_LOGIN_WINDOW_SECONDS` | optional sign-in rate limit; defaults 5 per client address, 30 overall, 900 s |
| `MAIL_USER`, `MAIL_PASS` (and `MAIL_HOST`, `MAIL_PORT`) | SMTP credentials for notifications |
| `CORS_ORIGIN` | `https://justcallmepratt.dev` (only matters for browser calls; the site calls the API server-side) |
| `MARKET_RESEARCH_ENABLED`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | the weekly market research is off until all three are set ([turn it on](#turn-on-market-research)) |
| `FLYWAY_ENABLED` | `true` turns Flyway on; unset means off ([Schema and migrations](#schema-and-migrations)) |

Free Supabase projects pause after about a week without database activity; hourly page re-renders keep it
active once the site uses the API. The Railway token is only needed for CLI or API
automation; never commit it (`gh secret set RAILWAY_TOKEN` if a workflow ever needs it).

## Contact delivery

`POST /api/contact` on the site tries these in order:

1. **Relay** to the API when `BACKEND_URL` is set (production). The API stores the message;
   it emails a notification only if mail variables are set on the Railway service. A
   definite answer (2xx, or a 4xx such as validation or rate limit) is returned to the
   visitor as is.
2. **Direct SMTP** (`nodemailer`, `MAIL_*`) when there is no `BACKEND_URL`, or the relay
   failed: unreachable, no answer within 4 s, a 5xx, or a non-JSON reply. The site then
   applies its own rate limit and email-domain checks and logs a warning.
3. **Undeliverable** when neither path can deliver (503 with no mail configured, 502 if
   SMTP rejects or hangs). The error state then shows a `mailto:` link, and the contact
   page always shows "Or email me directly", when `NEXT_PUBLIC_CONTACT_EMAIL` is set. No
   address is hard-coded in the repository.

Each outcome writes one JSON line to the function logs (Vercel → project → Logs, filter
`"event":"contact"`): `relayed`, `sent-smtp`, `fell-back`, `undeliverable`. Lines carry
status codes, reasons and a masked sender; never the message, subject, name or a full
address.

### Turn on contact email

In Vercel → `frontend` → Settings → Environment Variables, Production (and Preview if
previews should send):

1. `MAIL_USER`: the sending mailbox. `MAIL_PASS`: for Gmail, an **app password** (Google
   Account → Security → 2-Step Verification → App passwords), never the account password.
2. Optional `CONTACT_NOTIFY_TO` if messages should go somewhere other than `MAIL_USER`;
   `MAIL_HOST` and `MAIL_PORT` only for a provider other than Gmail.
3. `NEXT_PUBLIC_CONTACT_EMAIL`: the public address for the direct-email link.
4. Redeploy, then send a test message from <https://justcallmepratt.dev/contact> with an
   address that is not yours and confirm it arrives (check spam once). If the form shows
   an error, read the `"event":"contact"` log lines. Real delivery has not been tested.

Also set `MAIL_*` on the Railway service so the API emails notifications for relayed
messages; the Vercel variables then serve as the fallback.

## Schema and migrations

The API runs Hibernate with `ddl-auto: validate`, so **it does not start if a table or
column it maps is missing**, and Railway deploys `main` on every push. Schema changes are
therefore applied to the Supabase database by hand **before** the pull request that needs
them is merged: Supabase dashboard → SQL editor → paste the script from
[`supabase/migrations/`](../supabase/migrations/) → Run. A new database is built from
[`supabase/init.sql`](../supabase/init.sql) instead. Keep the two in step. The dated
scripts are written to be run again without effect.

**State of the live database, checked 2026-12-05:**

- **Flyway has never run in production.** There is no `flyway_schema_history` table. The
  schema was applied by hand, per [MIGRATIONS_PLAN.md](MIGRATIONS_PLAN.md).
- Flyway is in the API but **off**: `spring.flyway.enabled` is `${FLYWAY_ENABLED:false}`
  in `backend/src/main/resources/application.yml`. With `FLYWAY_ENABLED=true` it
  uses `db/migration` with `baseline-on-migrate` and baseline version 1: on an existing
  database it records `V1__baseline.sql` as applied and runs nothing, on an empty one it
  runs V1. Switching it on is the owner's step 3 in the plan; until then nothing records
  which scripts have run, so use the checks below.
- All five scripts in the table below are applied: the other four were checked with
  their queries on 2026-12-05 (the MinuteBoard one by a read-only count), and `2026-12-05_revoke_api_roles.sql` was run that day.

| Script | What it does | Check (answer when applied) |
|---|---|---|
| `2026-11-21_content_suggestions.sql` | Creates `content_suggestions`, its two indexes and row level security (suggest-and-approve feature) | `select count(*) from content_suggestions;` answers a number, not an error |
| `2026-11-21_market_research.sql` | Creates `market_research_runs`, `market_role_totals`, `market_skill_counts` and turns on RLS. Re-run it if an earlier version was applied: it brings that up to date (adds the per-role column and table) | `select count(*) from market_role_totals;` answers a number, not an error |
| `2026-12-05_revoke_api_roles.sql` | Takes every privilege on `public` away from `anon` and `authenticated` (Supabase grants them all by default; RLS was the only barrier), revokes `EXECUTE` on `public` functions from `PUBLIC`, and makes future tables, sequences and functions grant them nothing. The API connects as the owner and is unaffected. Run as `postgres` | `select count(*) from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated');` answers `0` |
| `2026-12-05_fintech_projects.sql` | Adds the two fintech projects to `projects` and shifts `sort_order`; refuses to run twice (one transaction) | `select title from projects where title in ('Ledger + Payments Core', 'Real-Time Fraud Scoring');` lists both |
| `2026-12-05_minuteboard_to_planned.sql` | Data change, not a schema change: deletes the `MinuteBoard` row from `projects` (the idea moved to "In the works" in `frontend/src/content/index.ts`) and closes the gap in `sort_order`; refuses to run unless exactly one such row exists (one transaction). `supabase/init.sql` inserts no rows, so it never creates that row; on a new database run the script only if the `projects` rows you load still include `MinuteBoard` | `select count(*) from projects where title = 'MinuteBoard';` answers `0` |

Nothing in the database records which scripts have run, so on any other database run the
checks. On a **new or restored** database: load `init.sql`, then run the scripts that are newer than the dump, and run
`2026-12-05_revoke_api_roles.sql` last.

If a pull request is merged before its script has run, the new deployment fails at
startup with a schema-validation error naming the table (`content_suggestions`,
`market_research_runs`). Run the script, then redeploy the service from the Railway
dashboard; do not rely on the health check keeping the old deployment serving.

## Content suggestions

The suggest-and-approve feature (merged in #86) stores its queue in `content_suggestions`;
the script and its check are in [Schema and migrations](#schema-and-migrations), and run
before the pull request that needs them merges. With the table in place `/actuator/health`
answers 200 and `/admin/suggestions` opens. What a suggestion is, how accept and reject
work, and what stays unchanged (the `frontend/src/content/index.ts` fallback): [CODEBASE_STRUCTURE.md](CODEBASE_STRUCTURE.md#content-suggestions-suggest-and-approve).

- Rolling back: reverting the code is safe with the table left in place. To undo one
  accepted change, make and accept a suggestion that puts the old value back (the
  history view shows what it was).

## Market research

The weekly market research (merged in #86) needs `content_suggestions` and its own three
tables ([Schema and migrations](#schema-and-migrations)). With the tables in place the API
starts with the job **off**. Reverting the code is safe with the tables left in place. How
the job works (roles, schedule, what is stored, when it suggests):
[CODEBASE_STRUCTURE.md](CODEBASE_STRUCTURE.md#market-research-weekly-suggestions-only).

### Turn on market research

All on the Railway service `personal-web-app-api` → Variables. No key is in the
repository, and none should ever be.

1. **Get the API keys.** Register at <https://developer.adzuna.com/signup> (free, no
   payment details) and create an application; the dashboard shows an *application id*
   and an *application key*. While there, **read the rate limits shown in your account**:
   Adzuna publishes no numbers, and this job makes about 126 requests in one weekly run
   (one per company and target role),
   at most one every 3 seconds (see [limits](#what-it-does-and-the-limits-of-the-data)).
2. **Set three variables:** `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` and
   `MARKET_RESEARCH_ENABLED=true`. Railway redeploys. The startup log now says
   `Market research is enabled: schedule '0 0 6 * * MON' (UTC)`. With any of the three
   missing the job stays off and the log says so once, for example
   `Market research is disabled: MARKET_RESEARCH_ENABLED is not true`.
3. **Keep the service always on.** The schedule lives inside the API process, so
   Railway's serverless / app-sleeping option must stay off for this service
   (section 2.4 of the [Research notes](https://app.notion.com/p/4225bf59b8cc813c91bdcc6d5fca7af4) in Notion).
4. **Run it once by hand** instead of waiting for Monday (needs [admin](#turn-on-admin)
   switched on, for the token): `POST /api/admin/market-research/run` with the admin
   `Authorization: Bearer …` header answers 202 and runs in the background (six to
   seven minutes). `GET /api/admin/market-research/latest` then shows the week's counts. There
   is no page for this in the admin app; Swagger UI on the API has both calls.
5. **Read the first run's log.** It lists the companies for which no listing was counted
   (`no listing counted for N of M companies: …`). That usually means the `searchName`
   or `aliases` for that company in the allow-list do not match what Adzuna calls it:
   they were written from Fortune's and FINRA's names and **have not been checked
   against Adzuna**. Fix them in the allow-list and merge.
6. **Decide the suggestions** at `/admin/suggestions`. Each has source `market-research`
   and a reason giving the numbers. Accept only skills you really have experience with;
   reject the rest. A rejected skill is never proposed again.

| Variable | Value |
|---|---|
| `MARKET_RESEARCH_ENABLED` | `true` to switch the job on (default off) |
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | from the Adzuna developer dashboard; both required |
| `MARKET_RESEARCH_CRON` | optional; Spring cron in UTC, default `0 0 6 * * MON` (Mondays 06:00). A value that is not a cron expression falls back to the default with a warning |
| `MARKET_RESEARCH_MIN_LISTINGS` | optional; default `30`, per role. A role with fewer listings examined in a week produces no suggestion |
| `MARKET_RESEARCH_MIN_SHARE_PERCENT` | optional; default `20`. A skill must be mentioned in at least this share of a role's listings (and in at least 5) |
| `MARKET_RESEARCH_MAX_SUGGESTIONS` | optional; default `3` per run, `0` for none. Never more than 5 from market research waiting at once |

To switch it off again, remove `MARKET_RESEARCH_ENABLED` (or set it to `false`). Stored
summaries and suggestions stay.

### What it does, and the limits of the data

- **How it works** (target roles, the weekly run, the counts it stores, what a suggestion
  can be and when it is made) is in
  [CODEBASE_STRUCTURE.md](CODEBASE_STRUCTURE.md#market-research-weekly-suggestions-only).
  The title variants and companies that count are the reviewed data files
  [below](#the-target-roles-the-allow-list-and-the-skills-dictionary).
- **Failures and reruns.** A manual call with `?force=true` fetches again and replaces that
  week. A failed run stores no counts and leaves earlier summaries as they were; nothing
  retries it until the next scheduled run or a manual call. Each case is in
  [Edge cases](#edge-cases-and-what-happens).
- **Accepting one suggestion supersedes the others still pending** for the tech stack
  (the suggestions queue does that for any field: they were made against the old list).
  Trigger a run, or wait for the next one, and the remaining skills are proposed again
  against the new list.

Limits to keep in mind when reading the numbers:

- Adzuna returns only the first **500 characters** of a description, so counts are
  undercounts and favour skills named in titles and opening lines.
- **Forward deployed engineer listings will be few.** The role is rare at these firms,
  and a role needs 30 listings in a week before it produces any suggestion (the two
  roles are never added together). Expect its counts to be recorded and visible in the
  summary while producing no suggestions; lower `MARKET_RESEARCH_MIN_LISTINGS` only if
  you accept acting on a small sample (it applies to both roles).
- At most **50 listings per company and role**, from the last 30 days, in the US (the
  developer search is limited to Adzuna's IT category; the forward deployed search is the
  exact phrase "forward deployed" in any category); consecutive weeks overlap, so week-to-week changes are small by construction.
- The skill list is a fixed dictionary; a technology that is not in it is never counted.
- Adzuna's **rate limits and its matching of the `company` filter are not documented**,
  and none of this has been run against the real API (no key was available). Expect to
  adjust search names after the first run.
- Adzuna's terms allow personal research and job search; anything published must credit
  Adzuna. Nothing here is published, so keep it that way or add the credit
  ("Adzuna jobs API" in the [Research notes](https://app.notion.com/p/4225bf59b8cc813c91bdcc6d5fca7af4) in Notion).

### The target roles, the allow-list and the skills dictionary

All three are data files in the repository, read at startup; change them with a pull
request.

- **[`backend/src/main/resources/market/roles.json`](../backend/src/main/resources/market/roles.json)**:
  the target roles. Each has an `id` (stored with the counts; do not change it once runs
  exist), a `name` (how it is written in a suggestion's reason), the `titles` that count,
  and the `search` sent to Adzuna. Today: **software developer** and **forward deployed
  engineer**, each with its title variants listed in the file. A title counts when it contains a
  variant as whole words, so "Senior Software Engineer II" counts and "Software
  Engineering Manager" does not. To add a variant, add a line to `titles`. Each role costs one request per company a week.

- **[`backend/src/main/resources/market/allow-list.json`](../backend/src/main/resources/market/allow-list.json)**:
  the companies that count. The rule (yours, 2026-11-21): on the current Fortune 500
  **and** is, or owns, a FINRA member broker-dealer. Compiled 2026-11-21 from the 2026
  Fortune 500 and FINRA BrokerCheck: 63 companies count, each with its rank, the
  broker-dealer's name and CRD number, a BrokerCheck link and the ownership chain. 56
  more are listed with `"included": false` and the reason (no FINRA member found, not on
  the list, or not confirmed). To change it: edit the entry. A company is used only when
  `included` is `true` **and** it has a rank from 1 to 500, a FINRA firm with a CRD
  number and at least one alias, so a half-finished edit can only shrink the list.
  `aliases` are matched as whole words inside a listing's employer name; keep them
  specific (`aliasesLeftOut` records the short names deliberately not used, such as
  "chase" or "citizens"). Review the list when a new Fortune 500 comes out and update
  `compiledOn`. **Two decisions are yours:** CBRE Group and Jones Lang LaSalle meet both
  tests but are real-estate companies, so they are switched off; and companies outside
  Fortune's Financials sector were not screened.
- **[`backend/src/main/resources/market/skills.json`](../backend/src/main/resources/market/skills.json)**:
  the skills looked for, with other spellings. The `name` is exactly what would be added
  to your tech stack, so write it the way you want it shown. Ambiguous words (Go, R, C)
  are left out on purpose.

If any of the three files cannot be read, the job stays off and says so in the log; the
API still starts.

## Turn on admin

`apps/admin` is sign-in, the contact-message inbox and the content-suggestion queue:
`/admin` (inbox), `/admin/login`, `/admin/suggestions` and handlers under `/admin/api/*`.
The Vercel project `admin` exists, is in the microfrontends group, and
`frontend/microfrontends.json` routes `/admin` to it (steps 1, 2 and 5). Step 3 needs
redoing ([item 2](#outstanding-work)): on 2026-11-23 the owner's password did not match
the hash on Railway. Only the owner can do these steps. They are kept in order, for a
rebuild.

1. **Create the Vercel project.** Vercel dashboard → Add New → Project → import
   `justcallmepratt/personal-web-app`, in the **same team as `frontend`**.
   - Project name: `admin` (step 5 needs exactly this name).
   - Root directory: `apps/admin`. Leave framework, build and install settings alone;
     `apps/admin/vercel.json` sets them.
   - Environment variable, for Production: `BACKEND_URL` =
     `https://personal-web-app-api-production.up.railway.app` (no trailing path). It is
     the only variable the app reads. Do not attach a domain.
2. **Deploy and open `https://<the project's production address>.vercel.app/admin/login`.**
   The app works on its own address; it does not need the microfrontends group. Submit
   anything once: the form must say "Admin sign-in is not switched on yet". That proves
   the app reaches the API. ("This app has no API configured" means `BACKEND_URL` is
   missing; set it and redeploy.)
3. **Set `ADMIN_PASSWORD_HASH` on Railway.** Pick a long random password and keep it in
   a password manager. In a terminal on your own machine run:

   ```bash
   htpasswd -nBC 12 psachan
   ```

   It asks for the password twice (nothing is echoed or saved in shell history) and
   prints `psachan:$2y$12$…`. The hash is everything **after the colon**. Paste it as
   `ADMIN_PASSWORD_HASH` on the Railway service `personal-web-app-api` (Variables) and
   let the service redeploy. Put the hash nowhere else: not in the repository, a `.env`
   file, Vercel, a chat or an issue. `ADMIN_USERNAME` is already `psachan`.
4. **Sign in** at `/admin/login` as `psachan` with that password. The inbox should list
   the stored contact messages; mark one read and back to check writes work.
5. **Optional: serve it at `justcallmepratt.dev/admin`.** Needs the microfrontends group
   ([Microfrontends](#microfrontends-kafka-and-admin)) with `frontend` as the default
   application. Add the `admin` project to the group, then add this entry under
   `applications` in `frontend/microfrontends.json`, after `frontend`, and deploy `frontend`:

   ```json
   "admin": {
     "routing": [{ "paths": ["/admin", "/admin/:path*"] }]
   }
   ```

   Then redeploy `admin` so its assets get their own prefix, and check
   `https://justcallmepratt.dev/admin/login`. Sign in again there: the session cookie
   belongs to one address. To undo, remove the entry and redeploy `frontend`.

**Cost.** A project on the `*.vercel.app` address costs nothing extra. Step 5 fits the
plan's two microfrontends projects (`frontend` and `admin`); see the note under
[the Kafka checklist](#if-you-want-the-separate-kafka-project-later) and confirm Vercel's
current pricing before doing it.

**Sign-in limits (API, since PR #73).** After 5 failed sign-ins from one address, or 30
from everyone, within 15 minutes, the API answers 429 with `Retry-After` and the form
says "Too many sign-in attempts … try again in about 15 minutes" and locks until then.
The API sees the admin app's Vercel address, not yours, so failed attempts by anyone
count against the same limit: a stranger guessing passwords can lock sign-in for up to
15 minutes. Waiting is the only fix; a correct sign-in is refused too while it lasts.

### How the app behaves

- **The browser only talks to this app.** The handlers call the API server-side with
  `BACKEND_URL`; the API address never reaches the browser. The API's JWT is kept in an
  `httpOnly`, `secure`, `sameSite=strict` cookie scoped to `/admin`; it expires with the
  token (24 h, `jwt.expiry-ms` in the backend).
- Every API call has an 8 s timeout and every browser request to the app a 15 s one; the
  login handler refuses bodies over 4 KB; nothing is cached.
- The form asks for a username and a password; neither is built into the app.

| Situation | What the owner sees |
|---|---|
| `BACKEND_URL` not set | Login and inbox say no API is configured (503) |
| `ADMIN_PASSWORD_HASH` not set on the API (503 "Admin not configured") | "Admin sign-in is not switched on yet … This is not a wrong password." |
| Wrong username or password (401) | "Wrong username or password." |
| Too many failed sign-ins (429) | "Too many sign-in attempts", the wait from `Retry-After` (15 minutes if absent, capped at an hour), button locked until then. The app also stops forwarding sign-ins to the API for that time (per server instance) |
| Token expired or rejected on any call (401/403) | Cookie cleared, back to login with "Your session has expired" |
| API host answers 502 / 503 / 504 (restarting, deploying) | "The API is temporarily unavailable"; the session is kept, **Refresh** retries |
| API unreachable / slower than 8 s / not the expected JSON | "could not be reached" (502) / "took too long" (504) / "response this app could not read" (502); the session is kept |
| The app itself does not answer within 15 s, or the network drops | "The admin app took too long to answer" / "Could not reach the admin app" |
| Message deleted before it is toggled (404) | Removed from the list |
| Oversized or malformed login request, request from another origin | Rejected by `admin` (413 / 400 / 403) without calling the API |

**Last checked against the live API on 2026-11-21** (through the app run locally): the
login page loads and the API answers 403 to the inbox endpoints without a token.
Everything after a successful sign-in (inbox, mark read, expiry, 429, outages) has only
been run against a local stand-in for the API and in the unit tests.

## Athlink demo

The Athlink recruiting prototype runs outside this repository: source in
[`justcallmepratt/Athllinkmvp-DEMO`](https://github.com/justcallmepratt/Athllinkmvp-DEMO),
deployed as its own Vercel project at <https://athllinkmvp-demo.vercel.app/>. That repo
adds a "sample data" banner to every screen, `noindex` and security headers
(`vercel.json`); nothing entered there is saved.

- **On this site** it is only a link: the Athlink card in `frontend/src/content/index.ts`
  (and its Supabase `projects` row) has `demoUrl` set to that address. It is the one
  off-site demo `OFF_SITE_DEMOS` in `frontend/src/test/content/content.test.ts` allows;
  every other `demoUrl` must be a path on this site. A new off-site demo needs adding
  there.
- **Not a micro-frontend.** PR #101 tried serving it at `/projects/athlink` from
  `apps/athlink` through the microfrontends group. Vercel failed the `frontend`
  deployment because `microfrontends.json` named an `athlink` app the group did not
  contain, and a third microfrontends project would also be billed extra. The PR was
  closed in favour of the separate project.

## Kafka live demo

The demo produces and consumes real records through the Spring Boot service in
[Kafka-Producer-Consumer-Demo](https://github.com/justcallmepratt/Kafka-Producer-Consumer-Demo).
It runs from the main site at `/projects/kafka`; `POST /api/kafka/produce` and
`GET /api/kafka/messages` relay to that service's endpoints of the same name.
`/projects/kafka` is the demo's only address: `/kafka` and everything under it redirect
there. `apps/kafka` is an undeployed copy ([checklist](#if-you-want-the-separate-kafka-project-later));
a demo change is made in `frontend`.

- **Where it runs.** Railway project `kafka-demo`: service `kafka-demo-api` (that repo's
  Dockerfile) and a single-node `kafka` broker on the private network. Consumed records
  are stored in this site's Supabase project, `kafka_demo` schema, which the Supabase API
  does not expose. Setup is in that repo's README ("Deploying to Railway").
- **Variables.** On Vercel, `KAFKA_DEMO_URL` and `KAFKA_DEMO_TOKEN`; the page is static,
  so the offline notice only goes away on a new build. `KAFKA_DEMO_TOKEN` must equal the
  service's `DEMO_API_TOKEN`; if they drift apart, sends and reads fail with 502.
- **Visitors only see their own records.** The relay prefixes each Kafka key with a random
  per-tab session id and filters reads by it. The service returns its latest 100 records
  overall, so on a busy day older records can drop out of view.
- **Function use:** nothing on page view, one call per send, then at most 8 reads
  (about 10 s) while waiting for the consumer; limits are 20 sends and 120 reads a minute
  per address (per instance, best effort).

## Edge cases and what happens

| Situation | Behaviour |
|---|---|
| API down, erroring, slower than 5 s, or returning bad JSON | Pages render from `src/content`; a warning is logged; the next hourly re-render tries again |
| The same, when `/resume` or `/resume.pdf` is re-rendered | Both render from `src/content`, like every page. API rows with missing or wrongly typed fields are dropped, a section with no entries is left out, and if the live content still cannot be laid out the PDF is generated from `src/content` (warning logged) |
| Resume text that is very long, has no spaces, or uses characters outside Latin-1 | The PDF wraps it (splitting an unbroken string between characters), continues on another page, and replaces unsupported characters with a plain equivalent or `?`; the page wraps it with CSS |
| GitHub unreachable, slow (5 s), rate limited, 404, 5xx, bad JSON or no public repos | The GitHub activity section shrinks to a link to the profile; build and page still succeed |
| A suggestion is accepted after its target was edited some other way | The API refuses with 409 and applies nothing; the admin page shows the value on the site now. Reject it and make a new one |
| A suggestion's target row was deleted, or the suggestion was already decided | 409 with the reason; nothing changes |
| Market research variables missing, or a data file unreadable | The API starts normally; one log line says the job is disabled and why; the manual trigger answers 409 `disabled` |
| Adzuna is down, slow (5 s connect, 10 s read), rate limiting (429) or erroring (5xx) | Each request is tried up to 3 times with a growing wait (a `Retry-After` header is honoured up to 60 s); then the run fails, is logged as `FAILED`, stores no counts, and the previous summary stays |
| Adzuna refuses the key (401, 403 or its 410 "Authorisation failed") | No retry; the run fails and the log says to check `ADZUNA_APP_ID` and `ADZUNA_APP_KEY`. The key never appears in a log line or in the stored error |
| The weekly run and a manual trigger arrive together, or the trigger is sent twice | The second is refused (409 `already_running`) or skipped; one row per week in the database either way |
| The same week is run again | Nothing is fetched; suggestions already pending or rejected are not repeated |
| Too few listings for a role in a week (fewer than 30 by default), or no profile row | The counts are stored and shown per role; that role produces no suggestion |
| A title fits both roles ("Forward Deployed Software Engineer") | It counts once, for the role whose matching variant is longest (forward deployed engineer) |
| The API restarts at the scheduled minute, or mid-run | That week's run is missed or lost (nothing half-written: counts are saved in one transaction at the end). Trigger it by hand, or wait a week |
| API down or slow while using `/admin/suggestions` | The page stays signed in, says why, and offers Refresh; no decision is half-applied (accept is one transaction) |
| `NEXT_PUBLIC_CONTACT_EMAIL` unset or malformed | No `mailto:` link or "email me directly" line (other contact failures: [Contact delivery](#contact-delivery)) |
| Invalid or oversized contact payload | Rejected by the site (400 / 413) without calling the API |
| `BACKEND_URL` not set | Fully static site; contact handled over SMTP, or 503 if not configured |
| `KAFKA_DEMO_URL` not set | `/projects/kafka` shows "broker offline" and a disabled form |
| Kafka service down, cold or slower than 10 s | The send or read returns 502; the page says the service is not responding |
| Record produced but never consumed | The page polls 8 times, then stops and offers Refresh |

## GitHub setup

- **Branch protection on `main`:** which checks are required and the other settings are in
  [CI_CD.md](CI_CD.md#branch-protection-repository-settings).
- **Dependabot** (`.github/dependabot.yml`): weekly, and it waits 7 days (`cooldown`) before
  it proposes a new release; security updates ignore the cooldown. npm apps (`frontend`,
  `apps/admin`, `apps/kafka`) get one grouped PR for all minor and patch bumps; majors
  arrive one per dependency. Maven groups Spring Boot and jjwt and GitHub Actions are
  grouped, all limited to minor and patch. It also watches the Docker base images
  (`backend/`, `frontend/`) and `docker-compose.yml`, but never proposes a major bump of
  the Node or Corretto images, or any bump of the Maven image (its tag carries the
  JDK): runtimes stay on LTS lines and move by hand. Alerts and security updates are on.
- **Auto-merge** (`dependabot-auto-merge.yml`): it does not approve anything. It runs
  `gh pr merge --auto`, which merges once the required checks pass, and only for npm and
  Maven PRs: development and indirect dependencies on patch or minor bumps, production
  dependencies on patch bumps. For a grouped PR the highest bump and the most
  production-like dependency type decide. GitHub Actions, Docker and devcontainer
  updates, major bumps and production minor bumps are not merged: the workflow comments
  with the reason (and adds the `major-update` label for majors) and a person merges.
  Because `main` deploys to production, the
  [required checks](CI_CD.md#branch-protection-repository-settings) are the only gate on an
  auto-merged update.
- **Workflow supply chain:** every `uses:` in `.github/workflows/` is pinned to a full
  commit SHA with the release tag in a comment; Dependabot updates both. `release.yml`
  runs read-only except the jobs that push images or create the release.
- **Actions variables:** `NEXT_PUBLIC_SITE_NAME`, `NEXT_PUBLIC_SITE_URL` (used by CI and
  image builds). **No Actions secrets**; no workflow needs one.
- **Images:** `docker-build.yml` (every push to `main`) and `release.yml` (`v*.*.*` tags)
  publish to GHCR, for hosting somewhere other than Railway.
- **Environments:** see [item 1](#outstanding-work) for the leftover environments of the
  deleted Vercel projects.
- **Supabase:** its security advisors reported no issues on 2026-11-20; re-check after any
  schema change.

## Local development

```bash
cd frontend
pnpm install
pnpm dev          # http://localhost:3000, content from src/content
```

The checks to run before a pull request are in [AGENTS.md](../AGENTS.md#checks).

`apps/admin` (`BACKEND_URL=http://localhost:8080 pnpm dev`, port 3001, `/admin`) and
`apps/kafka` (`KAFKA_DEMO_URL=http://localhost:<port> pnpm dev`, port 3002, `/kafka`) use
the same `pnpm install` and `pnpm dev`. Full stack: `docker compose up --build` (Postgres + API + frontend
reading from the API). Running the API outside Docker on an Apple Silicon Mac needs an
arm64 JDK 21; the Corretto 21 in `backend/run-dev.sh` is x86_64 and fails with "Bad CPU
type in executable".
