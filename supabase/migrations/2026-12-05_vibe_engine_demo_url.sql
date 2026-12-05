-- Links the Vibe Engine project to its live retro-desktop demo,
-- matching frontend/src/content/index.ts. Safe to run more than once.
UPDATE projects
SET demo_url = 'https://vibe-engine-xp-demo.vercel.app'
WHERE title = 'Vibe Engine';
