# Lessons from this repository

Real mistakes found in `personal-web-app` (2026-11 and 2026-12), the rule each became, and
whether the kit enforces it. Sources: SECURITY_REVIEW.md, ECC_REVIEW_2026-11.md,
PRACTICES_REVIEW_2026-12.md.

| # | What happened | Why it mattered | Rule | Enforced by |
|---|---|---|---|---|
| 1 | `docker-compose.yml` fell back to the database password `password` | Anyone running compose without `.env` got a well-known password | Required secrets use `${VAR:?}` | `check`: `compose-secret-default` |
| 2 | Compose shipped a fallback JWT secret and a sample admin hash | A public sample hash is a public password | No secret has a default anywhere | `check`: `compose-secret-default` |
| 3 | `.env.example` held placeholder passwords | A copied file runs with them and passes "is it set?" checks | Secrets are blank in examples | `check`: `example-env-secret` |
| 4 | The dev profile defaulted to the real Supabase host | A local run reached the real database | No deploy-specific values as code defaults | Review |
| 5 | Rate limits lived in process memory, and the maps were never swept | Per-instance limits; memory grew until restart | Shared state goes in a shared store; everything that grows is purged | PR template, `PRODUCTION_READINESS.md` |
| 6 | A weekly job ran on the API's scheduler with no lock | Two replicas would file duplicate suggestions | Jobs that must run once take a lock | `PRODUCTION_READINESS.md` |
| 7 | Migrations were pasted into the SQL editor before merge | Nothing recorded what ran; a missed one stopped the API from starting | Migrations run from a tool in the pipeline, expand and contract | `make migrate` stage |
| 8 | SMTP had no timeouts and ran inside a transaction | A stalled server pinned threads and DB connections | Every network call has a timeout | PR template |
| 9 | An MX lookup used `"dns:/" + user text` | The caller chose the DNS server (SSRF) | User-influenced request targets need an allowlist | Review, Security page |
| 10 | `init.sql` left RLS off on four tables | A rebuilt database would expose messages to the public key | RLS on for every table, checked by a test | Project test |
| 11 | `PATCH …/read` toggled instead of setting | A retry or double click flipped it back | Make operations idempotent | Review, APIs page |
| 12 | `mvnw.cmd` was stored with CRLF in the index, while `.gitattributes` said `text` | Showed as modified on every checkout for months | The repository owns line endings, stored as LF | `.gitattributes` template; `check`: `no-gitattributes` |
| 13 | PRs bundled unrelated fixes ("A; B; C") | `revert` and `bisect` work on the whole bundle | One logical change per PR | `lint-commit` on titles, PR template |
| 14 | 13 of 50 commit subjects were over 72 characters, in mixed styles | Truncated in tools; harder to scan | Typed, imperative subjects of 72 characters or fewer | `lint-commit` |
| 15 | Optional checks (Kafka, importer) weren't required | Red jobs didn't block merges | Every CI job that can fail is required | Branch protection |
| 16 | Required checks weren't strict | Two green PRs could combine into a red `main` | Require up-to-date branches, or a merge queue | Branch protection |
| 17 | Testcontainers skips quietly without Docker | A skipped suite looked like a pass | CI asserts that important suites ran | Project CI |
| 18 | No `AGENTS.md`, `CLAUDE.md` or shared agent settings | Agents started without the project's rules; harness audit 15/29 | Agent context files from day one | `check`: `no-agent-instructions`; templates |
| 19 | AI review findings arrived with confident wording; some didn't hold up | Fixing a non-bug adds risk | Every AI finding is verified by a person | `AI_ENGINEERING.md`, PR template |
