# 0004. Apply schema changes by hand; Flyway is added but off

- **Status:** Accepted for the current state. [MIGRATIONS_PLAN.md](../MIGRATIONS_PLAN.md) is the proposed successor and is not done: only its PR 1 has landed.
- **Date:** the owner chose the plan's recommendations on 2026-12-04 (MIGRATIONS_PLAN.md; PR #146). The by-hand process is older; the repository's history does not show when it began, so the earliest dated record is the practices review of 2026-12-01 (P6, PR #131).
- **Deciders:** the owner

## Context

The API runs Hibernate with `ddl-auto: validate`, so it does not start if a table or
column it maps is missing, and Railway deploys `main` on every push. Nothing records
which migration scripts have run, and `supabase/init.sql` and `supabase/migrations/`
are kept in step by hand (MIGRATIONS_PLAN.md, "The problem today").

## Decision

Today:

- Schema changes are dated, re-runnable scripts in `supabase/migrations/`, pasted into the
  Supabase SQL editor **before** the pull request that needs them is merged. A new
  database is built from `supabase/init.sql`.
- Flyway is in the API but off: `spring.flyway.enabled` is `${FLYWAY_ENABLED:false}`.
  `V1__baseline.sql` is an exact copy of `init.sql`, with `baseline-on-migrate` at
  version 1. Flyway has never run in production (no `flyway_schema_history` table;
  checked 2026-12-05).

Decided with the plan (2026-12-04): Flyway runs when the API starts, `init.sql` is deleted
after the switch, and RLS policies live in the migrations. The rollout is PR 1 (done), the
owner's check that V1 matches production, the owner setting `FLYWAY_ENABLED=true`, then
PR 2, which makes Flyway the only source.

## Consequences

Good:

- No new moving part in production until V1 is checked against the live schema.
- Switching Flyway on is reversible by unsetting the variable.
- `PostgresFlywayTest` covers an empty database and one built from `init.sql`.

Bad:

- A migration merged before its script has run fails the new deployment at startup with a
  schema-validation error. The fix is to run the script and redeploy by hand.
- Until Flyway is on, nothing records which scripts have run, so each script ships with a
  check query.
- Two sources of schema (`init.sql`, `V1__baseline.sql`) must match; `FlywayConfigTest`
  fails if they differ.

## Alternatives considered

From MIGRATIONS_PLAN.md:

- Where Flyway runs: (a) when the API starts, chosen for now; (b) a Railway pre-deploy
  command, the stricter twelve-factor XII answer, to be used if startup time matters; (c)
  a separate one-off job.
- `supabase/init.sql`: delete it, or generate it from the migrations. Delete was chosen.
- RLS policies: in the migrations, or set by hand in Supabase. In the migrations was chosen.

## Links

- [MIGRATIONS_PLAN.md](../MIGRATIONS_PLAN.md)
- [DEPLOYMENT.md, Schema and migrations](../DEPLOYMENT.md#schema-and-migrations)
- [PRACTICES_REVIEW_2026-12.md](../PRACTICES_REVIEW_2026-12.md): P6
- [PR #134](https://github.com/justcallmepratt/personal-web-app/pull/134) (the plan), [PR #146](https://github.com/justcallmepratt/personal-web-app/pull/146) (Flyway, off)
- [`supabase/init.sql`](../../supabase/init.sql), [`supabase/migrations/`](../../supabase/migrations/),
  [`backend/src/main/resources/db/migration/`](../../backend/src/main/resources/db/migration/)
