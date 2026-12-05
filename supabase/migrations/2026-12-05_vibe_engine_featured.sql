-- Adds Vibe Engine as a featured project to the production `projects` table,
-- matching frontend/src/content/index.ts. Run once, in one transaction.
-- Order after: 1 site, 2 Ledger, 3 Kafka demo, 4 Vibe Engine (new), 5+ the rest.
BEGIN;

-- Stop if it is already there, so a second run changes nothing.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM projects WHERE title = 'Vibe Engine') THEN
    RAISE EXCEPTION 'Vibe Engine already present; nothing changed';
  END IF;
END $$;

UPDATE projects SET sort_order = sort_order + 1 WHERE sort_order >= 4;

INSERT INTO projects (title, description, long_description, tags, stack, demo_url, repo_url, image_url, featured, sort_order, created_at) VALUES
($c$Vibe Engine$c$,
 $c$Spotify playlists built with Claude agents and music-psychology research: a 55,000-song Apple Music library moved into Spotify, 12 vibe playlists, and party sets ordered on an energy arc. In progress.$c$,
 $c$The first tool, a Python script on the Spotify Web API, compares an Apple Music library with Spotify and adds only the missing songs, matching on title, artist and duration, keeping original and explicit versions, and queueing anything uncertain for review. Every run is a dry run first and can resume after a stop. Next: a local Postgres state store, a reconciler, and weekly chart agents that suggest songs for approval.$c$,
 $c$["Python", "Spotify API", "Claude", "AI Agents"]$c$::jsonb,
 $c$["Python", "spotipy", "Spotify Web API", "Claude", "PostgreSQL"]$c$::jsonb,
 $c$$c$, $c$https://github.com/justcallmepratt/vibe-engine$c$, $c$$c$,
 true, 4, $c$2026-12-05$c$::timestamp);

COMMIT;
