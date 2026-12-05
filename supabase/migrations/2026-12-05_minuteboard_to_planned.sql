-- MinuteBoard was an idea, never built. It moves from the projects list to
-- "In the works" (plannedProjects in frontend/src/content/index.ts, which the
-- API never serves). Removes its row and closes the gap in sort_order.
-- Run once, in one transaction.
BEGIN;

DO $$
BEGIN
  IF (SELECT count(*) FROM projects WHERE title = 'MinuteBoard') <> 1 THEN
    RAISE EXCEPTION 'expected exactly one MinuteBoard row; nothing changed';
  END IF;
END $$;

UPDATE projects SET sort_order = sort_order - 1
WHERE sort_order > (SELECT sort_order FROM projects WHERE title = 'MinuteBoard');

DELETE FROM projects WHERE title = 'MinuteBoard';

COMMIT;
