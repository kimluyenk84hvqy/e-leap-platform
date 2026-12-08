-- Status: the owner reported this applied on Neon Preview (2026-12-08). Evidence on the database itself:
-- GET /api/research/bootstrap → contentStorage.publicationsSlotCheck must read "any-slot (20261208 applied)".
-- The original table only accepts two shell_id values (B2 U4.1 / U4.2), so
-- publishing any other Course slot fails at the database even though the API
-- now resolves slots from the Course Profile registry.
-- Replaces the hard-coded list with the shared slot format; the API still
-- validates course, unit and lesson against the registry and course progression.
-- Rollback: re-add the original two-value CHECK (only safe while no other slot is published).
BEGIN;
ALTER TABLE studio_course_publications_v1 DROP CONSTRAINT IF EXISTS studio_course_publications_v1_shell_id_check;
ALTER TABLE studio_course_publications_v1 ADD CONSTRAINT studio_course_publications_v1_shell_id_check
  CHECK (shell_id ~ '^[a-z0-9]+(-[a-z0-9]+)*-u[0-9]{2}-l[0-9]{2}$');
COMMIT;
