import {getResearchDb,isBoundToExpectedPreviewDatabase} from '../_research-db.js';
import {studioPermissions} from './studio-entitlement.js';
import {lessonAssetIds,copyDraftWithGrants,missingTable} from './media-grants.js';
import {requireAuth,requireSameOrigin} from '../_auth.js';
import {carryServerDesignState,approveDesignGate,approveShortenedStage,readHandedOverDraft} from './design-approvals.js';
import {courseProfileById,validateCourseIdentity,skillTagIssues} from '../../assets/js/authoring/course-profile-registry.js';
const fail=(res,status,error,code)=>res.status(status).json({ok:false,error,code});
const goodId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{4,120}$/.test(v);
export function validateServerLesson(lesson){
 const errors=[];
 if(!lesson||typeof lesson!=='object'||Array.isArray(lesson))return ['Invalid lesson object'];
 if(!goodId(lesson.id))errors.push('Invalid lesson identifier');
 if(lesson.status!=='draft')errors.push('Only draft lessons may be stored');
 if(!Array.isArray(lesson.screens)||!lesson.screens.length||lesson.screens.length>100)errors.push('Invalid slide count');
 if(typeof lesson.title!=='string'||!lesson.title.trim()||lesson.title.length>180)errors.push('Invalid lesson title');
 if(lesson.resourceBank||lesson.screens?.some(s=>s?.sourceReviewDraft||s?.resourceStage))errors.push('Restricted source-review content cannot be synchronized');
 const profile=courseProfileById(lesson.courseProfileId);
 if(!profile||profile.availability!=='active')errors.push('A valid active Course Profile ID is required');
 if(profile&&lesson.courseLabel!==profile.label)errors.push('Course name and ID mismatch');
 if(profile?.kind==='skills'&&validateCourseIdentity(lesson).some(e=>e.includes('Advanced Skills')))errors.push('Invalid Advanced Skills destination');
 if(profile?.kind!=='skills'&&lesson.advancedSkillId)errors.push('Skill path cannot be mixed with a textbook');
 if(profile?.kind==='skill-area'&&lesson.courseLibraryShellId!==profile.shellId)errors.push('Skill-area destination mismatch');
 errors.push(...skillTagIssues(lesson.skillTags));
 if(lesson.courseLessonKey!==undefined&&(typeof lesson.courseLessonKey!=='string'||
   lesson.courseLessonKey.toLowerCase()!==`${lesson.courseProfileId}:${lesson.lessonNumber}`.toLowerCase()))
  errors.push('Course lesson key must match the course and lesson number');
 try{if(JSON.stringify(lesson).length>350000)errors.push('Lesson exceeds 350 KB limit')}catch{errors.push('Lesson cannot be serialized')}
 return errors;
}
/* Admin hands a draft to a Teacher: a NEW draft owned by the Teacher (revision 1) with
 * copiedFrom = {draftId, revision, ownerUserId, by, at}. The original draft and its revisions
 * stay untouched. A copy may later replace a publication of the draft it was copied from. */
