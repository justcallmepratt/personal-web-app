# Practices review — 2026-12-01

**Scope**
- This repository, measured against three sets of practices:
  - [The Twelve-Factor App](https://12factor.net/).
  - Martin Fowler's writing: [Continuous Integration](https://martinfowler.com/articles/continuousIntegration.html), [Evolutionary Database Design](https://martinfowler.com/articles/evodb.html), [Parallel Change](https://martinfowler.com/bliki/ParallelChange.html), [Feature Toggles](https://martinfowler.com/articles/feature-toggles.html) and the [Test Pyramid](https://martinfowler.com/bliki/TestPyramid.html).
  - Linus Torvalds' rules for Git history and compatibility: one logical change per commit, commit messages that explain why, a history `git bisect` can walk, and "we don't break userspace".
- Not repeated: [SECURITY_REVIEW.md](SECURITY_REVIEW.md) and [ECC_REVIEW_2026-11.md](ECC_REVIEW_2026-11.md). Where a finding overlaps one of them, it links to it.

**Method**
1. Read the config (`application*.yml`, `.env.example`, `docker-compose.yml`, the Dockerfiles, `railway.toml`), CI (`.github/workflows/`) and [DEPLOYMENT.md](DEPLOYMENT.md).
2. Read the last 50 commits on `main`.
3. Read the branch protection on `main` through the GitHub API.
4. Checked the compose changes with `docker compose config`.

**Status key**: the same as in the ECC review.
- **Fixed:** fixed in the PR that adds this file.
- **Ask:** a behaviour change, a workflow change or an owner action. Each needs approval first.
- **Note:** either known and acceptable, or a small follow-up.

## Summary

The project already does most of this well:
- Config comes from env vars.
- Logs go to stdout.
- Shutdown is graceful.
- Every PR runs a test suite that tests itself, and CI fails if the Postgres tests are skipped.
- Feature toggles are used: market research is off by default.
- Commit bodies explain why.

The gaps fall into four areas:
- In-memory state and an in-process scheduler. Both are fine on one instance and wrong on two.
- Database migrations are a manual step that is not tied to a deploy.
- Commits that combine unrelated changes.
- A few config defaults.

## Twelve-Factor scorecard

| # | Factor | Status | Evidence |
|---|---|---|---|
| I | Codebase | ✅ | One repo. Each app deploys on its own (Vercel ×2, Railway). |
| II | Dependencies | ✅ | `pnpm install --frozen-lockfile`, Maven `pom.xml`, Maven wrapper. |
| III | Config | ⚠️ | Env vars throughout `application.yml`. See P1–P3. |
| IV | Backing services | ✅ | Postgres, SMTP, Adzuna and the Kafka demo are all reached by URL or credentials from env. |
| V | Build, release, run | ✅ | Vercel and Railway keep the stages separate. `NEXT_PUBLIC_*` values are baked in at build time; Next.js always works this way. |
| VI | Processes | ⚠️ | The rate limiters keep their state in memory. See P4. |
| VII | Port binding | ✅ | `server.port: ${PORT:8080}`. |
| VIII | Concurrency | ⚠️ | An in-process scheduler with no lock. See P5. |
| IX | Disposability | ✅ | `shutdown: graceful` with a 30 s timeout, exec-form `ENTRYPOINT`, SMTP timeouts, `ddl-auto: validate`. |
| X | Dev/prod parity | ✅ | The Postgres tests use Testcontainers, and CI fails if they are skipped. |
| XI | Logs | ✅ | Logs go to stdout only, with no file appenders. |
| XII | Admin processes | ⚠️ | Migrations are pasted into the Supabase SQL editor. See P6. |

## Findings

| # | Practice | Area | Finding | Status |
|---|---|---|---|---|
| P1 | 12F III | compose | `docker-compose.yml` fell back to the database password `password` when `SUPABASE_DB_PASSWORD` was unset. This also broke the AGENTS.md rule against sample credentials | Fixed: `:?` now makes the value required, as for `JWT_SECRET` |
| P2 | 12F III | compose, root `.env.example` | Compose mounted `backend/.env` into the API container, and no code reads that file. The root `.env.example` held placeholder passwords and a sample mail address. A copied file would have run with them, which defeated the required-value check | Fixed: the mount is removed and the values are blank |
| P3 | 12F III | backend | `application-dev.yml` defaults the datasource URL to the real Supabase project host. That is deploy-specific config in code. A local run with only `SUPABASE_DB_PASSWORD` set connects to that database without any warning | Fixed: no default; `SPRING_DATASOURCE_URL` is required in the `dev` profile, and `backend/.env.example`, the README and CODEBASE_STRUCTURE explain what to set. A test keeps the default out |
| P4 | 12F VI | backend, frontend, kafka | `RateLimitService`, `LoginRateLimiter`, the `Map` in `frontend/src/lib/contact.ts` and `apps/kafka/src/lib/rate-limit.ts` keep their counts in memory. On one Railway instance this works, and a restart clears it. On Vercel every serverless instance has its own `Map`, so the frontend limiter is only best-effort | Note: acceptable while the API runs one instance. If it ever runs more than one, move the counts to Postgres or Redis |
| P5 | 12F VIII | backend | `MarketResearchJob` runs on the API's own scheduler. Two replicas would both run it and file duplicate suggestions. ECC #23 covers missed runs, not duplicate ones | Fixed: each run takes a Postgres advisory lock (`PostgresRunLock`), and a second instance skips the run. Tested against PostgreSQL |
| P6 | 12F XII, Fowler: evolutionary DB design | supabase, backend | Schema changes are applied by hand before merge (DEPLOYMENT.md, "run the migration before merging"). Nothing records which ones have run. Railway deploys on every push to `main`, and `ddl-auto: validate` stops the API from starting if the step was missed | In progress: Flyway added, switched off (PR 1 of the plan in [MIGRATIONS_PLAN.md](MIGRATIONS_PLAN.md)). Plan: Flyway owned by the API, added switched off first, then enabled with `baseline-on-migrate` once V1 is checked against production. Each later change is expand, then migrate, then contract ([Parallel Change](https://martinfowler.com/bliki/ParallelChange.html)). 2026-12-05: Flyway has never run in production and the scripts were applied by hand; see [DEPLOYMENT.md](DEPLOYMENT.md#schema-and-migrations) |
| P7 | Fowler: CI | GitHub settings | Only Backend, Frontend and Admin are required checks. The Kafka and JobSync-importer jobs can be red and the PR still merges | Ask (owner): make them required too. Both are fast |
| P8 | Fowler: CI | GitHub settings | Required checks are not `strict`, so a PR can merge without being tested against the current `main`. Two PRs that each pass can still break `main` when combined | Ask (owner): turn on "Require branches to be up to date", or a merge queue. Cost: Dependabot PRs need more rebases |
| P9 | Fowler: CD | Railway | Railway builds its own image from the Dockerfile. The JAR CI tested is not the artifact that ships, and `release.yml` builds a third copy | Note: low risk with a pinned build. To build once, deploy the image `release.yml` pushes, or turn on Railway's option to wait for CI |
| P10 | Fowler: test pyramid | all | Many unit tests, slice tests and Postgres Testcontainers tests. No browser end-to-end tests | Note: the right shape for a site this size |
| P11 | Fowler: refactoring | admin | `apps/admin/src/components/Suggestions.tsx` is 550 lines | Note: a candidate for Extract Component the next time it changes, not a defect |
| P12 | Torvalds: one logical change per commit | history | PRs are squash-merged, so each PR becomes one commit. Several combine unrelated fixes: #112 has 7 changes across 16 files, and #117, #120 and #122 join fixes with ";". `git revert` and `git bisect` then work on the whole bundle | Ask: one fix per PR (AGENTS.md already says "one small PR per area"), or rebase-merge when a PR holds several atomic commits |
| P13 | Torvalds: commit messages | history | 18 of the last 50 subjects are over 72 characters. The styles are mixed: `fix(api): …`, `Resume: …`, `JobSync importer: …`, `Add UMass …`. Bodies are good and explain why (see #112) | Fixed: the `ci-baseline` kit was adopted. CI's Baseline job checks every non-Dependabot PR title, and `.githooks/commit-msg` checks commits once `git config core.hooksPath .githooks` is set |
| P14 | Torvalds: don't break userspace | frontend ↔ API | Vercel and Railway deploy the same push independently, so for a few minutes the frontend and the API can be on different versions. An incompatible API change breaks the site in that window | Note: keep API changes backward compatible for one deploy. Add first and remove in a later PR, the same Parallel Change as P6 |
| P15 | Git hygiene | backend | **Why `backend/mvnw.cmd` always shows as modified:** `backend/.gitattributes` says `*.cmd text eol=crlf`, but the file is stored in the index with CRLF. Git normalises `text` files to LF in the index, so it always sees a difference, and a stop hook that checks for uncommitted changes keeps firing. This is also why Dependabot #38 shows a CRLF rewrite | Fixed: renormalised with `git add --renormalize backend/mvnw.cmd`. The index now stores LF, checkouts still get CRLF, the content is unchanged, and AGENTS.md is updated to match |
| P16 | Torvalds: signed history | GitHub settings | Signed commits are not required on `main` | Note: optional for a single-owner repo |

## Suggested order

1. P3: done.
2. P7 and P8: owner settings, a few minutes each.
4. P6: the largest. It changes how you deploy, so it needs a short plan first.
5. P12: a workflow habit. The PR template from the baseline kit now asks for one logical change per PR.
