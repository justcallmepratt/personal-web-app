# Documentation index

Which document answers which question, and everything still open across the reviews.

## Where to look

| File | What it is for | Who |
|---|---|---|
| [README.md](../README.md) | What the site is, quick start, architecture, key decisions, tech stack, running it locally, API reference, licence | visitor, owner |
| [SECURITY.md](../SECURITY.md) | How to report a security issue | visitor |
| [AGENTS.md](../AGENTS.md) | Layout, checks and rules for coding agents (`CLAUDE.md` imports it) | agent |
| `frontend/`, `apps/admin/`, `apps/kafka/` `AGENTS.md` | Per-app warning: read the Next.js 16 docs in `node_modules` first | agent |
| [frontend/README.md](../frontend/README.md) | How to work on the public site | owner, agent |
| [tools/jobsync-importer/README.md](../tools/jobsync-importer/README.md) | Using the importer CLI | owner |
| [tools/job-scout/README.md](../tools/job-scout/README.md) | The weekly job search that feeds the importer | owner |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Hosting, configuration, schema scripts and checks, GitHub setup, outstanding work | owner |
| [CODEBASE_STRUCTURE.md](CODEBASE_STRUCTURE.md) | What is in each app, file by file | agent, owner |
| [decisions/](decisions/README.md) | Architecture decision records: why the repository is built the way it is, with context, consequences and sources | owner, agent |
| [MIGRATIONS_PLAN.md](MIGRATIONS_PLAN.md) | Plan to move schema changes onto Flyway (practices review P6) | owner, agent |
| [JOBSYNC_IMPORTER.md](JOBSYNC_IMPORTER.md) | Importer guide, limits and research | owner |
| [RESUME_GUIDE.md](RESUME_GUIDE.md) | How the generated resume should read to ATS and recruiters | owner |
| [SECURITY_REVIEW.md](SECURITY_REVIEW.md) | Security review, 2026-11-24, with a 2026-12-05 follow-up | owner, agent |
| [ECC_REVIEW_2026-11.md](ECC_REVIEW_2026-11.md) | Code review, 2026-11-24 | owner, agent |
| [PRACTICES_REVIEW_2026-12.md](PRACTICES_REVIEW_2026-12.md) | Twelve-Factor, CI and Git history review, 2026-12-01 | owner, agent |
| [HUD_REVIEW_2026-12.md](HUD_REVIEW_2026-12.md) | Review of the immersion PRs (#143 to #151), 2026-12-04. Not in the table below | owner, agent |
| [CI_CD.md](CI_CD.md) | How a commit reaches production, and the CI rules. **Baseline kit** | owner, agent |
| [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) | Distributed-systems checklist. **Baseline kit** | owner, agent |
| [AI_ENGINEERING.md](AI_ENGINEERING.md) | How agent work is run and reviewed. **Baseline kit** | owner, agent |

The three kit files came from `justcallmepratt/engineering-baseline`. Project-specific text in them
is edited here; generic wording that is still kit-identical should be changed upstream.

## Single source for each topic

Edit the owner; link to it from elsewhere instead of copying.

- **Checks to run before a PR:** [AGENTS.md](../AGENTS.md#checks) (the `Makefile` wraps them).
- **Deployment and operations:** [DEPLOYMENT.md](DEPLOYMENT.md). The pipeline itself: [CI_CD.md](CI_CD.md).
- **Required checks and branch protection:** [CI_CD.md](CI_CD.md#branch-protection-repository-settings).
- **Repository layout:** [CODEBASE_STRUCTURE.md](CODEBASE_STRUCTURE.md).
- **Decisions and their rationale:** [decisions/](decisions/README.md). Deployment facts stay in [DEPLOYMENT.md](DEPLOYMENT.md); a record links to them instead of copying.
- **Security findings:** [SECURITY_REVIEW.md](SECURITY_REVIEW.md).
- **Database schema changes:** [MIGRATIONS_PLAN.md](MIGRATIONS_PLAN.md) for the process. Until Flyway is on, [DEPLOYMENT.md](DEPLOYMENT.md#schema-and-migrations) holds the scripts, their checks and the run steps.

## Open items

Compiled 2026-12-05 from the state of `main` that day. The source documents are authoritative: if a
row and its source disagree, the source wins. Ids are copied as written there. "Owner" means a
setting or action outside the repo, "code" means a change in the repo.

| Source | Id | Kind | Summary | Who acts |
|---|---|---|---|---|
| [Security](SECURITY_REVIEW.md) | 2 | Key: fixed; lockout lever: Owner + Open | Sign-in limiter key is fixed. Still open: `/admin` sign-ins share the Vercel egress address, so anyone can lock out the owner; fix needs `RELAY_SECRET` | owner (`RELAY_SECRET`) + code |
| [Security](SECURITY_REVIEW.md) | 3 | Fixed in code; Railway behaviour unverified; relay secret: Owner + Open | Contact limit is keyed on the Vercel egress address, not the visitor; a per-visitor key at the API needs the relay secret from #2 | owner + code (needs #2) |
| [Security](SECURITY_REVIEW.md) | 4 | Owner | No Content-Security-Policy on any app | owner approval, then code |
| [Security](SECURITY_REVIEW.md) | 5 | Owner | Swagger UI and OpenAPI spec are public | owner (Railway variables) |
| [Security](SECURITY_REVIEW.md) | 10 | API: fixed; Next.js routes: Open | `frontend` contact route and both `kafka/produce` routes still check `Content-Length` only | code |
| [Security](SECURITY_REVIEW.md) | 11 | Open | JWT hardening: 24 h tokens, no revocation, username timing | code, owner checks secret |
| [Security](SECURITY_REVIEW.md) | 12 | Open | CORS origin list not trimmed, `allowedHeaders=*` | code |
| [Security](SECURITY_REVIEW.md) | 13 | Owner | Rotate Railway token, remove stale Vercel variables, enable Dependabot on Athlink | owner |
| [Security](SECURITY_REVIEW.md) | 2026-12-05 follow-up, "Owner" bullet | Owner | Make Kafka, Baseline and CodeQL required checks; default workflow token read-only | owner |
| [Security](SECURITY_REVIEW.md) | 2026-12-05 follow-up, "Forgeable limiter key (#2, #3)" | Open (not verified) | Check with a request log that Railway sets `X-Real-IP` and how it fills `X-Forwarded-For` before relying on the limits | owner check |
| [ECC](ECC_REVIEW_2026-11.md) | 11 | Ask | Accepting one market suggestion supersedes the others | owner decision, then code |
| [ECC](ECC_REVIEW_2026-11.md) | 14 | Ask | Concurrent `accept()` can deadlock | owner decision, then code |
| [ECC](ECC_REVIEW_2026-11.md) | 21 | Ask | Athlink `athlete-payment` screen never reached | owner decision |
| [ECC](ECC_REVIEW_2026-11.md) | 22 | Note | `GET /api/admin/messages` unbounded, returns the entity | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 23 | Note | Weekly cron skipped if down at 06:00 UTC Monday | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 24 | Ask | Zone-less timestamps; pin UTC or move to `timestamptz` | owner decision, migration |
| [ECC](ECC_REVIEW_2026-11.md) | 25 | Note | Entity lengths vs schema, unused GIN indexes, non-re-runnable `ADD COLUMN` | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 26 | Note | JSONB `NOT NULL` columns with no entity initialisers | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 27 | Note | `SkillsChart` drops unknown categories; year-only dates shown as "Jan" | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 28 | Note | Static Kafka page bakes `configured` at build time | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 29 | Note | Main-site and Kafka accessibility gaps | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 30 | Note | Importer `--file` partial failure and stalled-read reporting | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 31 | Note | Admin session route re-implements `readJsonBody` | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 32 | Note | Ten exports used only in their own file | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 34 | Partly fixed | Harness audit: root files exist, still no `.mcp.json` | code |
| [ECC](ECC_REVIEW_2026-11.md) | "Test gaps worth filling" (unnumbered) | Status unclear | Missing tests for Kafka routes, `relayToBackend`, `api.load`, admin lib, `zip.mjs`, `accept` concurrency. | code |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P4 | Note | Rate limiters keep state in memory (fine on one instance) | code if scaled out |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P6 | In progress | Migrations by hand; Flyway added but off | code + owner schema check |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P7 | Ask | Kafka and importer checks not required | owner setting |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P8 | Ask | Required checks not "up to date" | owner setting |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P9 | Note | CI-tested JAR is not the one Railway ships | owner setting, optional |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P10 | Note | No browser end-to-end tests | code, optional |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P11 | Note | `Suggestions.tsx` is 550 lines | code, when next changed |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P12 | Ask | Squash-merged PRs bundle unrelated fixes | owner workflow |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P14 | Note | Frontend and API deploy separately; keep API changes compatible | code habit |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P16 | Note | Signed commits not required | owner setting, optional |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 1 | Item | Delete leftover GitHub environments of the removed Vercel projects | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 2 | Item | Reset the admin password (sign-in not working as of 2026-11-23) | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 3 | Item | Set `MAIL_USER`, `MAIL_PASS` and the Vercel mail variables | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 4 | Item | Attach `api.justcallmepratt.dev`, update `BACKEND_URL` and `CORS_ORIGIN` | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 5 | Item | Check the Supabase `projects` row for stale API text; `SeedRunner` placeholder persona | owner (row), code |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 6 | Item | Security follow-ups: see Security #3, #4, #5; the two CodeQL alerts to dismiss are listed only in Notion | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 7 | Item | Product work: Web Analytics, weekly market research, monorepo move, optional `kafka` project | owner |

Items in [HUD_REVIEW_2026-12.md](HUD_REVIEW_2026-12.md) are not tabled. "Note" rows are open follow-ups the review judged small or acceptable; they stay listed until the source says otherwise.

## Conventions

Review files are dated and their item numbers are stable: code comments, PRs and other docs refer to them, so never renumber.
When an item is resolved, change its status in place and add a line here only if the table changes.
