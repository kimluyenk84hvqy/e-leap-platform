-- E-LEAP content management (Courses: Add, Rename, Move, Reorder, Hide, Archive, Publish, Add Resource).
-- Preview database only (Neon project jolly-water-29205068, branch br-holy-surf-b3fhwfih, host ep-square-term-b35ucjfc).
-- The API (server/research/content.js) creates these with IF NOT EXISTS on first use, so applying
-- this file by hand is optional; it is here so the schema is reviewed and reproducible.
-- Additive only: no existing table, column or row is changed. Rollback: DROP the two new tables
-- (only if no resource or audit row must be kept).

CREATE TABLE IF NOT EXISTS platform_shell_state (            -- already used since R4 (overlay of Courses shells)
  scope TEXT PRIMARY KEY,
  shells JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_resources_v1 (
  resource_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shell_id TEXT NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('file','link')),
  asset_id UUID,                                             -- studio_media_v1 private file of the owner
  url TEXT,                                                  -- https only (checked by the API)
  owner_user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','hidden','archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((kind='file' AND asset_id IS NOT NULL) OR (kind='link' AND url IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS platform_resources_v1_shell_idx ON platform_resources_v1(shell_id,status);

CREATE TABLE IF NOT EXISTS platform_content_audit_v1 (
  audit_id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_user_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- Verification (read-only). Expected: the CHECK uses the any-slot regular expression.
-- SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
--  WHERE conrelid='public.studio_course_publications_v1'::regclass AND contype='c';
-- The same answer is shown without SQL at GET /api/research/bootstrap → contentStorage (Preview only).
-- Before first use, check that the overlay is not an old whole-catalog snapshot:
-- SELECT jsonb_array_length(shells) FROM platform_shell_state WHERE scope='global';  -- expected 0 or a few entries
