-- Database initialization — matches JPA entity definitions exactly
-- Used by Docker Compose (supabase/postgres image) for local development

-- profile
CREATE TABLE IF NOT EXISTS profile (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    tagline     VARCHAR(255),
    bio         TEXT,
    email       VARCHAR(255),
    location    VARCHAR(255),
    avatar_url  VARCHAR(500),
    cv_url      VARCHAR(500),
    tech_stack  JSONB NOT NULL DEFAULT '[]',
    socials     JSONB NOT NULL DEFAULT '{}',
    skills      JSONB NOT NULL DEFAULT '[]',
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- projects
CREATE TABLE IF NOT EXISTS projects (
    id               BIGSERIAL PRIMARY KEY,
    title            VARCHAR(255) NOT NULL,
    description      TEXT,
    long_description TEXT,
    tags             JSONB NOT NULL DEFAULT '[]',
    stack            JSONB NOT NULL DEFAULT '[]',
    demo_url         VARCHAR(500),
    repo_url         VARCHAR(500),
    image_url        VARCHAR(500),
    featured         BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order       INT NOT NULL DEFAULT 0,
    created_at       TIMESTAMP NOT NULL DEFAULT NOW()
);

-- experience
CREATE TABLE IF NOT EXISTS experience (
    id           BIGSERIAL PRIMARY KEY,
    company      VARCHAR(255) NOT NULL,
    role         VARCHAR(255) NOT NULL,
    location     VARCHAR(255),
    start_date   DATE NOT NULL,
    end_date     DATE,
    current      BOOLEAN NOT NULL DEFAULT FALSE,
    description  TEXT,
    highlights   JSONB NOT NULL DEFAULT '[]',
    technologies JSONB NOT NULL DEFAULT '[]',
    sort_order   INT NOT NULL DEFAULT 0
);

-- messages
CREATE TABLE IF NOT EXISTS messages (
    id       BIGSERIAL PRIMARY KEY,
    name     VARCHAR(255) NOT NULL,
    email    VARCHAR(255) NOT NULL,
    subject  VARCHAR(255) NOT NULL,
    body     TEXT NOT NULL,
    read     BOOLEAN NOT NULL DEFAULT FALSE,
    sent_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Supabase's Data API (PostgREST) exposes public tables to the anon and authenticated
-- roles. Only the API reads these tables, and it connects as the owner, which row level
-- security does not restrict. With RLS on and no permissive policy, those roles get
-- nothing, including the visitors' names and addresses in messages. The live database
-- already has this, plus an explicit deny-all policy; a database built from this file
-- now matches it.
ALTER TABLE profile    ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects   ENABLE ROW LEVEL SECURITY;
ALTER TABLE experience ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages   ENABLE ROW LEVEL SECURITY;

-- content_suggestions: proposed changes to profile, experience and project fields.
-- Nothing here is public; a row only changes the tables above when the owner accepts it.
-- current_value and proposed_value hold JSON text (a string, or an array of strings).
-- An existing database gets this table from
-- supabase/migrations/2026-11-21_content_suggestions.sql; keep the two definitions in step.
CREATE TABLE IF NOT EXISTS content_suggestions (
    id             BIGSERIAL PRIMARY KEY,
    target_type    VARCHAR(20)  NOT NULL CHECK (target_type IN ('profile', 'experience', 'project')),
    target_id      BIGINT       NOT NULL,
    field          VARCHAR(50)  NOT NULL,
    current_value  TEXT,
    proposed_value TEXT         NOT NULL,
    reason         VARCHAR(500) NOT NULL,
    source         VARCHAR(50)  NOT NULL DEFAULT 'manual',
    status         VARCHAR(20)  NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'accepted', 'rejected', 'superseded')),
    created_at     TIMESTAMP    NOT NULL DEFAULT NOW(),
    decided_at     TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_content_suggestions_status_created
    ON content_suggestions (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_suggestions_target
    ON content_suggestions (target_type, target_id, field);

-- Private data: with row level security on and no policies, Supabase's public Data API
-- roles (anon, authenticated) cannot read or write this table. The API connects as the
-- table owner, which row level security does not restrict.
ALTER TABLE content_suggestions ENABLE ROW LEVEL SECURITY;

-- market_research_runs / market_role_totals / market_skill_counts: the weekly job-market
-- summary, broken down by target role.
-- One run row per week (week_start is the Monday, UTC). Only counts are kept: no listing
-- text, listing ids or links are stored. An existing database gets these tables from
-- supabase/migrations/2026-11-21_market_research.sql; keep the two definitions in step.
CREATE TABLE IF NOT EXISTS market_research_runs (
    id                  BIGSERIAL PRIMARY KEY,
    week_start          DATE         NOT NULL UNIQUE,
    status              VARCHAR(20)  NOT NULL CHECK (status IN ('completed', 'failed')),
    listings_examined   INTEGER      NOT NULL DEFAULT 0 CHECK (listings_examined >= 0),
    companies_queried   INTEGER      NOT NULL DEFAULT 0 CHECK (companies_queried >= 0),
    api_calls           INTEGER      NOT NULL DEFAULT 0 CHECK (api_calls >= 0),
    suggestions_created INTEGER      NOT NULL DEFAULT 0 CHECK (suggestions_created >= 0),
    error               VARCHAR(500),
    started_at          TIMESTAMP    NOT NULL DEFAULT NOW(),
    finished_at         TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- How many listings of each target role were examined that week. role is the id from
-- backend/src/main/resources/market/roles.json (for example 'software-developer').
CREATE TABLE IF NOT EXISTS market_role_totals (
    id                BIGSERIAL PRIMARY KEY,
    run_id            BIGINT      NOT NULL REFERENCES market_research_runs (id) ON DELETE CASCADE,
    role              VARCHAR(50) NOT NULL,
    listings_examined INTEGER     NOT NULL CHECK (listings_examined >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_market_role_totals_run_role
    ON market_role_totals (run_id, role);

-- How many of that week's examined listings of a role mentioned each skill.
CREATE TABLE IF NOT EXISTS market_skill_counts (
    id                 BIGSERIAL PRIMARY KEY,
    run_id             BIGINT       NOT NULL REFERENCES market_research_runs (id) ON DELETE CASCADE,
    skill              VARCHAR(100) NOT NULL,
    listings_mentioned INTEGER      NOT NULL CHECK (listings_mentioned > 0),
    role               VARCHAR(50)  NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_market_skill_counts_run_role_skill
    ON market_skill_counts (run_id, role, skill);

ALTER TABLE market_research_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_role_totals   ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_skill_counts  ENABLE ROW LEVEL SECURITY;

-- indexes
CREATE INDEX IF NOT EXISTS idx_projects_featured  ON projects(featured);
CREATE INDEX IF NOT EXISTS idx_projects_sort      ON projects(sort_order);
CREATE INDEX IF NOT EXISTS idx_experience_sort    ON experience(sort_order);
CREATE INDEX IF NOT EXISTS idx_messages_sent_at   ON messages(sent_at DESC);

-- GIN indexes on JSONB columns (containment queries such as tags @> '["java"]').
-- These exist in the hosted Supabase database; defined here so a fresh database matches it.
CREATE INDEX IF NOT EXISTS idx_projects_tags_gin    ON projects   USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_projects_stack_gin   ON projects   USING GIN (stack);
CREATE INDEX IF NOT EXISTS idx_experience_tech_gin  ON experience USING GIN (technologies);
CREATE INDEX IF NOT EXISTS idx_profile_skills_gin   ON profile    USING GIN (skills);

-- Second layer behind RLS. Supabase grants anon and authenticated every privilege on new
-- public tables by default; nothing here should be reachable through its Data API, so take
-- the grants away, and stop future tables, sequences and functions from getting them.
-- The block does nothing where those roles do not exist. USAGE on the schema stays: the
-- roles need it to resolve names, and without table privileges it exposes nothing.
-- An existing database gets this from supabase/migrations/2026-12-05_revoke_api_roles.sql;
-- keep the two in step.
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
