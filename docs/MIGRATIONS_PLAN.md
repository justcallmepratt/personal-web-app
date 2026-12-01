# Migrations plan (practices review P6)

**Status:** proposal. Nothing here is implemented, and it needs the owner's go-ahead. It
answers P6 in [PRACTICES_REVIEW_2026-12.md](PRACTICES_REVIEW_2026-12.md).

## The problem today

- Schema changes live in two places: `supabase/init.sql` (a new database) and
  `supabase/migrations/*.sql` (the existing one). AGENTS.md says to keep them in step by hand.
- Migrations are pasted into the Supabase SQL editor before the PR merges
  ([DEPLOYMENT.md](DEPLOYMENT.md), "run the migration before merging").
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

1. **PR 1: add Flyway, switched off.**
   - Add the Boot 4 Flyway starter and `flyway-database-postgresql`. Spring Boot 4 splits
     auto-configuration into modules, so check the exact artifact names against the Boot
     4.2 docs when adding them.
   - Add `V1__baseline.sql`, generated from `init.sql`.
   - Set `spring.flyway.enabled=false` in `application.yml`.
   - Switch the Postgres tests to Flyway.
   - CI proves that V1 builds a schema Hibernate accepts and that RLS is on everywhere.
2. **Owner: check that V1 matches production.** Compare a schema-only dump of the live
   database with a database built from V1, for example with `pg_dump --schema-only
   --schema=public` against both and a diff. Any difference is fixed in V1 first.
3. **PR 2: switch it on for production.**
   - Set `spring.flyway.enabled=true`, `spring.flyway.baseline-on-migrate=true` and
     `spring.flyway.baseline-version=1`.
   - On the existing database, Flyway records V1 as already applied and runs nothing.
     On a new database, it runs V1.
   - From then on, a schema change is a `V<n>__*.sql` file in the PR, applied when the API
     starts. Nobody pastes SQL by hand.
4. **Docs:** update DEPLOYMENT.md (remove the "run the migration before merging" sections),
   AGENTS.md (Database rules) and CODEBASE_STRUCTURE.md.

### Every migration after this: expand, then contract

The old API keeps serving while the new one starts, and a rollback runs old code against
the new schema. So each `V<n>` must work with both versions:
- **Expand:** add the new column or table, nullable or with a default.
- **Migrate:** backfill, then switch reads to the new shape.
- **Contract:** in a later release, once no running code uses the old shape, drop it.

The kit's `docs/CI_CD.md` ("Database changes") and the engineering wiki's databases page
have worked examples.

## Decisions for the owner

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
