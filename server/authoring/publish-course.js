import {requireAuth, requireSameOrigin} from '../_auth.js';
import {getResearchDb, isBoundToExpectedPreviewDatabase} from '../_research-db.js';
import {recordCoursePublication} from './course-publication.js';
import {studioPermissions} from './studio-entitlement.js';

import {courseImage, projectCourseLesson, checkCourseActivity} from './course-learner.js';
import {readPublishedAsset} from './media-grants.js';
import {resolveCourseSlot} from './course-slots.js';
import {loadOverlay} from '../content/catalog.js';
import {issueVersionReceipt,readVersionReceipt,lessonForVersion} from '../research/lesson-version.js';
import {SLOT} from '../../assets/js/authoring/destination-catalog.js';
import {COURSE_PROFILES} from '../../assets/js/authoring/course-profile-registry.js';

// Shell-tree destinations include lessons Teachers/Admins added (stored overlay).
async function slotFor(sql,shellId){
  const root=SLOT.exec(String(shellId||''))?.[1];
  const profile=COURSE_PROFILES.find(p=>p.shellId===root);
  if(profile?.progression!=='shell-tree')return resolveCourseSlot(shellId);
  let overlay=[];
  try{overlay=(await loadOverlay(sql)).shells;}catch{overlay=[];}
  return resolveCourseSlot(shellId,overlay);
}

// Open libraries (Advanced Skills, Skills Lab) belong to no single course:
// any student with an active class membership may open them.
const OPEN_LIBRARIES=new Set(['advanced-skills','skills-lab']);
async function courseAccess(sql,user,courseId){
  if(user.role!=='student'||String(user.student_id||'').trim().toUpperCase()==='TEST001')return true;
  const open=OPEN_LIBRARIES.has(courseId);
  const [membership]=await sql`SELECT 1 FROM auth_class_members m
    JOIN classes c ON c.class_id::text=m.class_id
    WHERE m.student_user_id=${user.user_id} AND m.status='active'
      AND c.status='active' AND (${open} OR c.course_id=${courseId})
    LIMIT 1`;
  return Boolean(membership);
}

// Teachers publish only their own saved drafts, and only into a course they
// actively teach. Admins keep unrestricted publication rights.
export async function teacherOwnsCourse(sql,user,courseId='objective-first-b2'){
  if(user.role==='admin')return true;
  const permissions=user.role==='teacher'?studioPermissions(user):[];
  const open=OPEN_LIBRARIES.has(courseId);
  const allowed=permissions.includes('studio:publish:all')||
    (open&&permissions.includes('studio:publish:skills'))||
    (courseId==='objective-first-b2'&&permissions.includes('studio:publish:b2'));
  if(!allowed)return false;
  // Open libraries: the teacher must teach at least one active class.
  const [owned]=await sql`SELECT 1 FROM classes
    WHERE (teacher_id=${user.user_id} OR teacher_id IN (
      SELECT user_id FROM users WHERE external_auth_id=${String(user.user_id)}
    )) AND status='active'
      AND (${open} OR course_id=${courseId})
    LIMIT 1`;
  return Boolean(owned);
}