export async function copyDraftToTeacher(sql,user,body,res,{env=process.env}={}){
 if(user.role!=='admin')return fail(res,403,'Only an Admin can hand a draft to a Teacher','FORBIDDEN');
 const draftId=String(body?.draftId||''),email=String(body?.teacherEmail||'').trim().toLowerCase();
 if(!goodId(draftId)||!/^[^@\s]+@[^@\s]+$/.test(email))return fail(res,400,'draftId and teacherEmail are required','INVALID');
 const [source]=await sql`SELECT lesson,revision FROM studio_lesson_drafts_v1 WHERE lesson_id=${draftId} AND owner_user_id=${user.user_id} LIMIT 1`;
 if(!source)return fail(res,404,'Draft not found among your drafts','NOT_FOUND');
 const [teacher]=await sql`SELECT user_id,email,role,status FROM auth_users WHERE lower(email)=${email} LIMIT 1`;
 if(!teacher||teacher.role!=='teacher'||teacher.status!=='active')return fail(res,404,'No active Teacher account with this email','TEACHER_NOT_FOUND');
 if(!studioPermissions({role:'teacher',email:teacher.email},env).includes('studio:edit'))
  return fail(res,403,'This Teacher has no Studio entitlement (STUDIO_EDITOR_EMAILS)','NO_STUDIO_EDIT');
 const newId=(draftId.slice(0,100)+'-t'+Math.random().toString(36).slice(2,8)).slice(0,120);
 const lesson={...source.lesson,id:newId,copiedFrom:{draftId,revision:source.revision,ownerUserId:String(user.user_id),by:'admin',at:new Date().toISOString()}};
 const problems=validateServerLesson(lesson);
 if(problems.length)return fail(res,422,problems.join('; '),'INVALID_DRAFT');
 // Private images: the copy and the Teacher's read grants are written in ONE statement, only when
 // the Admin owns every private asset the draft names (see media-grants.js).
 const assetIds=lessonAssetIds(lesson);
 if(assetIds.length){
  let r;
  try{r=await copyDraftWithGrants(sql,{adminId:user.user_id,teacherId:teacher.user_id,sourceDraftId:draftId,sourceRevision:source.revision,newId,lesson,assetIds});}
  catch(error){
   if(missingTable(error))return fail(res,503,'This draft has private images. Apply docs/migrations/20261209_studio_media_grants.sql first.','MIGRATION_PENDING');
   throw error;
  }
  if(!r.allOwned)return fail(res,422,'This draft names private files that are not in your own Media Library, so they cannot be handed over. Re-upload them or remove them from the draft.','ASSET_NOT_OWNED');
  if(!r.drafts)return fail(res,409,'Try again','ID_TAKEN');
  return res.status(201).json({ok:true,draftId:newId,revision:1,owner:'teacher',copiedFrom:lesson.copiedFrom,sharedImages:r.grants});
 }
 const rows=await sql`INSERT INTO studio_lesson_drafts_v1(lesson_id,owner_user_id,course_profile_id,advanced_skill_id,title,lesson,revision)
   VALUES(${newId},${teacher.user_id},${lesson.courseProfileId},${lesson.advancedSkillId||null},${lesson.title},${JSON.stringify(lesson)}::jsonb,1)
   ON CONFLICT(lesson_id) DO NOTHING RETURNING revision`;
 if(!rows.length)return fail(res,409,'Try again','ID_TAKEN');
 return res.status(201).json({ok:true,draftId:newId,revision:1,owner:'teacher',copiedFrom:lesson.copiedFrom});
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(!['GET','POST'].includes(req.method))return fail(res,405,'Method not allowed','METHOD');
 if(!requireSameOrigin(req,res))return;
 const user=await requireAuth(req,res,['teacher','admin']);if(!user)return;
 if(process.env.VERCEL_ENV!=='preview'||isBoundToExpectedPreviewDatabase()!==true)
  return fail(res,423,'Authoring API restricted to verified Preview database','PREVIEW_ONLY');
 try{
  const sql=getResearchDb();
  if(req.method==='GET'){
   const id=String(req.query?.id||'');
   if(id&&req.query?.handedOver==='1')return readHandedOverDraft(sql,user,id,res);
   if(id){
    if(!goodId(id))return fail(res,400,'Invalid ID','INVALID_ID');
    const rows=await sql`SELECT lesson_id,lesson,revision,updated_at FROM studio_lesson_drafts_v1
      WHERE lesson_id=${id} AND owner_user_id=${user.user_id} LIMIT 1`;
    if(!rows.length)return fail(res,404,'Draft not found','NOT_FOUND');
    return res.status(200).json({ok:true,draft:rows[0].lesson,revision:rows[0].revision,savedAt:rows[0].updated_at});
   }
   const rows=await sql`SELECT lesson_id,course_profile_id,advanced_skill_id,title,revision,updated_at,
      lesson->>'lessonNumber' AS lesson_number,lesson->>'courseLessonKey' AS course_lesson_key,
      lesson->'skillTags' AS skill_tags
      FROM studio_lesson_drafts_v1 WHERE owner_user_id=${user.user_id}
      ORDER BY updated_at DESC LIMIT 30`;
   return res.status(200).json({ok:true,drafts:rows.map(r=>({id:r.lesson_id,courseProfileId:r.course_profile_id,lessonNumber:r.lesson_number||'',courseLessonKey:r.course_lesson_key||undefined,advancedSkillId:r.advanced_skill_id,skillTags:r.skill_tags||undefined,title:r.title,revision:r.revision,savedAt:r.updated_at}))});
  }
  if(req.body?.action==='copy-to-teacher')return copyDraftToTeacher(sql,user,req.body,res);
  if(req.body?.action==='approve-design-gate')return approveDesignGate(sql,user,req.body,res);
  if(req.body?.action==='approve-design-shortened')return approveShortenedStage(sql,user,req.body,res);
  const lesson=req.body?.lesson,expected=req.body?.expectedRevision;
  const problems=validateServerLesson(lesson);
  if(problems.length)return fail(res,422,problems.join('; '),'INVALID_DRAFT');
  if(!Number.isSafeInteger(expected)||expected<0)return fail(res,400,'Expected revision is required','REVISION_REQUIRED');
  const current=await sql`SELECT owner_user_id,revision,course_profile_id,lesson->>'lessonNumber' AS lesson_number,lesson->>'courseLessonKey' AS course_lesson_key,lesson->'copiedFrom' AS copied_from,lesson->'framework' AS framework,lesson->'design'->'gates' AS design_gates,lesson->'design'->'shortened' AS design_shortened FROM studio_lesson_drafts_v1 WHERE lesson_id=${lesson.id} LIMIT 1`;
  // Design approvals and the framework flag come from the stored draft, never from the browser.
  carryServerDesignState(lesson,current.length?{framework:current[0].framework===true,design:{gates:current[0].design_gates,shortened:current[0].design_shortened}}:null);
  // copiedFrom is set only by the Admin hand-over; a save can never add or change it
  // (it allows taking over a publication of the original draft).
  if(current.length&&current[0].copied_from)lesson.copiedFrom=current[0].copied_from;else delete lesson.copiedFrom;
  const json=JSON.stringify(lesson);
  if(Buffer.byteLength(json,'utf8')>350000)return fail(res,413,'Draft exceeds 350 KB','TOO_LARGE');
  if(current.length){
   if(String(current[0].owner_user_id)!==String(user.user_id))return fail(res,404,'Draft not found','NOT_FOUND');
   // A saved draft keeps its destination; a different course or lesson needs a new draft.
   const was=current[0];
   if(was.course_profile_id!==lesson.courseProfileId||(was.course_lesson_key&&was.course_lesson_key!==lesson.courseLessonKey)||
      (was.lesson_number&&String(was.lesson_number).toLowerCase()!==String(lesson.lessonNumber||'').toLowerCase()))
    return fail(res,409,'This draft belongs to '+was.course_profile_id+' '+(was.lesson_number||'')+'. Start a new draft for another destination.','DESTINATION_CHANGED');
   const rows=await sql`UPDATE studio_lesson_drafts_v1
     SET lesson=${json}::jsonb,title=${lesson.title},
       course_profile_id=${lesson.courseProfileId},advanced_skill_id=${lesson.advancedSkillId||null},
       revision=revision+1,updated_at=NOW()
     WHERE lesson_id=${lesson.id} AND owner_user_id=${user.user_id} AND revision=${expected}
     RETURNING revision,updated_at`;
   if(!rows.length)return fail(res,409,'Draft changed in another tab or device. Reload first.','VERSION_CONFLICT');
   return res.status(200).json({ok:true,saved:true,revision:rows[0].revision,savedAt:rows[0].updated_at});
  }
  if(expected!==0)return fail(res,409,'Draft no longer matches expected revision','VERSION_CONFLICT');
  const rows=await sql`INSERT INTO studio_lesson_drafts_v1
    (lesson_id,owner_user_id,course_profile_id,advanced_skill_id,title,lesson,revision)
    VALUES(${lesson.id},${user.user_id},${lesson.courseProfileId},${lesson.advancedSkillId||null},${lesson.title},${json}::jsonb,1)
    ON CONFLICT(lesson_id) DO NOTHING RETURNING revision,updated_at`;
  if(!rows.length)return fail(res,409,'Draft already exists. Reload first.','VERSION_CONFLICT');
  return res.status(201).json({ok:true,saved:true,revision:rows[0].revision,savedAt:rows[0].updated_at});
 }catch(error){
  console.error('Studio draft persistence failed',error?.message);
  return fail(res,500,'Draft storage unavailable','STORAGE_ERROR');
 }
}