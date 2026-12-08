/* Lesson version receipts.
 * When a Student opens a published Courses lesson, the server hands back a signed receipt
 * naming exactly that publication (shell, draft, revision) and when it was opened. Check and
 * Submit send the receipt back; the server verifies the signature, the Student and the lesson
 * slot, and stores the version with the submission. Every publication is also kept in
 * studio_course_publication_versions_v1 so the exact content of any version can be retrieved.
 */
import {createHmac,timingSafeEqual} from 'node:crypto';

const MAX_AGE_MS=1000*60*60*24*14; // a receipt is valid for 14 days after opening

function key(env=process.env){
  const base=env.RESEARCH_PSEUDONYM_KEY||env.E_LEAP_SESSION_SECRET;
  if(!base)throw Error('Missing RESEARCH_PSEUDONYM_KEY');
  return createHmac('sha256',base).update('eleap-lesson-version-v1').digest();
}
const b64=s=>Buffer.from(s).toString('base64url');
const sign=(payload,env)=>createHmac('sha256',key(env)).update(payload).digest('base64url');

export function issueVersionReceipt({userId,shellId,draftId,revision,openedAt=new Date()},env){
  const payload=b64(JSON.stringify({v:1,u:String(userId),s:shellId,d:draftId,r:revision,t:new Date(openedAt).toISOString()}));
  return payload+'.'+sign(payload,env);
}

/* Returns {ok,version} or {ok:false,code}. Does not touch the database. */
export function readVersionReceipt(token,{userId,shellId,now=Date.now()},env){
  const [payload,sig]=String(token||'').split('.');
  if(!payload||!sig||payload.length>600)return {ok:false,code:'LESSON_VERSION_REQUIRED'};
  const want=Buffer.from(sign(payload,env)),got=Buffer.from(sig);
  if(want.length!==got.length||!timingSafeEqual(want,got))return {ok:false,code:'LESSON_VERSION_INVALID'};
  let p;try{p=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));}catch{return {ok:false,code:'LESSON_VERSION_INVALID'};}
  if(p.v!==1||p.u!==String(userId)||p.s!==shellId||!Number.isSafeInteger(p.r)||p.r<1||typeof p.d!=='string')
    return {ok:false,code:'LESSON_VERSION_MISMATCH'};
  const opened=Date.parse(p.t);
  if(!Number.isFinite(opened)||opened>now+60_000||now-opened>MAX_AGE_MS)return {ok:false,code:'LESSON_VERSION_EXPIRED'};
  return {ok:true,version:{shellId:p.s,draftId:p.d,revision:p.r,openedAt:p.t}};
}

/* Assignments point at a Courses lesson with resource_id = shellId or 'res-'+shellId. */
export const COURSE_SLOT=/^(?:res-)?([a-z0-9]+(?:-[a-z0-9]+)*-u\d{2}-l\d{2})$/;
export const courseShellOfAssignment=assignment=>COURSE_SLOT.exec(String(assignment?.resource_id||''))?.[1]||null;

export async function recordPublicationVersion(sql,shellId){
  // Copy the row just written to the history; idempotent. Missing table = migration not applied.
  try{
    await sql`INSERT INTO studio_course_publication_versions_v1(shell_id,draft_id,draft_revision,published_by,lesson,published_at)
      SELECT shell_id,draft_id,draft_revision,published_by,lesson,published_at FROM studio_course_publications_v1
      WHERE shell_id=${shellId}
      ON CONFLICT (shell_id,draft_id,draft_revision) DO NOTHING`;
    return true;
  }catch(error){
    if(error?.code==='42P01')return false;
    throw error;
  }
}

/* The lesson content of a verified version: history first, else the current publication if it
 * is that same version. Returns {lesson,current:boolean,currentRevision,currentDraftId} or null. */
export async function lessonForVersion(sql,version){
  const [current]=await sql`SELECT draft_id,draft_revision,lesson FROM studio_course_publications_v1 WHERE shell_id=${version.shellId}`;
  const isCurrent=Boolean(current)&&current.draft_id===version.draftId&&Number(current.draft_revision)===version.revision;
  if(isCurrent)return {lesson:current.lesson,current:true,currentRevision:Number(current.draft_revision),currentDraftId:current.draft_id};
  let rows=[];
  try{
    rows=await sql`SELECT lesson FROM studio_course_publication_versions_v1
      WHERE shell_id=${version.shellId} AND draft_id=${version.draftId} AND draft_revision=${version.revision}`;
  }catch(error){if(error?.code!=='42P01')throw error;}
  if(!rows.length)return null;
  return {lesson:rows[0].lesson,current:false,currentRevision:current?Number(current.draft_revision):null,currentDraftId:current?.draft_id||null};
}
