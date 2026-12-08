/* Read grants for private Studio images handed over with a draft (Admin "Copy to Teacher").
 *
 * An asset stays ONE row in studio_media_v1 (one blob). A grant row says: this Teacher may read
 * this Admin-owned asset as part of this copied draft. Grants are written only by
 * copyDraftWithGrants, in the same statement that creates the copy.
 * Every reader tolerates a missing grants table (migration not applied yet): it then falls back
 * to the owner-only behaviour that existed before. */
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const missingTable=error=>error?.code==='42P01';

/* Every private asset id a lesson names (image blocks, activity media, ...). */
export function lessonAssetIds(lesson){
  const found=new Set();
  const walk=value=>{
    if(Array.isArray(value))return value.forEach(walk);
    if(!value||typeof value!=='object')return;
    for(const [key,item] of Object.entries(value)){
      if(key==='assetId'&&typeof item==='string'&&UUID.test(item))found.add(item.toLowerCase());
      else walk(item);
    }
  };
  walk(lesson);
  return [...found];
}

/* One statement = one transaction: the copy and its grants are both written or neither is.
 * The draft is inserted only when the Admin owns EVERY referenced asset (checked in the same
 * statement), and grants are inserted only for those assets. */
export async function copyDraftWithGrants(sql,{adminId,teacherId,sourceDraftId,sourceRevision,newId,lesson,assetIds}){
  const rows=await sql`
    WITH wanted AS (SELECT DISTINCT unnest(${assetIds}::uuid[]) AS asset_id),
    owned AS (
      SELECT m.asset_id FROM studio_media_v1 m JOIN wanted w ON w.asset_id=m.asset_id
      WHERE m.owner_id=${String(adminId)} AND m.status IN ('active','archived')),
    verdict AS (SELECT (SELECT count(*) FROM owned)=(SELECT count(*) FROM wanted) AS all_owned),
    new_draft AS (
      INSERT INTO studio_lesson_drafts_v1(lesson_id,owner_user_id,course_profile_id,advanced_skill_id,title,lesson,revision)
      SELECT ${newId},${teacherId},${lesson.courseProfileId},${lesson.advancedSkillId||null},${lesson.title},${JSON.stringify(lesson)}::jsonb,1
      WHERE (SELECT all_owned FROM verdict)
      ON CONFLICT(lesson_id) DO NOTHING RETURNING lesson_id),
    granted AS (
      INSERT INTO studio_media_grants_v1(asset_id,grantee_id,draft_id,granted_by,source_draft_id,source_revision)
      SELECT o.asset_id,${String(teacherId)},${newId},${String(adminId)},${sourceDraftId},${sourceRevision}
      FROM owned o WHERE EXISTS(SELECT 1 FROM new_draft) RETURNING asset_id)
    SELECT (SELECT all_owned FROM verdict) AS all_owned,
           (SELECT count(*) FROM new_draft)::int AS drafts,
           (SELECT count(*) FROM granted)::int AS grants`;
  const r=rows[0]||{};
  return {allOwned:r.all_owned===true||r.all_owned==='t',drafts:Number(r.drafts||0),grants:Number(r.grants||0)};
}

/* Courses: the file a published lesson version may show. `draftId` is the draft of THAT version,
 * so a grant made for one copy never opens images of another draft. Archived assets stay
 * readable (the version that used them keeps working). */
export async function readPublishedAsset(sql,{assetId,publishedBy,draftId}){
  try{
    const [asset]=await sql`SELECT m.blob_path,m.content_type FROM studio_media_v1 m
      WHERE m.asset_id::text=${assetId} AND m.status IN ('active','archived')
        AND (m.owner_id=${publishedBy} OR EXISTS(
          SELECT 1 FROM studio_media_grants_v1 g
          WHERE g.asset_id=m.asset_id AND g.grantee_id=${publishedBy} AND g.draft_id=${draftId}))`;
    return asset||null;
  }catch(error){
    if(!missingTable(error))throw error;
    const [asset]=await sql`SELECT blob_path,content_type FROM studio_media_v1
      WHERE asset_id::text=${assetId} AND owner_id=${publishedBy} AND status IN ('active','archived')`;
    return asset||null;
  }
}

/* Studio: a Teacher opens an Admin image only through a grant that belongs to one of the
 * Teacher's own, still existing, copied drafts. */
export async function readGrantedAsset(sql,{assetId,granteeId}){
  try{
    const [asset]=await sql`SELECT m.blob_path,m.content_type,m.original_name
      FROM studio_media_v1 m
      JOIN studio_media_grants_v1 g ON g.asset_id=m.asset_id
      JOIN studio_lesson_drafts_v1 d ON d.lesson_id=g.draft_id AND d.owner_user_id::text=g.grantee_id
      WHERE m.asset_id::text=${assetId} AND g.grantee_id=${String(granteeId)}
        AND m.status IN ('active','archived') LIMIT 1`;
    return asset||null;
  }catch(error){
    if(missingTable(error))return null;
    throw error;
  }
}
