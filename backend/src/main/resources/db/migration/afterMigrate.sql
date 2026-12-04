-- Flyway callback: runs after every migrate. Flyway creates its history table in public
-- without row level security, and Supabase exposes public tables to its anon role.
-- Every table keeps RLS on with no policies, so anon gets nothing (AGENTS.md, Database).
ALTER TABLE IF EXISTS flyway_schema_history ENABLE ROW LEVEL SECURITY;
