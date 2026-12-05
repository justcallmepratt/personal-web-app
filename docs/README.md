# Documentation index

Which document answers which question, and everything still open across the reviews.

## Where to look

| File | What it is for | Who |
|---|---|---|
| [README.md](../README.md) | What the site is, how to run it, API reference, contributing | visitor, owner |
| [SECURITY.md](../SECURITY.md) | How to report a security issue | visitor |
| [AGENTS.md](../AGENTS.md) | Layout, checks and rules for coding agents (`CLAUDE.md` imports it) | agent |
| `frontend/`, `apps/admin/`, `apps/kafka/` `AGENTS.md` | Per-app warning: read the Next.js 16 docs in `node_modules` first | agent |
| [frontend/README.md](../frontend/README.md) | How to work on the public site | owner, agent |
| [tools/jobsync-importer/README.md](../tools/jobsync-importer/README.md) | Using the importer CLI | owner |
| [tools/job-scout/README.md](../tools/job-scout/README.md) | The weekly job search that feeds the importer | owner |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Hosting, configuration, migrations to run, GitHub setup, outstanding work | owner |
| [CODEBASE_STRUCTURE.md](CODEBASE_STRUCTURE.md) | What is in each app, file by file | agent, owner |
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
- **Security findings:** [SECURITY_REVIEW.md](SECURITY_REVIEW.md).
- **Database schema changes:** [MIGRATIONS_PLAN.md](MIGRATIONS_PLAN.md) for the process. Until Flyway is on, [DEPLOYMENT.md](DEPLOYMENT.md) holds the per-migration run steps.

## Open items

Compiled 2026-12-05 from the state of `main` that day. The source documents are authoritative: if a
row and its source disagree, the source wins. Ids are copied as written there. "Owner" means a
setting or action outside the repo, "code" means a change in the repo.

| Source | Id | Summary | Who acts |
|---|---|---|---|
| [Security](SECURITY_REVIEW.md) | 2 | Admin sign-in limiter: forgeable per-client key, shared bucket can lock out the owner | owner (`RELAY_SECRET`) + code |
| [Security](SECURITY_REVIEW.md) | 3 | Contact limit trusts the first forwarded address (memory part is fixed) | owner + code (needs #2) |
| [Security](SECURITY_REVIEW.md) | 4 | No Content-Security-Policy on any app | owner approval, then code |
| [Security](SECURITY_REVIEW.md) | 5 | Swagger UI and OpenAPI spec are public | owner (Railway variables) |
| [Security](SECURITY_REVIEW.md) | 10 | Body-size limits check `Content-Length` only | code |
| [Security](SECURITY_REVIEW.md) | 11 | JWT hardening: 24 h tokens, no revocation, username timing | code, owner checks secret |
| [Security](SECURITY_REVIEW.md) | 12 | CORS origin list not trimmed, `allowedHeaders=*` | code |
| [Security](SECURITY_REVIEW.md) | 13 | Rotate Railway token, remove stale Vercel variables, enable Dependabot on Athlink | owner |
| [Security](SECURITY_REVIEW.md) | 2026-12-05 follow-up, "Owner" bullet | Make Kafka, Baseline and CodeQL required checks; default workflow token read-only | owner |
| [ECC](ECC_REVIEW_2026-11.md) | 11 | Accepting one market suggestion supersedes the others (Ask) | owner decision, then code |
| [ECC](ECC_REVIEW_2026-11.md) | 14 | Concurrent `accept()` can deadlock (Ask) | owner decision, then code |
| [ECC](ECC_REVIEW_2026-11.md) | 21 | Athlink `athlete-payment` screen never reached (Ask) | owner decision |
| [ECC](ECC_REVIEW_2026-11.md) | 22 | `GET /api/admin/messages` unbounded, returns the entity (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 23 | Weekly cron skipped if down at 06:00 UTC Monday (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 24 | Zone-less timestamps; pin UTC or move to `timestamptz` (Ask) | owner decision, migration |
| [ECC](ECC_REVIEW_2026-11.md) | 25 | Entity lengths vs schema, unused GIN indexes, non-re-runnable `ADD COLUMN` (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 26 | JSONB `NOT NULL` columns with no entity initialisers (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 27 | `SkillsChart` drops unknown categories; year-only dates shown as "Jan" (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 28 | Static Kafka page bakes `configured` at build time (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 29 | Main-site and Kafka accessibility gaps (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 30 | Importer `--file` partial failure and stalled-read reporting (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 31 | Admin session route re-implements `readJsonBody` (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 32 | Ten exports used only in their own file (Note) | code, optional |
| [ECC](ECC_REVIEW_2026-11.md) | 34 | Harness audit: root files exist, still no `.mcp.json` (partly fixed) | code |
| [ECC](ECC_REVIEW_2026-11.md) | "Test gaps worth filling" (unnumbered) | Missing tests for Kafka routes, `relayToBackend`, `api.load`, admin lib, `zip.mjs`, `accept` concurrency. Status unclear | code |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P4 | Rate limiters keep state in memory (Note, fine on one instance) | code if scaled out |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P6 | Migrations by hand; Flyway added but off (In progress) | code + owner schema check |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P7 | Kafka and importer checks not required (Ask) | owner setting |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P8 | Required checks not "up to date" (Ask) | owner setting |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P9 | CI-tested JAR is not the one Railway ships (Note) | owner setting, optional |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P10 | No browser end-to-end tests (Note) | code, optional |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P11 | `Suggestions.tsx` is 550 lines (Note) | code, when next changed |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P12 | Squash-merged PRs bundle unrelated fixes (Ask) | owner workflow |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P14 | Frontend and API deploy separately; keep API changes compatible (Note) | code habit |
| [Practices](PRACTICES_REVIEW_2026-12.md) | P16 | Signed commits not required (Note) | owner setting, optional |
| [Deployment](DEPLOYMENT.md#outstanding-work) | unnumbered, "First" | Content-suggestions migration run on Supabase? Status unclear | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | unnumbered, "And that" | Market-research migration run on Supabase? Status unclear | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 1 | Delete leftover GitHub environments of the removed Vercel projects | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 2 | Reset the admin password (sign-in not working as of 2026-11-23) | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 3 | Set `MAIL_USER`, `MAIL_PASS` and the Vercel mail variables | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 4 | Attach `api.justcallmepratt.dev`, update `BACKEND_URL` and `CORS_ORIGIN` | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 5 | Stale API text in the Supabase `projects` row; `SeedRunner` placeholder persona | owner (row), code |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 6 | Security follow-ups listed in Notion (Swagger, CSP, contact limit, two CodeQL alerts) | owner |
| [Deployment](DEPLOYMENT.md#outstanding-work) | 8 | Product work: Web Analytics, weekly market research, monorepo move, optional `kafka` project | owner |

## Conventions

Review files are dated and their item numbers are stable: code comments, PRs and other docs refer to them, so never renumber.
When an item is resolved, change its status in place and add a line here only if the table changes.