async function readPublication(req,res){
  const staff=await requireAuth(req,res,['admin','teacher','student']);
  if(!staff)return;
  const shellId=req.query?.shellId;
  if(!SLOT.test(String(shellId||'')))return res.status(404).json({ok:false,error:'Unknown course lesson.'});
  try{
    const sql=getResearchDb();
    const slot=await slotFor(sql,shellId);
    if(!slot)return res.status(404).json({ok:false,error:'Unknown course lesson.'});
    if(!await courseAccess(sql,staff,slot.courseId))return res.status(403).json({ok:false,error:'Active '+slot.courseLabel+' membership is required.'});
    if(req.query?.summary==='1'){
      const [row]=await sql`SELECT shell_id, lesson->>'title' AS title
        FROM studio_course_publications_v1 WHERE shell_id=${shellId}`;
      return res.status(200).json({ok:true,publication:row||null});
    }
    // Images: served from the version named in the URL (the one the Student opened),
    // so replacing or removing a picture in a newer version never breaks an older one.
    if(req.query?.image){
      const id=String(req.query.image);
      let source=null;
      if(req.query?.revision){
        const revision=Number(req.query.revision),draftId=String(req.query.draftId||'');
        if(!Number.isSafeInteger(revision)||revision<1||!/^[a-zA-Z0-9_-]{4,120}$/.test(draftId))return res.status(404).end();
        source=await lessonForVersion(sql,{shellId,draftId,revision});
        if(source)source={...source,draftId};
      }else{
        const [cur]=await sql`SELECT lesson,published_by,draft_id FROM studio_course_publications_v1 WHERE shell_id=${shellId}`;
        source=cur?{lesson:cur.lesson,publishedBy:cur.published_by,draftId:cur.draft_id}:null;
      }
      if(!source||!courseImage(source.lesson,id))return res.status(404).end();
      // An image the teacher later archived in the media library stays readable for the version that used it.
      // Owner, or a read grant made for exactly this version's draft (Admin hand-over).
      const asset=await readPublishedAsset(sql,{assetId:id,publishedBy:source.publishedBy,draftId:source.draftId||''});
      if(!asset||!['image/jpeg','image/png','image/webp'].includes(asset.content_type))return res.status(404).end();
      const {get}=await import('@vercel/blob');
      const file=await get(asset.blob_path,{access:'private'});
      if(!file?.stream)return res.status(404).end();
      res.setHeader('Content-Type',asset.content_type);
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Cache-Control','private, max-age=3600');
      for await(const chunk of file.stream)res.write(Buffer.from(chunk));
      return res.end();
    }
    // Staff may open any recorded version to compare it with research data.
    if(staff.role!=='student'&&req.query?.revision){
      const revision=Number(req.query.revision),draftId=String(req.query.draftId||'');
      if(!Number.isSafeInteger(revision)||revision<1||!/^[a-zA-Z0-9_-]{4,120}$/.test(draftId))return res.status(400).json({ok:false,error:'draftId and revision are required.'});
      const found=await lessonForVersion(sql,{shellId,draftId,revision});
      if(!found)return res.status(404).json({ok:false,error:'This lesson version is not recorded.'});
      return res.status(200).json({ok:true,lesson:found.lesson,version:{shellId,draftId,revision,current:found.current}});
    }
    const [row]=await sql`SELECT lesson,published_by,draft_id,draft_revision,published_at FROM studio_course_publications_v1 WHERE shell_id=${shellId}`;
    if(!row)return res.status(404).json({ok:false,error:'This course lesson has not been published.'});
    const version={shellId,draftId:row.draft_id,revision:Number(row.draft_revision),publishedAt:row.published_at};
    const lesson=staff.role==='student'?projectCourseLesson(row.lesson,shellId,version):row.lesson;
    // Receipt of the exact version this Student opened; Check and Submit send it back.
    const versionReceipt=staff.role==='student'?issueVersionReceipt({userId:staff.user_id,shellId,draftId:version.draftId,revision:version.revision}):undefined;
    return res.status(200).json({ok:true,lesson,version,versionReceipt});
  }catch{
    return res.status(503).json({ok:false,error:'Course publication storage is unavailable.'});
  }
}

