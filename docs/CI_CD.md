# CI/CD

How code gets from a commit to production here, and the rules that keep that path safe.
This file came from the `ci-baseline` kit (`justcallmepratt/engineering-baseline`). The
"Rules" section is the kit's; the pipeline section describes this repository.

## The pipeline here

```
pull request ─▶ CI (.github/workflows/ci.yml): Baseline (PR title, ci-baseline check)
                 + Backend, Frontend, Admin (required) + Kafka, JobSync importer, Job scout
             ─▶ Vercel preview deployments for frontend and admin

push to main ─▶ CI again
             ─▶ Vercel deploys frontend and admin; Railway rebuilds the API
                (each platform deploys on its own; docs/DEPLOYMENT.md)
```

This repository does not use the kit's build-once, promote-by-digest pipeline. Vercel and
Railway build from source on every push to `main`. The practices review records the
trade-off (docs/PRACTICES_REVIEW_2026-12.md, P9), and migrations are still applied by
hand (P6).

| Target | What it runs |
|---|---|
| `make verify` | Every check below; the backend part needs Docker |
| `make verify-baseline` | `ci-baseline check`: config, Docker and CI hygiene |
| `make verify-frontend`, `verify-admin`, `verify-kafka` | `pnpm install --frozen-lockfile`, type check, lint, tests, build |
| `make verify-backend` | `mvn -B verify`: unit, slice and PostgreSQL tests and the coverage gate |
| `make verify-importer` | The JobSync importer's tests |
| `make verify-scout` | The job-scout tool's tests |
| `make smoke` | The deployed API's health check |

Commit messages are checked locally by `.githooks/commit-msg` once you run
`git config core.hooksPath .githooks`, and PR titles are checked in CI.

## Rules, and where each comes from

### Twelve-Factor ([12factor.net](https://12factor.net/))

| Factor | Rule here | Enforced by |
|---|---|---|
| I. Codebase | One repo per deployable, or one pipeline per app in a monorepo | Review |
| II. Dependencies | A lockfile for every manifest. CI installs with the frozen lockfile | `ci-baseline check` (`no-lockfile`) |
| III. Config | Env vars only. Secrets have no defaults in code, compose files or examples | `check` (`compose-secret-default`, `example-env-secret`, `env-not-ignored`) |
| IV. Backing services | Every service is a URL plus credentials from env. Swapping one is a config change | Review |
| V. Build, release, run | Build once (`build`), release = image + environment config (`deploy`), run = the platform | The workflow |
| VI. Processes | No state in process memory that must survive a restart or be shared: sessions, rate limits, locks go in a shared store | Review, PR checklist |
| VII. Port binding | The app serves HTTP itself on `$PORT` | Review |
| VIII. Concurrency | Scale by adding processes. Anything that must run once (cron, migrations) takes a lock or runs as its own one-off process | Review |
| IX. Disposability | Fast start, graceful shutdown on SIGTERM, exec-form `ENTRYPOINT` | `check` (`docker-shell-form`) |
| X. Dev/prod parity | Same backing services in tests (Testcontainers, compose), pinned image versions | `check` (`docker-unpinned-base`) |
| XI. Logs | Write to stdout, one event per line (JSON in production). Never to files | Review |
| XII. Admin processes | Migrations and one-off tasks run from the same image and config as the app | `make migrate` |

### Martin Fowler: continuous integration and delivery

- **Everything in version control, one mainline.** Short-lived branches, merged at least daily.
  ([Continuous Integration](https://martinfowler.com/articles/continuousIntegration.html))
- **Automate the build, and make it test itself.** `make verify` is the build, and it fails when a test fails.
- **Keep the build fast.** The commit stage runs on every push. Slow suites go to a later stage.
- **Fix a broken mainline first.** A red `main` blocks every release. Revert, then fix.
- **Test against the current mainline.** Turn on "Require branches to be up to date"
  (or a merge queue) in branch protection, so two green PRs can't combine into a red `main`.
- **Deployment pipeline: build once, promote the same artifact.** Staging and production
  run the digest that passed verify. ([Deployment Pipeline](https://martinfowler.com/bliki/DeploymentPipeline.html))
  Not yet done here: the platforms build from source (practices review P9).
- **Feature toggles** for work that isn't ready: merge it switched off rather than keep a
  long-lived branch. ([Feature Toggles](https://martinfowler.com/articles/feature-toggles.html))
- **Test pyramid:** many unit tests, fewer integration tests, very few end-to-end tests.
  ([Test Pyramid](https://martinfowler.com/bliki/TestPyramid.html))

### Linus Torvalds: history and compatibility

- **One logical change per commit.** A fix and a refactor are two commits. With squash
  merges, that means one change per PR. It keeps `git revert` and `git bisect` precise.
  ([Submitting patches](https://www.kernel.org/doc/html/latest/process/submitting-patches.html))
- **Every commit builds and passes.** Required checks on `main` guarantee it, so `git bisect` works.
- **The message explains why.** The subject says what, in the imperative ("fix", not "fixed"),
  in 72 characters or fewer. The body says why, and what was considered. `ci-baseline lint-commit`
  checks the form, in the commit-msg hook and on PR titles.
- **Don't break userspace.** A change must not break the clients already running against
  it. See "Compatibility" below.
- **Good taste:** remove the special case rather than add a branch for it. Small functions,
  obvious names, comments that say why.

## AI engineering

How coding agents work in this repo (instructions, reviews, guardrails), and the rules for
features that call a model, are in [AI_ENGINEERING.md](AI_ENGINEERING.md). `check` enforces
the mechanical parts: agent instructions exist, personal agent settings are gitignored, no
API key is in a client-side variable, and no model ID is written into code.

## Database changes: expand, then contract

Migrations run **before** the new code, and the old code keeps running during the deploy
and after a rollback. So every migration must work with both versions
([Parallel Change](https://martinfowler.com/bliki/ParallelChange.html),
[Evolutionary Database Design](https://martinfowler.com/articles/evodb.html)):

1. **Expand** (release N): add the new column or table, nullable or with a default. Write to
   both shapes, read from the old.
2. **Migrate:** backfill. Switch reads to the new shape (release N+1).
3. **Contract** (release N+2): once no running code uses the old shape, drop it.

Never rename or drop in the same release that stops using a column.

## Compatibility between services

Services deploy independently, so for a few minutes old and new versions run side by side.
- **Add before you remove.** New fields are optional. Old fields stay until no client reads them.
- **Be liberal in what you accept.** Ignore unknown fields. Don't fail on a new enum value.
- **Version an API only when you must break it,** and run both versions until the old one has no traffic.

## Releases and rollback

- **Release:** merge to `main`. Vercel and Railway each deploy the new commit.
- **Roll back:** promote the previous production deployment in Vercel (`frontend` and
  `admin`), and redeploy the previous deployment of `personal-web-app-api` in Railway.
  Roll back the API and the site together if the change touched both. Expand/contract
  migrations are what make this safe.
- **Fix forward** when the bad release ran a migration the old code can't read. That should
  not happen if the rule above was followed.

## Branch protection (repository settings)

- Require a PR, and require the checks. Here those are `Backend — Java 21 / Maven`, `Frontend — Node 22 / pnpm` and `Admin — Node 22 / pnpm` today; Baseline, Kafka, JobSync importer and Job scout are candidates (practices review P7). No review is required and admins can bypass (as reported by the owner; repository settings are not visible from the code).
- Require branches to be up to date before merging.
- Squash merge only, so the PR title becomes the commit subject.
- Environments: `production` with required reviewers if releases need a person.
