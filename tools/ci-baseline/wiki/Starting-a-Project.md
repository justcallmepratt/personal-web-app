# Starting a project

The first day decides a lot of what is cheap later. Do these in order.

## Day one

1. **Create the repository with branch protection on `main`:**
   - require a PR
   - require the checks
   - require branches to be up to date
   - allow squash merges only
2. **Install the baseline:**
   ```bash
   node <path-to>/ci-baseline/bin/ci-baseline.mjs init .
   git config core.hooksPath .githooks
   ```
3. **Fill in the `Makefile` targets.** `make verify` must run lint, type check and tests,
   even if there is one test. A pipeline that runs from the first commit stays green.
   One added in month three never catches up.
4. **Fill in `AGENTS.md`:** what the project is, its layout, the check command, and its
   rules. Agents and new people read it first.
5. **Write the first test before the first feature:** a health endpoint and a test for it.
   That gives `make smoke` something to call.
6. **Write `.env.example`:** every setting the app reads, with secrets left blank. The app
   refuses to start without its required secrets ([Twelve-Factor](Twelve-Factor.md) III).
7. **Deploy on day one.** Push "hello world" through staging to production. Deployment
   problems are cheapest when the app is smallest
   ([CI and CD](CI-CD.md): "if it hurts, do it more often").

## Before the first real user

- **Reliability:** an SLO for the one thing users care about most, and an alert on it
  ([Reliability](Reliability-and-Operations.md)).
- **Logs:** structured, to stdout, with a request ID.
- **Network calls:** each has a timeout and a retry policy ([Distributed systems](Distributed-Systems.md)).
- **Migrations:** a migration tool runs them; nobody pastes SQL into a console
  ([Databases](Databases-and-Migrations.md)).
- **Rollback:** tested once on purpose.
- **Dependencies:** Dependabot on, and code scanning on.

## Decisions to write down

Keep a short `docs/decisions/` folder: one file per decision that would surprise a newcomer.
Each file is a few lines: context, decision, consequences. This is Michael Nygard's
Architecture Decision Record format ([Sources](Sources.md)).

## Choosing technology

- **Choose boring technology** (Dan McKinley, *paraphrase*): every team has a few
  innovation tokens. Spend them where the product is different, not on the database.
- **Prefer LTS lines** for runtimes and frameworks. Let non-LTS libraries age a few
  months before adopting a new major version.
- **One language per job,** and as few jobs as the product allows.
- **Start as a monolith with clear modules.** Split a service out when a module needs to
  deploy or scale on its own, not before. Fowler calls this "MonolithFirst".
