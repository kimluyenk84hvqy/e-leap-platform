# Media read grants for Copy to Teacher (migration 20261209_studio_media_grants.sql)

One image = one `studio_media_v1` row = one blob. A grant row `(asset_id, grantee_id, draft_id)` lets the
receiving Teacher read that Admin-owned image **as part of that one copied draft**. Only
`copyDraftToTeacher` writes grants, in the same SQL statement as the Teacher draft, and only when the
Admin owns every private asset the draft names (otherwise 422 `ASSET_NOT_OWNED`, nothing written).
Readers: Courses image route (`readPublishedAsset`, owner OR grant for the version's draft; archived stays
readable) and Studio `?open=` (`readGrantedAsset`, needs the Teacher's own existing draft). Missing table
(42P01): readers fall back to owner-only; copying a draft with images returns 503 `MIGRATION_PENDING`.

## Run on the Neon QA branch first (never straight on Production)
1. Create a throwaway branch from the Studio Preview branch; run the migration file; run it a second time (must only print NOTICE "already exists").
2. `SELECT to_regclass('studio_media_grants_v1');` -> not null.
3. As Admin: Copy to Teacher for `lesson-mwxnq8d5-4iia7`; then `SELECT count(*) FROM studio_media_grants_v1 WHERE source_draft_id='lesson-mwxnq8d5-4iia7';` -> 8.
4. Teacher opens the copy in Studio: 8 images visible. Teacher publishes to B2 U4.1; Student opens: 8 images load; network shows 200 for each `?image=` request.
5. Teacher saves R2 (replace one image, remove one); a Student still on R1 reloads images of R1 -> 200.
6. Try an asset id outside the draft with the Teacher session (`?open=`) -> 404.
7. Rollback: `DROP TABLE studio_media_grants_v1;` (read rights only).
