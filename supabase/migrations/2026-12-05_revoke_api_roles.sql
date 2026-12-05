-- Second layer behind row level security: anon and authenticated (Supabase's Data API
-- roles) get no privilege on anything in public. By default Supabase grants them ALL on
-- every public table, so one mistaken policy or one table created without RLS would
-- expose data. The API connects as the owner and is not affected.
-- Run once as postgres in the Supabase SQL editor; running it again changes nothing. On a
-- database without the anon and authenticated roles it does nothing.
-- Not touched: USAGE on schema public (Supabase's own roles resolve names through it, and
-- it exposes nothing without table privileges), RLS and its deny-all policies, and any
-- other schema (kafka_demo belongs to another service).
BEGIN;

DO $$
DECLARE
  api_role text;
  owner_role text;
BEGIN
  -- PostgreSQL grants EXECUTE on every function to PUBLIC, and anon and authenticated are
  -- members of PUBLIC, so revoking from them alone leaves functions callable. Take it away
  -- from PUBLIC; the API connects as the owner and trigger functions need no grant. This
  -- runs with or without the Supabase roles. Functions created later in public are
  -- executable by PUBLIC again by default (a per-schema default cannot remove that), so
  -- each new function must be followed by its own REVOKE EXECUTE ... FROM PUBLIC;
  -- PostgresPersistenceTest enforces it.
  REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA public FROM PUBLIC;
  RAISE NOTICE 'revoked EXECUTE on routines in public from PUBLIC';

  -- Only on Supabase: a plain PostgreSQL (tests, Docker Compose) has neither role.
  FOR api_role IN
    SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') ORDER BY rolname
  LOOP
    EXECUTE format('REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM %I', api_role);
    EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', api_role);
    EXECUTE format('REVOKE ALL ON ALL ROUTINES  IN SCHEMA public FROM %I', api_role);

    -- Objects created later by the roles that normally create them. Supabase sets its
    -- defaults FOR ROLE postgres and FOR ROLE supabase_admin; ALTER DEFAULT PRIVILEGES
    -- FOR ROLE needs membership of that role, so a role we are not a member of is
    -- skipped (with a notice) instead of failing the whole migration.
    FOR owner_role IN
      SELECT rolname FROM pg_roles
      WHERE (rolname = current_user OR rolname IN ('postgres', 'supabase_admin'))
        AND pg_has_role(current_user, oid, 'MEMBER')
      ORDER BY rolname
    LOOP
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON TABLES    FROM %I', owner_role, api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', owner_role, api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', owner_role, api_role);
    END LOOP;
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('postgres', 'supabase_admin') AND NOT pg_has_role(current_user, oid, 'MEMBER')) THEN
    RAISE NOTICE 'default privileges of roles you are not a member of were not changed; run this as postgres (or a member of supabase_admin) to cover them';
  END IF;
END $$;

COMMIT;
