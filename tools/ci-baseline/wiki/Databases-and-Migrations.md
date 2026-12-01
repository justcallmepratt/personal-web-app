# Databases and migrations

## Rules

1. **Migrations are code:** versioned files, run by a tool, in the pipeline, before the new
   app version starts.
2. **Every migration works with the old and the new code.** Expand first, contract in a
   later release.
3. **The schema file for a new database and the migrations stay in step.** CI builds a
   fresh database from the files and runs the tests against it.
4. **Validate on start:** the app refuses to start against a schema it doesn't match
   (`ddl-auto: validate`).
5. **Least privilege:** the app's role owns only what it needs. Row-level security is on for
   every table that a public role can reach.
6. **Store time as instants** (`timestamptz`), and money as integers or decimals, never floats.

## Expand and contract (Parallel Change)

Fowler's *ParallelChange* bliki (after Danilo Sato) splits a breaking change into three phases:
1. **Expand:** add the new shape beside the old.
2. **Migrate:** move callers and data to the new shape.
3. **Contract:** remove the old shape once nothing uses it.

Example: rename `users.name` to `users.full_name` without downtime.

```sql
-- Release N (expand): add, backfill, keep both in sync.
ALTER TABLE users ADD COLUMN full_name text;
UPDATE users SET full_name = name WHERE full_name IS NULL;   -- batch this on big tables
-- App N writes both columns, reads name.

-- Release N+1 (migrate): app reads full_name, still writes both.

-- Release N+2 (contract): nothing reads name any more.
ALTER TABLE users DROP COLUMN name;
```

At every step the previous app version still works. That is what makes
rollback and rolling deploys safe.

## Evolutionary database design

Pramod Sadalage and Martin Fowler's article (2003, revised 2016) *(paraphrase)*:
- **Everything is a migration,** including reference data.
- **Each developer has their own database instance.**
- **Integrate database changes continuously,** like code.
- **The database and the app evolve together, in small steps.**

## Tools

| Stack | Tool |
|---|---|
| Java / Spring | Flyway or Liquibase |
| Node | Prisma Migrate, Knex, node-pg-migrate, Drizzle Kit |
| Python | Alembic (SQLAlchemy), Django migrations |
| Supabase | `supabase migration new` and `supabase db push` |

Whatever the tool: it records which migrations ran, runs them in order, and fails loudly.
`make migrate` calls it.

## Safe migrations on large tables

- **Adding a column:** nullable or with a constant default is cheap on modern Postgres.
- **Adding an index:** `CREATE INDEX CONCURRENTLY` (outside a transaction).
- **Adding a constraint:** add it as `NOT VALID`, then `VALIDATE CONSTRAINT` separately.
- **Backfill in batches:** one huge `UPDATE` locks rows and bloats the table.
- **Set `lock_timeout`** so a migration waiting on a lock fails instead of queuing every
  query behind it.

## Locks for jobs that must run once

The advisory-lock example is in [Distributed systems](Distributed-Systems.md#run-once-locks).

## Row-level security

On Supabase or any database reachable with a public key:
- turn RLS on for **every** table
- give the public role no policies unless a table is meant to be public
- test it: this repository's `PostgresPersistenceTest` fails if any table has RLS off

## Time zones

This repository uses `LocalDateTime` and `TIMESTAMP` without a time zone (ECC review #24).
It works as long as the JVM and the database share a zone. Use `timestamptz` and `Instant`
from the start, and the question never comes up.

## Lessons from this repository

Migrations were pasted into the Supabase SQL editor before merge. Nothing recorded which
had run, and `ddl-auto: validate` stopped the API from starting when one was missed. The
baseline makes `make migrate` a pipeline step.
