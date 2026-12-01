# ci-baseline

A reusable CI/CD and AI-engineering baseline for twelve-factor services. It copies a deployment pipeline,
a `make` contract, git hooks and two checklists into a project. It also ships checks that
catch what went wrong in this repository before a reviewer has to. Node 22, no
dependencies.

The rules come from:
- [The Twelve-Factor App](https://12factor.net/).
- Martin Fowler on [continuous integration](https://martinfowler.com/articles/continuousIntegration.html),
  the [deployment pipeline](https://martinfowler.com/bliki/DeploymentPipeline.html) and
  [parallel change](https://martinfowler.com/bliki/ParallelChange.html).
- The Linux kernel's [patch rules](https://www.kernel.org/doc/html/latest/process/submitting-patches.html).
- The [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing).
- The way this repository works with coding agents and the ECC plugin: an `AGENTS.md` that
  `CLAUDE.md` imports, reviews by specialist agents, each finding checked by hand, and
  review files with Fixed, Ask and Note statuses.

[`templates/docs/CI_CD.md`](templates/docs/CI_CD.md) maps each rule to the place it is enforced.

## Wiki

[`wiki/`](wiki/Home.md) is the reference behind the kit: 17 pages of rules, examples and
sources. It covers code craft, git, CI/CD, Twelve-Factor, distributed systems, databases,
testing, reliability, security, APIs, code review, AI engineering, the named laws, and the
lessons from this repository. It was written without web access, so every source is
listed in [`wiki/Sources.md`](wiki/Sources.md) with a **Verified** column to tick off.
`init` does not copy the wiki into projects; it stays here as the shared reference.

## Use it in a project

```bash
node tools/ci-baseline/bin/ci-baseline.mjs init ../other-project --dry-run   # see what it adds
node tools/ci-baseline/bin/ci-baseline.mjs init ../other-project             # add it; existing files are kept
cd ../other-project
git config core.hooksPath .githooks       # commit messages are checked locally
```

Then:
1. **Fill in the `Makefile` targets marked TODO** (`verify`, `migrate`, `deploy`). They fail
   until you do, on purpose.
2. **Add your toolchain setup** to the `verify` job in `.github/workflows/ci.yml`.
3. **In the repository settings:**
   - Create the `staging` and `production` environments, each with a `BASE_URL` variable
     and the secrets `make migrate` and `make deploy` read.
   - Require the checks in branch protection, with "Require branches to be up to date"
     turned on, and allow squash merges only.
4. **No staging?** Delete the `staging` job and remove it from `production.needs`.

`init` also copies the tool into `.ci-baseline/` in the project. CI runs that pinned copy,
so it needs no download. Re-run `init --force` to update it, and review the diff before
committing.

## What it adds

| File | Purpose |
|---|---|
| `.github/workflows/ci.yml` | PR title → baseline check → verify → build. On `main`, the image is pushed once by digest, then promoted staging → production with migrate, deploy and smoke steps. |
| `Makefile` | `verify`, `build`, `migrate`, `deploy`, `smoke`: the only commands CI calls. |
| `.githooks/commit-msg` | Runs `lint-commit` on every commit. |
| `.github/pull_request_template.md` | One logical change, compatibility, expand/contract, timeouts, rollback. |
| `.github/dependabot.yml` | Weekly grouped updates for Actions and Docker. |
| `.gitattributes`, `.editorconfig`, `.gitignore`, `.env.example` | Line endings, formatting and config hygiene. |
| `docs/CI_CD.md` | The pipeline, where each rule comes from, database changes, releases and rollback. |
| `AGENTS.md`, `CLAUDE.md` | Agent instructions: layout, checks, rules. `CLAUDE.md` imports `AGENTS.md` so every agent reads the same file. |
| `.claude/settings.json` | Shared agent permissions: allows `make verify` and read-only git; denies reading `.env`, `make deploy`, `make migrate` and force-push. |
| `docs/AI_ENGINEERING.md` | Working with agents: context files, the plan → write → specialist review → human verification → record loop, guardrails. Building on models: config, timeouts, output validation, prompt injection, evals in CI, cost limits. |
| `docs/PRODUCTION_READINESS.md` | Distributed-systems checklist: timeouts, retries, idempotency, locks, shutdown, observability. |

## Commands

```
ci-baseline init <dir> [--force] [--dry-run]
ci-baseline check [dir] [--json]          exit 1 if any finding is an error
ci-baseline lint-commit [file] [--title]  reads stdin without a file
```

### `check` rules

| Rule | Level | Catches |
|---|---|---|
| `compose-secret-default` | error | `${DB_PASSWORD:-password}`: a compose file invents a secret when it is unset |
| `example-env-secret` | error | `API_KEY=abc` in `.env.example`; a copied file would run with it |
| `env-not-ignored` | error | A `.env` file that `.gitignore` does not list |
| `no-lockfile` | error | `package.json`, `go.mod`, `Cargo.toml`, `pyproject.toml` or `Gemfile` with no lockfile beside or above it |
| `docker-shell-form` | error | Shell-form `CMD`/`ENTRYPOINT` in the final stage: SIGTERM never reaches the app |
| `no-ci` | error | No CI configuration |
| `docker-root` | warning | The final stage runs as root |
| `docker-unpinned-base` | warning | `FROM node` or `FROM node:latest` |
| `no-makefile`, `no-verify-target` | warning | No single command that CI and people share |
| `no-gitattributes` | warning | Line endings left to each machine |
| `public-secret` | error | `process.env.NEXT_PUBLIC_OPENAI_API_KEY`, or `VITE_…_TOKEN=` in an env file: a key the bundler ships to every browser |
| `claude-local-settings` | error | `.claude/settings.local.json` present but not gitignored |
| `no-agent-instructions` | warning | No `AGENTS.md` or `CLAUDE.md` |
| `hardcoded-model-id` | warning | `'claude-sonnet-…'`, `"gpt-4o"` written into source (tests excluded); it belongs in config |

A variable counts as a secret when its name ends in `PASSWORD`, `PASS`, `SECRET`, `TOKEN`,
`API_KEY`, `PRIVATE_KEY`, `ACCESS_KEY` or `CREDENTIAL(S)`.

### `lint-commit` rules

- **Subject:** `type(scope): summary` with a known type (`build chore ci content docs feat
  fix perf refactor revert style test`). 72 characters or fewer, not counting GitHub's
  ` (#123)`. Imperative ("fix", not "fixed" or "fixes"). No trailing full stop.
- **Body:** a blank line after the subject. Lines wrap at 72; longer lines only warn. URLs,
  trailers and indented lines are exempt.
- **Rejected:** `fixup!` and `squash!` commits.
- **Passed through:** merge and revert messages that git writes itself.

## Tried on this repository

- **Current tree:** `check` finds no errors. It warns that there is no root `Makefile` and
  no root `.gitattributes`.
- **Before PR #131:** on the earlier `docker-compose.yml` and `.env.example`, `check` reports
  both password fallbacks and the three placeholder secrets.
- **History:** `lint-commit --title` rejects 13 of the last 50 subjects on `main`, mostly
  for length.

## Not covered

These need judgement, so they are checklist items in the PR template and
`PRODUCTION_READINESS.md`, not automated checks:
- Timeouts on network calls, including model calls.
- Evals, output validation and prompt-injection defences.
- Whether each AI review finding was checked by a person.
- In-memory state.
- Jobs that must run once.
- Backward-compatible migrations.

The `deploy` target is platform-specific; the comment on it shows examples.

## Tests

```bash
npm test
```
