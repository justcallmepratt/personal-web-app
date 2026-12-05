-- Test-only: init.sql defines no function in public, so without this the check that anon and
-- authenticated cannot execute routines in public would pass on an empty set. Created before
-- init.sql runs, with PostgreSQL's default EXECUTE grant to PUBLIC, so init.sql has to revoke it.
CREATE FUNCTION public.postgres_it_probe() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
