import { createHmac } from 'node:crypto';
import { getResearchDb } from '../_research-db.js';
import { requireAuth,teacherOwnsClass } from '../_auth.js';
const q=v=>`"${String(v??'').replaceAll('"','""')}"`;
function pseudonym(code){const key=process.env.RESEARCH_PSEUDONYM_KEY||process.env.E_LEAP_SESSION_SECRET;if(!key)throw new Error('Missing RESEARCH_PSEUDONYM_KEY');return'P-'+createHmac('sha256',key).update(String(code||'').trim().toLowerCase()).digest('hex').slice(0,20);}

/* Research export (ASSESSMENT-RESEARCH-DATA-V1 §7): de-identified and consent-filtered on every path.
 *
 * Research ID: one pseudonym per Student, from the signed-in account's Student ID
 * (auth_users.student_id), for submissions and for events alike. Live-session participants
 * are linked to that account through users.external_auth_id; older rows fall back to the
 * code they stored.
 *
 * Consent (current rule, for the research team to confirm):
 *  - submissions: only submissions whose own researchConsent is true;
 *  - events from Courses Submit (source=submission): only events of a consented submission;
 *  - live-session events (source=live-session): all events of a Student in a class where that
 *    Student has at least one consented submission, INCLUDING events that happened before the
 *    first consent. Column occurred_before_first_consent marks them so the scope can be chosen.
 *
 * Lesson version: submissions of Studio-published Courses lessons carry the exact version the
 * Student opened (lesson_shell_id, lesson_draft_id, lesson_revision, lesson_opened_at) and
 * whether that version was still the published one at submit time.
 */
async function scopeClassIds(sql,user,classId){
  if(classId)return {all:false,ids:[String(classId)]};
  if(user.role==='admin')return {all:true,ids:[]};
  const rows=await sql`SELECT class_id::text AS id FROM classes
    WHERE teacher_id=${user.user_id} OR teacher_id IN (SELECT user_id FROM users WHERE external_auth_id=${String(user.user_id)})`;
  return {all:false,ids:rows.map(r=>r.id)};
}

export async function submissionRows(sql,{all,ids}){
  return sql`SELECT COALESCE(au.student_id,s.student_code) AS research_code,
      s.submission_id,s.assignment_id,s.attempt_no,s.status,s.submitted_at,s.graded_at,s.feedback_released_at,
      s.score,s.max_score,s.rubric_scores,a.title,a.resource_id,a.activity_id,a.rubric_id,a.class_id,
      s.metadata->'lessonVersion'->>'shellId' AS lesson_shell_id,
      s.metadata->'lessonVersion'->>'draftId' AS lesson_draft_id,
      (s.metadata->'lessonVersion'->>'revision')::int AS lesson_revision,
      s.metadata->'lessonVersion'->>'openedAt' AS lesson_opened_at,
      (s.metadata->'lessonVersion'->>'currentAtSubmit')::boolean AS lesson_current_at_submit,
      (s.metadata->'lessonVersion'->>'currentRevisionAtSubmit')::int AS lesson_current_revision_at_submit
    FROM submissions s JOIN assignments a ON a.assignment_id=s.assignment_id
    LEFT JOIN auth_users au ON au.user_id=s.student_user_id
    WHERE (${all} OR a.class_id::text=ANY(${ids}::text[]))
      AND COALESCE((s.metadata->>'researchConsent')::boolean,false)=true
    ORDER BY s.submitted_at LIMIT 5000`;
}

export async function eventRows(sql,{all,ids}){
  const live=await sql`SELECT COALESCE(au.student_id,p.participant_code) AS research_code,'live-session' AS source,
      e.session_id,e.class_id,e.lesson_id,e.activity_id,e.event_type,e.is_correct,e.score,e.occurred_at,
      NULL::uuid AS submission_id,NULL::int AS lesson_revision,
      c.first_consent_at,(e.occurred_at<c.first_consent_at) AS occurred_before_first_consent
    FROM events e JOIN participants p ON p.participant_id=e.participant_id
    LEFT JOIN users u ON u.user_id=p.student_user_id
    LEFT JOIN auth_users au ON au.user_id::text=u.external_auth_id
    JOIN LATERAL (SELECT MIN(s.submitted_at) AS first_consent_at FROM submissions s JOIN assignments a ON a.assignment_id=s.assignment_id
      WHERE a.class_id=e.class_id AND (s.student_user_id=au.user_id OR s.student_user_id=p.student_user_id)
        AND COALESCE((s.metadata->>'researchConsent')::boolean,false)=true) c ON c.first_consent_at IS NOT NULL
    WHERE (${all} OR e.class_id::text=ANY(${ids}::text[]))
    ORDER BY e.occurred_at LIMIT 5000`;
  const submitted=await sql`SELECT COALESCE(au.student_id,s.student_code) AS research_code,'submission' AS source,
      NULL::uuid AS session_id,e.class_id,e.lesson_id,e.activity_id,e.event_type,NULL::boolean AS is_correct,s.score,e.occurred_at,
      s.submission_id,(s.metadata->'lessonVersion'->>'revision')::int AS lesson_revision,
      NULL::timestamptz AS first_consent_at,false AS occurred_before_first_consent
    FROM events e JOIN submissions s ON s.submission_id::text=e.answer->>'submissionId'
    LEFT JOIN auth_users au ON au.user_id=s.student_user_id
    WHERE e.event_type='assignment.submitted' AND e.participant_id IS NULL
      AND (${all} OR e.class_id::text=ANY(${ids}::text[]))
      AND COALESCE((s.metadata->>'researchConsent')::boolean,false)=true
    ORDER BY e.occurred_at LIMIT 5000`;
  return [...live,...submitted].sort((x,y)=>new Date(x.occurred_at)-new Date(y.occurred_at));
}

export default async function handler(req,res){
  try{
    if(req.method!=='GET'){res.setHeader('Allow',['GET']);return res.status(405).json({ok:false,error:'Method not allowed'});}
    const sql=getResearchDb(); const user=await requireAuth(req,res,['teacher','admin']); if(!user)return;
    const kind=req.query?.kind||'submissions',classId=req.query?.classId||null;
    if(req.query?.identified==='1')return res.status(403).json({ok:false,error:'Identified export is disabled'});
    if(classId&&!await teacherOwnsClass(sql,user,classId))return res.status(403).json({ok:false,error:'Class export access denied'});
    if(!['submissions','events'].includes(kind))return res.status(400).json({ok:false,error:'Unsupported export kind'});
    const scope=await scopeClassIds(sql,user,classId);
    const raw=kind==='submissions'?await submissionRows(sql,scope):await eventRows(sql,scope);
    const rows=raw.map(({research_code,...r})=>({research_participant_id:pseudonym(research_code),...r}));
    if(req.query?.format==='csv'){const keys=rows[0]?Object.keys(rows[0]):[];const csv=[keys.map(q).join(','),...rows.map(r=>keys.map(k=>q(typeof r[k]==='object'&&r[k]!==null&&!(r[k] instanceof Date)?JSON.stringify(r[k]):r[k] instanceof Date?r[k].toISOString():r[k])).join(','))].join('\n');res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Content-Disposition',`attachment; filename=e-leap-${kind}-research.csv`);return res.status(200).send(csv);}
    return res.status(200).json({ok:true,kind,identified:false,rows});
  }catch(error){console.error('export API failed',error);return res.status(500).json({ok:false,error:'Research export failed'});}
}
