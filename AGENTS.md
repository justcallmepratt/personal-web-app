# Agent instructions

Portfolio site at <https://justcallmepratt.dev>. This file is for coding agents working in this repo; [README.md](README.md) and [docs/](docs/) have the full picture.

## Layout

| Path | What | Stack |
|------|------|-------|
| `frontend/` | The public site | Next.js 16, pnpm |
| `apps/admin/` | Owner inbox and content suggestions, served under `/admin` (Vercel microfrontends, `frontend/microfrontends.json`) | Next.js 16, pnpm |
| `apps/kafka/` | Live Kafka demo app | Next.js 16, pnpm |
| `backend/` | The API, on Railway | Spring Boot 4.2, Java 21, Maven |
| `supabase/` | Postgres schema: `init.sql` for a new database, `migrations/` for the existing one. Keep the two in step, and keep `backend/src/main/resources/db/migration/V1__baseline.sql` identical to `init.sql` until Flyway replaces both ([docs/MIGRATIONS_PLAN.md](docs/MIGRATIONS_PLAN.md)) | PostgreSQL |
| `tools/jobsync-importer/` | CLI that files content suggestions from a JobSync backup | Node 22, no dependencies |
| `tools/job-scout/` | Weekly local job search: scores allow-listed companies' postings against the resume and adds the best to a local JobSync as New; never applies. Has its own tests (`npm test`), run by CI (Job scout job, not required) | Node 22, no dependencies |
| `.ci-baseline/` | Vendored `ci-baseline` CLI from `justcallmepratt/engineering-baseline`: `check` and `lint-commit`. Update it by copying that directory from a fresh `init` run in a scratch directory, not by running `init --force` here (it would overwrite the customised `AGENTS.md`, `docs/CI_CD.md`, `Makefile` and CI workflow) and not by hand | Node 22, no dependencies |

Next.js 16 is not the Next.js in your training data. Each app has its own `AGENTS.md`. Read `node_modules/next/dist/docs/` in that app before writing Next.js code.

## Checks

CI (`.github/workflows/ci.yml`) runs these. **Backend**, **Frontend** and **Admin** are required to merge. Run the matching set before you open a PR. The `Makefile` wraps each one (`make help`; `make verify` runs them all):

```bash
# frontend/, apps/admin/, apps/kafka/
pnpm install --frozen-lockfile && pnpm exec tsc --noEmit && pnpm lint && pnpm test && pnpm build
# backend/: unit, slice and PostgreSQL (Testcontainers, needs Docker) tests, plus the coverage gate
mvn -B verify
# tools/jobsync-importer/, tools/job-scout/
npm test
# whole repo: config, Docker and CI hygiene (also a CI job)
node .ci-baseline/bin/ci-baseline.mjs check .
```

## Rules

- **The site is public.** Never add an email address, phone number or home address to content, code, docs or commits.
- **`backend/mvnw.cmd` is stored with LF line endings, and checkouts get CRLF** (`backend/.gitattributes`). If it shows as modified, check `git ls-files --eol backend/mvnw.cmd` shows `i/lf` before you commit it.
- **Commits:** author them as Pratham Sachan with the GitHub no-reply address. Use one small PR per area, branched from `main`, and never push to `main` directly.
- **Commit messages and PR titles:** `type(scope): imperative summary`, 72 characters or fewer (`node .ci-baseline/bin/ci-baseline.mjs lint-commit`). CI checks PR titles; run `git config core.hooksPath .githooks` to check commits locally.
- **Dependencies:** prefer LTS lines (Node, Java, Spring Boot). Non-LTS libraries wait about three months after a release. Fixes for open security advisories are exempt from that wait (owner-approved, 2026-12-05). Dependabot waits 7 days before it proposes a new release (`cooldown`); security updates skip that wait too.
- **README:** update `README.md` in the same PR when what shipped changes it: quick start, architecture, commands, performance, limitations. A sprint is not done until it matches.
- **Tests:** every fix or feature comes with tests. Tests live in `src/test` in each app and `backend/src/test`.
- **Database:** RLS must stay on for every table (`PostgresPersistenceTest` checks this). The API connects as the owner, and Supabase's anon role must get nothing. Privileges are revoked from `anon` and `authenticated` too (`supabase/migrations/2026-12-05_revoke_api_roles.sql`, also checked by `PostgresPersistenceTest`).
- **Design:** the HUD design reference is `design/CP2077_DESIGN_BIBLE.html` in `justcallmepratt/engineering-baseline`. It is project-neutral; when the two differ, the code in `frontend/src` wins for this site.
- **Secrets:** they live only in Railway and Vercel. `.env.example` and `docker-compose.yml` must not carry real or sample credentials.

## Reviews

- [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) is the security review. Don't repeat its findings.
- [docs/ECC_REVIEW_2026-11.md](docs/ECC_REVIEW_2026-11.md) is the code review. Check its open "Ask" items before you change those areas.
- [docs/PRACTICES_REVIEW_2026-12.md](docs/PRACTICES_REVIEW_2026-12.md) checks the repo against Twelve-Factor, Martin Fowler's CI and database practices, and Torvalds-style Git history. Check its open "Ask" items before you change those areas.
- [docs/HUD_REVIEW_2026-12.md](docs/HUD_REVIEW_2026-12.md) is the review of the HUD immersion work (view transitions, keyboard overlay, record panels, sound, journal layout). Check its open "Ask" items before you change those areas.
- The owner uses the ECC plugin's skills and reviewer agents on this project.
- [docs/CI_CD.md](docs/CI_CD.md), [docs/PRODUCTION_READINESS.md](docs/PRODUCTION_READINESS.md) and [docs/AI_ENGINEERING.md](docs/AI_ENGINEERING.md) come from the baseline kit: how changes reach production here, the distributed-systems checklist, and how agent reviews are run and verified.
