import { getResearchDb,researchDbAvailable,researchDatabaseVariable,isBoundToExpectedPreviewDatabase } from '../_research-db.js';
import { ensureAuthSchema,getAuth,requireAuth,requireSameOrigin } from '../_auth.js';
import { inspectSubmissionSchema } from '../_submission-schema-contract.js';
/* Read-only evidence for acceptance (Preview only): is the publications slot CHECK the
 * any-slot version from docs/migrations/20261208_course_publications_any_slot.sql, and do
 * the content tables exist? No data values are returned. */
export async function contentStorageEvidence(sql){
  const checks=await sql`SELECT conname,pg_get_constraintdef(oid) AS def FROM pg_constraint
    WHERE conrelid=to_regclass('public.studio_course_publications_v1') AND contype='c'`;
  const slot=checks.find(c=>/shell_id/.test(c.def));
  const tables=await sql`SELECT table_name FROM information_schema.tables WHERE table_schema='public'
    AND table_name IN ('studio_course_publications_v1','studio_course_publication_versions_v1','platform_shell_state','platform_resources_v1','platform_content_audit_v1')`;
  const names=new Set(tables.map(t=>t.table_name));
  let overlayEntries=null;
  if(names.has('platform_shell_state')){const [row]=await sql`SELECT jsonb_array_length(shells)::int AS n FROM platform_shell_state WHERE scope='global'`;overlayEntries=row?.n??0;}
  return {
    publicationsSlotCheck:!slot?'missing':/shell_id\s*~/.test(slot.def)&&slot.def.includes('-u[0-9]{2}-l[0-9]{2}')?'any-slot (20261208 applied)':/IN|ANY/.test(slot.def)?'legacy fixed list':'unknown',
    publicationsSlotCheckDefinition:slot?.def||null,
    tables:[...names].sort(),overlayEntries
  };
}
export default async function handler(req,res){
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow',['GET','POST']);return res.status(405).json({ok:false,error:'Method not allowed'});}
  if(!researchDbAvailable())return res.status(503).json({ok:false,error:'Live database is not configured',code:'DB_NOT_CONFIGURED'});
  try{
    if(req.method==='GET'){
      const sql=getResearchDb(); await sql`SELECT 1`;
      const columns=await sql`SELECT table_name,column_name,data_type FROM information_schema.columns
        WHERE table_schema='public' AND table_name IN ('assignments','submissions')`;
      const indexes=await sql`SELECT indexname,indexdef FROM pg_indexes
        WHERE schemaname='public' AND tablename='submissions'`;
      const submissions=inspectSubmissionSchema(columns,indexes);
      return res.status(200).json({ok:true,ready:true,
        submissionsReady:submissions.ok,submissionsSchemaVersion:submissions.version,
        ...(process.env.VERCEL_ENV==='preview'?{previewDatabaseBindingVerified:isBoundToExpectedPreviewDatabase(),previewDatabaseVariable:researchDatabaseVariable(),
          contentStorage:await contentStorageEvidence(sql)}:{}),
        assessmentResearchVersion:'1.1',authAccessVersion:'1.0'});
    }
    if(!requireSameOrigin(req,res))return;
    const sql=await ensureAuthSchema();
    const admins=await sql`SELECT COUNT(*)::int AS n FROM auth_users WHERE role='admin'`;
    if(Number(admins[0]?.n||0)>0){
      const user=await getAuth(req);
      if(!user)return res.status(401).json({ok:false,error:'Authentication required',code:'AUTH_REQUIRED'});
      // Teacher/Student POST calls are readiness checks only. Schema bootstrap remains Admin-only.
      if(user.role!=='admin'){
        await sql`SELECT 1`;
        return res.status(200).json({ok:true,ready:true,assessmentResearchVersion:'1.1',authAccessVersion:'1.0',mode:'readiness'});
      }
    }
    await sql`CREATE TABLE IF NOT EXISTS classes (class_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),teacher_id UUID NOT NULL,class_name TEXT NOT NULL,course_id TEXT,academic_year TEXT,status TEXT NOT NULL DEFAULT 'active',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS sessions (session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),class_id UUID NOT NULL,teacher_id UUID NOT NULL,lesson_id TEXT NOT NULL,join_code TEXT NOT NULL UNIQUE,status TEXT NOT NULL DEFAULT 'active',started_at TIMESTAMPTZ,ended_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS participants (participant_id BIGSERIAL PRIMARY KEY,session_id UUID NOT NULL,student_user_id UUID,participant_code TEXT,display_name TEXT,joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),left_at TIMESTAMPTZ)`;
    await sql`CREATE TABLE IF NOT EXISTS events (event_id BIGSERIAL PRIMARY KEY,client_event_id TEXT UNIQUE,session_id UUID,teacher_id UUID,class_id UUID,participant_id BIGINT,lesson_id TEXT NOT NULL,activity_id TEXT,event_type TEXT NOT NULL,answer JSONB,is_correct BOOLEAN,score DOUBLE PRECISION,occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),metadata JSONB NOT NULL DEFAULT '{}'::jsonb)`;
    await sql`CREATE TABLE IF NOT EXISTS assignments (assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),teacher_id UUID NOT NULL,class_id UUID NOT NULL,resource_id TEXT NOT NULL,activity_id TEXT,title TEXT NOT NULL,prompt TEXT,rubric_id TEXT,deadline TIMESTAMPTZ,attempt_limit INTEGER,late_policy TEXT NOT NULL DEFAULT 'allow-late',status TEXT NOT NULL DEFAULT 'active',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS submissions (submission_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),assignment_id UUID NOT NULL,student_user_id UUID,student_code TEXT NOT NULL,student_name TEXT,response JSONB NOT NULL DEFAULT '{}'::jsonb,attempt_no INTEGER NOT NULL DEFAULT 1,status TEXT NOT NULL DEFAULT 'submitted',submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),graded_at TIMESTAMPTZ,feedback_released_at TIMESTAMPTZ,score DOUBLE PRECISION,max_score DOUBLE PRECISION,feedback TEXT,rubric_scores JSONB,grader_id UUID,metadata JSONB NOT NULL DEFAULT '{}'::jsonb)`;
    await sql`CREATE TABLE IF NOT EXISTS research_feedback (feedback_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),class_id UUID NOT NULL,session_id UUID,lesson_id TEXT,respondent_user_id UUID NOT NULL,respondent_role TEXT NOT NULL,dimension TEXT NOT NULL,instrument TEXT NOT NULL DEFAULT 'e-leap-flex-v1',items JSONB NOT NULL DEFAULT '{}'::jsonb,comment TEXT,research_consent BOOLEAN NOT NULL DEFAULT false,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_assignment_student_attempt ON submissions(assignment_id,student_code,attempt_no)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_assignments_class ON assignments(class_id,status)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_submissions_student_user ON submissions(student_user_id,submitted_at)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_sessions_join_code ON sessions(join_code)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_research_feedback_class ON research_feedback(class_id,created_at)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_research_feedback_session ON research_feedback(session_id,created_at)`;
    return res.status(200).json({ok:true,ready:true,assessmentResearchVersion:'1.1',authAccessVersion:'1.0'});
  }catch(error){console.error('E-LEAP bootstrap failed',error);return res.status(500).json({ok:false,error:'Live database bootstrap failed'});}
}
