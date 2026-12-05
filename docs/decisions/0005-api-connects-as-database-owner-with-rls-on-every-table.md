# 0005. The API connects as the database owner; RLS on every table; anon and authenticated get nothing

- **Status:** Accepted. Row level security on every table: 2026-11-24 (PR #115). Privileges revoked from `anon` and `authenticated` as a second layer: 2026-12-05 (PR #163).
- **Deciders:** the owner

## Context

Supabase's Data API (PostgREST) exposes `public` tables to the `anon` and `authenticated`
roles. Only the API reads these tables, including `messages`, which holds visitors' names
and addresses (`supabase/init.sql`, comment above the RLS statements). The ECC review of
2026-11-24 found the live database fine, with RLS on every table, but `init.sql` had RLS
on only some tables, so a database rebuilt from it would have exposed `messages` to the
anon key. The security check of 2026-12-05 found that `anon` and `authenticated` held every
privilege on all eight `public` tables (Supabase's default grants), so RLS was the only
barrier.

## Decision

- The API connects as the table owner, which RLS does not restrict.
- RLS is on for every table, with no permissive policy for `anon` or `authenticated`.
  `PostgresPersistenceTest` checks this.
- Privileges on tables, sequences and routines in `public` are revoked from `anon` and
  `authenticated`, and default privileges are changed so new objects grant them nothing
  (`supabase/migrations/2026-12-05_revoke_api_roles.sql`, carried in `init.sql` and the
  Flyway baseline).

## Consequences

Good:

- The revoke is a second layer behind RLS (PR #163). On the live database, table grants went from 112 to 0 (PR #163; SECURITY_REVIEW.md follow-up).
- The API is unaffected, because it is the owner.

Bad:

- The revoke script must be run by hand, as `postgres`, last on a new or restored database
  (DEPLOYMENT.md).
- The migration does not change `USAGE` on schema `public`, the `kafka_demo` schema, or
  default privileges set for `supabase_admin` (PR #163).

## Alternatives considered

The repository does not record alternatives to this design. It records the earlier state
that PR #163 replaced: RLS as the only barrier.

## Links

- [PR #115](https://github.com/justcallmepratt/personal-web-app/pull/115), [PR #163](https://github.com/justcallmepratt/personal-web-app/pull/163)
- [SECURITY_REVIEW.md](../SECURITY_REVIEW.md), "2026-12-05 follow-up"
- [ECC_REVIEW_2026-11.md](../ECC_REVIEW_2026-11.md): items 2 and 33, and the "RLS off" note
- [DEPLOYMENT.md, Schema and migrations](../DEPLOYMENT.md#schema-and-migrations)
- [AGENTS.md, Rules](../../AGENTS.md#rules): the Database rule
- [`supabase/init.sql`](../../supabase/init.sql) and
  [`supabase/migrations/2026-12-05_revoke_api_roles.sql`](../../supabase/migrations/2026-12-05_revoke_api_roles.sql)
