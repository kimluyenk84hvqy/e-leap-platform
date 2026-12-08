-- ADDITIVE migration: read grants for private Studio images handed over with a draft.
-- Why: Copy to Teacher copies the lesson JSON, so the copy still names the Admin's assetIds.
-- Images are served only to the owner (Studio) or to the publisher of the lesson version
-- (Courses). A grant lets the receiving Teacher read exactly the Admin's images that belong to
-- the handed-over draft, without copying the file: one blob in Vercel Blob, one asset id.
--
-- Precondition: studio_media_v1 exists (created by api/studio-media.js). Run on the Neon QA
-- branch first (see docs/qa/MEDIA-GRANTS-HANDOVER.md), never on Production without sign-off.
-- Rollback: DROP TABLE studio_media_grants_v1; (only removes the read rights; no image,
-- draft or publication is touched. The code falls back to owner-only reads when the table is
-- missing, and Copy to Teacher refuses to copy drafts with private images until it exists.)
BEGIN;

CREATE TABLE IF NOT EXISTS studio_media_grants_v1 (
  asset_id        uuid        NOT NULL REFERENCES studio_media_v1(asset_id),
  grantee_id      text        NOT NULL,   -- the Teacher who received the copy
  draft_id        text        NOT NULL,   -- the Teacher's copy; the grant is useless for any other draft
  granted_by      text        NOT NULL,   -- the Admin who owns the asset
  source_draft_id text        NOT NULL,   -- the Admin draft it was copied from
  source_revision integer     NOT NULL CHECK (source_revision > 0),
  granted_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (asset_id, grantee_id, draft_id),
  CHECK (grantee_id <> granted_by)
);
CREATE INDEX IF NOT EXISTS studio_media_grants_v1_grantee_idx
  ON studio_media_grants_v1 (grantee_id, draft_id);

COMMIT;

-- Verification (read-only):
-- SELECT count(*) FROM studio_media_grants_v1;
-- SELECT g.draft_id, count(*) FROM studio_media_grants_v1 g GROUP BY 1;   -- 8 per handed-over U4.1 copy
