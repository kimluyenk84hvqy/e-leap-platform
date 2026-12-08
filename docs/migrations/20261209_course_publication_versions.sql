-- E-LEAP research traceability: keep every published version of a Courses lesson.
-- Preview database only (Neon host ep-square-term-b35ucjfc). Apply AFTER patch P1 is verified.
-- Additive: one new table + a backfill copy of the current publications. Nothing is changed or deleted.
-- REQUIRED before deploying patch P2: publishing writes the publication and this history row in
-- one statement. Without the table every publish is refused (503 HISTORY_UNAVAILABLE) and nothing
-- is published; Students also cannot Submit a version that is no longer on record.
-- Rollback: DROP TABLE studio_course_publication_versions_v1 (loses the version history).
BEGIN;

CREATE TABLE IF NOT EXISTS studio_course_publication_versions_v1 (
  shell_id text NOT NULL,
  draft_id text NOT NULL,
  draft_revision integer NOT NULL CHECK (draft_revision > 0),
  published_by text NOT NULL,
  lesson jsonb NOT NULL,
  published_at timestamptz NOT NULL,
  PRIMARY KEY (shell_id, draft_id, draft_revision)
);

INSERT INTO studio_course_publication_versions_v1(shell_id,draft_id,draft_revision,published_by,lesson,published_at)
SELECT shell_id,draft_id,draft_revision,published_by,lesson,published_at FROM studio_course_publications_v1
ON CONFLICT (shell_id,draft_id,draft_revision) DO NOTHING;

COMMIT;

-- Verification (read-only):
-- SELECT count(*) FROM studio_course_publication_versions_v1;            -- >= number of published lessons
-- GET /api/research/bootstrap → contentStorage.tables includes studio_course_publication_versions_v1
