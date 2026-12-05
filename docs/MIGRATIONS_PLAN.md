# Migrations plan (practices review P6)

**Status:** PR 1 is done (Flyway added, switched off). Next is the owner's schema check
(step 2), then PR 2. The owner chose the recommendation for all three decisions below.
It answers P6 in [PRACTICES_REVIEW_2026-12.md](PRACTICES_REVIEW_2026-12.md).

## The problem today

- Schema changes live in two places: `supabase/init.sql` (a new database) and
  `supabase/migrations/*.sql` (the existing one). AGENTS.md says to keep them in step by hand.
- Migrations are pasted into the Supabase SQL editor before the PR merges
  ([DEPLOYMENT.md](DEPLOYMENT.md#schema-and-migrations)).
- Nothing records which migrations have run. If one is missed, Railway deploys the new
  API, Hibernate's `ddl-auto: validate` fails, and the API does not start.

## Proposal: Flyway, owned by the API

Flyway fits because the API is Spring Boot and already validates the schema on start. It
records each applied migration in a `flyway_schema_history` table, runs pending ones in
order, takes a database lock while it migrates (so two instances can't run it at once),
and fails loudly.

### Shape after the change

```
backend/src/main/resources/db/migration/
  V1__baseline.sql          the current schema: today's init.sql, RLS and policies included
  V2__<next change>.sql     every later change, expand/contract only
```

- `supabase/init.sql` and `supabase/migrations/` are retired: `V1__baseline.sql` plus
  later versions are the only source. AGENTS.md's "keep the two in step" rule goes away.
- The Postgres tests (`PostgresPersistenceTest` and the others) stop mounting `init.sql`
  into the container. They let Flyway build the schema, so the tests run exactly what
  production runs. The RLS check stays.
- Flyway is limited to the `public` schema, so it never touches Supabase's own schemas
  (`auth`, `storage`, ...).

### Rollout

1. **PR 1: add Flyway, switched off.** *Done.*
   - `spring-boot-starter-flyway` and `flyway-database-postgresql` (Flyway 12.11, managed by Boot 4.2).
   - `backend/src/main/resources/db/migration/V1__baseline.sql`: an exact copy of `init.sql`.
     `FlywayConfigTest` fails if the two differ, until `init.sql` is retired.
   - `application.yml`:
     - `spring.flyway.enabled: ${FLYWAY_ENABLED:false}`
     - `baseline-on-migrate: true`
     - `baseline-version: 1`
     - `schemas: public`
   - `afterMigrate.sql` turns RLS on for `flyway_schema_history`, so Supabase's anon role
     can't read Flyway's own table either.
   - `PostgresFlywayTest` covers both real cases:
     - **an empty database:** the API starts, V1 builds the schema, Hibernate's `validate`
       passes, and RLS is on everywhere
     - **a database built from `init.sql`, as production was:** switching Flyway on records
       the baseline and runs nothing
2. **Owner: check that V1 matches production.** Flyway has never run in production: there
   is no `flyway_schema_history` table, and the scripts then in `supabase/migrations/`
   were applied by hand (state checked 2026-12-05, recorded in
   [DEPLOYMENT.md](DEPLOYMENT.md#schema-and-migrations)). So the live schema is whatever
   those scripts and `init.sql` produced, and V1 is only a copy of `init.sql`; this step
   is the first comparison of the two. Compare a schema-only dump of the live
   database with a database built from V1, for example with `pg_dump --schema-only
   --schema=public` against both and a diff. Any difference is fixed in V1 first.
3. **Owner: switch it on.** Set `FLYWAY_ENABLED=true` on the Railway service and redeploy.
   The live database has no history table, so Flyway baselines it: it records V1 as
   already applied and runs nothing. Rollback is unsetting the variable.
4. **PR 2: make Flyway the only source.**
   - Move the three Postgres tests from `init.sql` onto Flyway. They also check that the
     dated `supabase/migrations/` scripts are re-runnable; those checks go with the scripts.
   - Delete `supabase/init.sql` and `supabase/migrations/`.
   - Default `FLYWAY_ENABLED` to true.
   - From then on, a schema change is a `V<n>__*.sql` file in the PR, applied when the API
     starts. Nobody pastes SQL by hand.
5. **Docs (with PR 2):** update DEPLOYMENT.md (its "Schema and migrations" section: the
   scripts, checks and run steps go), AGENTS.md (Database rules) and CODEBASE_STRUCTURE.md.

### Every migration after this: expand, then contract

The old API keeps serving while the new one starts, and a rollback runs old code against
the new schema. So each `V<n>` must work with both versions:
- **Expand:** add the new column or table, nullable or with a default.
- **Migrate:** backfill, then switch reads to the new shape.
- **Contract:** in a later release, once no running code uses the old shape, drop it.

The kit's `docs/CI_CD.md` ("Database changes") and the engineering wiki's databases page
have worked examples.

## Decisions (made 2026-12-04: the recommendation in each row)

| Question | Options | Recommendation |
|---|---|---|
| Where does Flyway run? | (a) when the API starts, (b) a Railway pre-deploy command, (c) a separate one-off job | **(a)** for now: one instance, Flyway's own lock makes it safe, and it needs no new Railway setup. Move to (b) if startup time matters. (b) is the stricter twelve-factor XII answer |
| Keep `supabase/init.sql`? | Delete it, or generate it from the migrations | **Delete** after PR 2: one source of truth |
| Who owns RLS policies? | In the migrations, or set by hand in Supabase | **In the migrations**, as `init.sql` does today, so `PostgresPersistenceTest` keeps checking them |

## Risks

- **V1 differs from production.** Step 2 exists for this. `baseline-on-migrate` trusts
  that V1 describes what is already there.
- **A long migration delays startup** past Railway's 60 s health check. Keep migrations
  small, and add indexes with `CREATE INDEX CONCURRENTLY` in their own migration, outside
  a transaction (`-- flyway:executeInTransaction=false`, *verify for the Flyway version used*).
- **The pooler.** Flyway's DDL and its lock work over the session pooler (port 5432),
  which the API already uses. A transaction-mode pooler (port 6543) would not work.
