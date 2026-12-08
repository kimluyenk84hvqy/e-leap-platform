import { getResearchDb } from '../_research-db.js';
import { requireAuth,requireSameOrigin,teacherOwnsClass,studentInClass,ensureResearchStaffUser } from '../_auth.js';
import { requireSubmissionSchema } from '../_submission-schema-contract.js';
import { validateAssignedResponse } from '../_submission-payload-contract.js';
import { readVersionReceipt,courseShellOfAssignment,lessonForVersion,versionHasActivity } from './lesson-version.js';

const studentSelect=(assignmentId,userId)=>assignmentId
  ? `assignment:${assignmentId}:student:${userId}`
  : `student:${userId}`;

export default async function handler(req,res){
  try{
    const sql=getResearchDb(); const user=await requireAuth(req,res); if(!user)return;
    if(!await requireSubmissionSchema(sql,res))return;
    if(req.method==='GET'){
      const assignmentId=req.query?.assignmentId;
      if(user.role==='student'){
        const rows=assignmentId
          ? await sql`SELECT s.submission_id,s.assignment_id,s.attempt_no,s.client_request_id,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN 'feedback-released' ELSE 'submitted' END AS status,
              s.submitted_at,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.graded_at ELSE NULL END AS graded_at,
              s.feedback_released_at,a.title,a.class_id,a.resource_id,a.activity_id,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.score ELSE NULL END AS score,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.max_score ELSE NULL END AS max_score,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.feedback ELSE NULL END AS feedback,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.rubric_scores ELSE NULL END AS rubric_scores
              FROM submissions s JOIN assignments a ON a.assignment_id=s.assignment_id
              WHERE s.assignment_id=${assignmentId} AND s.student_user_id=${user.user_id} ORDER BY s.attempt_no DESC`
          : await sql`SELECT s.submission_id,s.assignment_id,s.attempt_no,s.client_request_id,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN 'feedback-released' ELSE 'submitted' END AS status,
              s.submitted_at,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.graded_at ELSE NULL END AS graded_at,
              s.feedback_released_at,a.title,a.class_id,a.resource_id,a.activity_id,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.score ELSE NULL END AS score,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.max_score ELSE NULL END AS max_score,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.feedback ELSE NULL END AS feedback,
              CASE WHEN s.feedback_released_at IS NOT NULL THEN s.rubric_scores ELSE NULL END AS rubric_scores
              FROM submissions s JOIN assignments a ON a.assignment_id=s.assignment_id
              WHERE s.student_user_id=${user.user_id} ORDER BY s.submitted_at DESC LIMIT 500`;
        return res.status(200).json({ok:true,scope:studentSelect(assignmentId,user.user_id),submissions:rows});
      }
      if(!['teacher','admin'].includes(user.role))return res.status(403).json({ok:false,error:'Access denied'});

      if(assignmentId){
        const a=await sql`SELECT * FROM assignments WHERE assignment_id=${assignmentId} LIMIT 1`;
        if(!a.length)return res.status(404).json({ok:false,error:'Assignment not found'});
        if(!await teacherOwnsClass(sql,user,a[0].class_id))return res.status(403).json({ok:false,error:'Assignment access denied'});
        const rows=await sql`SELECT s.*,a.title,a.class_id,a.resource_id,a.activity_id,a.rubric_id,a.deadline,a.late_policy
          FROM submissions s JOIN assignments a ON a.assignment_id=s.assignment_id
          WHERE s.assignment_id=${assignmentId} ORDER BY s.submitted_at DESC`;
        return res.status(200).json({ok:true,scope:'assignment',submissions:rows});
      }

      const researchTeacherId=user.role==='teacher'?await ensureResearchStaffUser(sql,user):null;
      const rows=user.role==='admin'
        ? await sql`SELECT s.*,a.title,a.class_id,a.resource_id,a.activity_id,a.rubric_id,a.deadline,a.late_policy
            FROM submissions s JOIN assignments a ON a.assignment_id=s.assignment_id
            ORDER BY s.submitted_at DESC LIMIT 1000`
        : await sql`SELECT s.*,a.title,a.class_id,a.resource_id,a.activity_id,a.rubric_id,a.deadline,a.late_policy
            FROM submissions s JOIN assignments a ON a.assignment_id=s.assignment_id
            JOIN classes c ON c.class_id=a.class_id
            WHERE c.teacher_id=${researchTeacherId} OR c.teacher_id=${user.user_id}
            ORDER BY s.submitted_at DESC LIMIT 1000`;
      return res.status(200).json({ok:true,scope:user.role,submissions:rows});
    }
    if(req.method==='POST'){
      if(!requireSameOrigin(req,res))return;
      if(user.role!=='student')return res.status(403).json({ok:false,error:'Student session required'});
      const {assignmentId,response={},researchConsent=false,clientRequestId}=req.body||{};
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(clientRequestId||'')))
        return res.status(400).json({ok:false,error:'A UUID clientRequestId is required',code:'REQUEST_ID_REQUIRED'});
      if(!assignmentId)return res.status(400).json({ok:false,error:'assignmentId is required'});
      const a=await sql`SELECT * FROM assignments WHERE assignment_id=${assignmentId} AND status='active' LIMIT 1`;
      if(!a.length)return res.status(404).json({ok:false,error:'Active assignment not found'});
      if(!await studentInClass(sql,user,a[0].class_id))return res.status(403).json({ok:false,error:'Student is not assigned to this class'});
      // Any assignment explicitly configured for server-authorized Jigsaw must
      // have a verified source and a role assigned to this authenticated Student.
      // This prevents bypassing the reading endpoint via generic Submit.
      const jigsaw=await sql`SELECT j.source_text_verified,j.photo_assets_verified,j.photo_labels,
          j.accounts->>m.account AS passage,m.account
        FROM reading_jigsaw_materials j LEFT JOIN reading_jigsaw_members m
          ON m.assignment_id=j.assignment_id AND m.student_user_id=${user.user_id}
          AND m.class_id=j.class_id
        WHERE j.assignment_id=${assignmentId} LIMIT 1`;
      if(jigsaw.length){
        if(!jigsaw[0].account)return res.status(403).json({ok:false,code:'READING_NOT_ASSIGNED',error:'Reading account not assigned'});
        if(!jigsaw[0].source_text_verified||!jigsaw[0].photo_assets_verified)
          return res.status(423).json({ok:false,code:'SOURCE_REVIEW_REQUIRED',error:'Reading source and images require teacher verification'});
        if(!response?.value||typeof response.value!=='object'||Array.isArray(response.value)||
          !String(response.value.evidence||'').trim()||!String(response.value.why||'').trim())
          return res.status(400).json({ok:false,code:'EVIDENCE_WHY_REQUIRED',error:'Evidence and Why are both required'});
        if(response.value.account!==undefined&&response.value.account!==jigsaw[0].account)
          return res.status(403).json({ok:false,code:'ACCOUNT_MISMATCH',error:'Only your assigned account is permitted'});
        const phrase=String(response.value.evidence||'').trim();
        if(phrase.length<5||!String(jigsaw[0].passage||'').toLocaleLowerCase().includes(phrase.toLocaleLowerCase()))
          return res.status(400).json({ok:false,code:'EVIDENCE_NOT_IN_TEXT',error:'Quote a phrase that appears in your assigned account'});
        if(!Array.isArray(jigsaw[0].photo_labels)||!jigsaw[0].photo_labels.includes(response.value.photoName))
          return res.status(400).json({ok:false,code:'PHOTO_MATCH_REQUIRED',error:'Select one original photograph'});
        if(!String(response.value.yearEstimate||'').trim())
          return res.status(400).json({ok:false,code:'YEAR_ESTIMATE_REQUIRED',error:'Provide your estimated year or period'});
      }
      const validated=validateAssignedResponse(a[0],response);
      if(!validated.ok)return res.status(400).json({ok:false,code:validated.code,error:validated.error});
      // Idempotence: the database MUST have the two named UNIQUE indexes
      // checked by requireSubmissionSchema. Concurrent writers race safely via
      // ON CONFLICT DO NOTHING, then inspect the request UUID or retry.
      const existing=await sql`SELECT *,response=${validated.response}::jsonb AS same_payload
        FROM submissions WHERE assignment_id=${assignmentId}
        AND student_user_id=${user.user_id} AND client_request_id=${clientRequestId} LIMIT 1`;
      if(existing.length){
        if(!existing[0].same_payload)return res.status(409).json({ok:false,
          code:'IDEMPOTENCY_PAYLOAD_CONFLICT',error:'This request ID already belongs to a different response'});
        const {same_payload,...confirmedRow}=existing[0];
        return res.status(200).json({ok:true,idempotent:true,submission:confirmedRow});
      }
      if(a[0].deadline&&a[0].late_policy==='closed'&&Date.now()>new Date(a[0].deadline).getTime())
        return res.status(403).json({ok:false,error:'Assignment deadline has passed'});
      // Studio-published Courses lessons: verify and keep the exact version the Student opened.
      // Required when the activity belongs to the Studio publication (or a receipt is sent);
      // legacy static lessons that share a slot-like resource id keep their old path.
      let lessonVersion=null;
      const courseShell=courseShellOfAssignment(a[0]);
      if(courseShell){
        const receipt=req.body?.lessonVersionReceipt;
        let current=null;
        try{
          [current]=await sql`SELECT draft_id,draft_revision,
            jsonb_path_exists(lesson,'$.screens[*].blocks[*] ? (@.id == $id)',jsonb_build_object('id',${String(a[0].activity_id||'')}::text)) AS has_activity
            FROM studio_course_publications_v1 WHERE shell_id=${courseShell}`;
        }catch(error){if(error?.code!=='42P01')throw error;}
        if(receipt!==undefined||current?.has_activity){
          const read=readVersionReceipt(receipt,{userId:user.user_id,shellId:courseShell});
          if(!read.ok)return res.status(409).json({ok:false,code:read.code,error:'Reload the lesson, then submit again.'});
          // The version must still be retrievable and must contain the assigned activity.
          const opened=await lessonForVersion(sql,read.version);
          if(!opened)return res.status(409).json({ok:false,code:'LESSON_VERSION_UNAVAILABLE',error:'This lesson version is not on record. Reload the lesson.'});
          if(!versionHasActivity(opened.lesson,String(a[0].activity_id||'')))
            return res.status(409).json({ok:false,code:'ACTIVITY_NOT_IN_VERSION',error:'This assignment is not part of the lesson version you opened. Reload the lesson.'});
          const currentAtSubmit=Boolean(current)&&current.draft_id===read.version.draftId&&Number(current.draft_revision)===read.version.revision;
          lessonVersion={...read.version,currentAtSubmit,currentRevisionAtSubmit:current?Number(current.draft_revision):null};
        }
      }
      const meta={researchConsent:Boolean(researchConsent),...(lessonVersion?{lessonVersion}:{})};
      let confirmed=null;
      for(let i=0;i<6;i++){
        const prev=await sql`SELECT COALESCE(MAX(attempt_no),0)::int AS n FROM submissions
          WHERE assignment_id=${assignmentId} AND student_user_id=${user.user_id}`;
        const attempt=Number(prev[0]?.n||0)+1;
        if(a[0].attempt_limit!=null&&attempt>Number(a[0].attempt_limit))
          return res.status(403).json({ok:false,error:'Attempt limit reached'});
        const inserted=await sql`INSERT INTO submissions(
          assignment_id,student_user_id,student_code,student_name,response,attempt_no,status,metadata,client_request_id)
          VALUES(${assignmentId},${user.user_id},${user.student_id||user.user_id},
          ${user.display_name},${validated.response},${attempt},'submitted',${meta},${clientRequestId})
          ON CONFLICT DO NOTHING RETURNING *`;
        if(inserted.length){confirmed=inserted[0];break;}
        const duplicate=await sql`SELECT *,response=${validated.response}::jsonb AS same_payload
          FROM submissions WHERE assignment_id=${assignmentId}
          AND student_user_id=${user.user_id} AND client_request_id=${clientRequestId} LIMIT 1`;
        if(duplicate.length){
          if(!duplicate[0].same_payload)return res.status(409).json({ok:false,
            code:'IDEMPOTENCY_PAYLOAD_CONFLICT',error:'This request ID already belongs to a different response'});
          const {same_payload,...confirmedRow}=duplicate[0];
          return res.status(200).json({ok:true,idempotent:true,submission:confirmedRow});
        }
      }
      if(!confirmed)return res.status(409).json({ok:false,error:'Concurrent submission conflict; inspect My Submissions',code:'SUBMISSION_CONFLICT'});
      try{
        await sql`INSERT INTO events(class_id,lesson_id,activity_id,event_type,answer,metadata)
          VALUES(${a[0].class_id},${a[0].resource_id},${a[0].activity_id},'assignment.submitted',
          ${{submissionId:confirmed.submission_id,attemptNo:confirmed.attempt_no}},${meta})`;
      }catch(logError){console.warn('Non-critical submission telemetry failed',logError?.message);}
      return res.status(201).json({ok:true,submission:confirmed});
    }
    res.setHeader('Allow',['GET','POST']);return res.status(405).json({ok:false,error:'Method not allowed'});
  }catch(error){console.error('submissions API failed',error);return res.status(500).json({ok:false,error:'Submissions request failed'});}
}