async function checkActivity(req,res){
  const student=await requireAuth(req,res,['student']);
  if(!student)return;
  const {shellId,blockId,values,versionReceipt}=req.body||{};
  if(!SLOT.test(String(shellId||''))||typeof blockId!=='string'||blockId.length>120){
    return res.status(400).json({ok:false,error:'Invalid activity.'});
  }
  try{
    const sql=getResearchDb();
    const slot=await slotFor(sql,shellId);
    if(!slot)return res.status(400).json({ok:false,error:'Invalid activity.'});
    if(!await courseAccess(sql,student,slot.courseId))return res.status(403).json({ok:false,error:'Active '+slot.courseLabel+' membership is required.'});
    // Grade against the version the Student opened, not whatever is published now.
    let lesson=null,revision=null;
    if(versionReceipt!==undefined){
      const read=readVersionReceipt(versionReceipt,{userId:student.user_id,shellId});
      if(!read.ok)return res.status(409).json({ok:false,code:read.code,error:'Reload the lesson to continue.'});
      const found=await lessonForVersion(sql,read.version);
      if(!found)return res.status(409).json({ok:false,code:'LESSON_VERSION_CHANGED',error:'This lesson was updated. Reload it to continue.'});
      lesson=found.lesson;revision=read.version.revision;
    }else{
      const [row]=await sql`SELECT lesson,draft_revision FROM studio_course_publications_v1 WHERE shell_id=${shellId}`;
      lesson=row?.lesson||null;revision=row?Number(row.draft_revision):null;
    }
    const score=lesson&&checkCourseActivity(lesson,blockId,values);
    if(!score)return res.status(422).json({ok:false,error:'Activity or response is unavailable.'});
    return res.status(200).json({ok:true,score:{...score,lessonRevision:revision}});
  }catch{
    return res.status(503).json({ok:false,error:'Activity check is unavailable.'});
  }
}

export default async function publishCourse(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!['GET','POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ok: false, error: 'Method not allowed'});
  }
  if (!requireSameOrigin(req, res)) return;
  if (!isBoundToExpectedPreviewDatabase()) {
    return res.status(423).json({ok: false, error: 'Publication requires the verified Preview database.'});
  }
  if(req.method==='GET')return readPublication(req,res);
  if(req.body?.action==='check')return checkActivity(req,res);
  const publisher = await requireAuth(req, res, ['admin','teacher']);
  if (!publisher) return;

  const {draftId, revision, shellId} = req.body || {};
  const invalid = () => res.status(400).json({ok: false, error: 'A saved draft revision and a valid published-course lesson slot are required.'});
  if (typeof draftId !== 'string' || !/^[a-zA-Z0-9_-]{4,120}$/.test(draftId) ||
      !Number.isSafeInteger(revision) || revision < 1 || !SLOT.test(String(shellId || ''))) return invalid();

  try {
    const sql = getResearchDb();
    const slot = await slotFor(sql, shellId);
    if (!slot) return invalid();
    if (!await teacherOwnsCourse(sql, publisher, slot.courseId)) {
      return res.status(403).json({ok: false, error: 'Publication permission and an active '+slot.courseLabel+' class taught by you are required to publish.'});
    }
    const result = await recordCoursePublication(sql, {
      ownerId: publisher.user_id, draftId, revision, shellId, slot
    });
    if (result.ok) return res.status(200).json(result);
    if (result.code === 'QUALITY_GATE') {
      return res.status(422).json({...result, error: result.blockers.join(' · ')});
    }
    return res.status(409).json({...result, error: 'The draft revision or course slot changed. Reopen the saved draft.'});
  } catch (error) {
    // 23514 = CHECK violation: the table still only accepts the original two slots.
    // 42P01 = the version-history table is missing (migration 20261209 not applied): nothing was published.
    if (error?.code === '42P01' || error?.code === 'HISTORY_NOT_SAVED') {
      return res.status(503).json({ok: false, code: 'HISTORY_UNAVAILABLE',
        error: 'Publication needs the lesson version history (migration 20261209). Nothing was published.'});
    }
    if (error?.code === '23514') {
      return res.status(503).json({ok: false, code: 'MIGRATION_PENDING',
        error: 'Course publication storage has not been upgraded for this lesson slot yet.'});
    }
    return res.status(503).json({ok: false, error: 'Course publication storage is unavailable.'});
  }
}
