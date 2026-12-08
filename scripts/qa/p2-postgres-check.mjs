/* P2 check on REAL Postgres (a throwaway Neon branch of the Preview database).
 *
 *   ELEAP_QA_BRANCH_DATABASE_URL=<branch connection string> \
 *   ELEAP_QA_EXPECT_ENDPOINT=<endpoint id of that branch, e.g. ep-xxxx-yyyy> \
 *   RESEARCH_PSEUDONYM_KEY=<any test key> \
 *   node --experimental-vm-modules scripts/qa/p2-postgres-check.mjs --confirm-throwaway-branch
 *
 * Branch guard: the connection host must belong to the endpoint named in ELEAP_QA_EXPECT_ENDPOINT
 * (read it from the Neon console for the new branch), must be a Neon host, and must not be the
 * Preview endpoint. The script prints the endpoint and database it connected to before writing.
 *
 * Runs the real server code (publication, Submit, research export) against the branch with
 * QA-only rows, prints PASS/FAIL per check, then deletes its own rows (keep them with --keep).
 * Refuses the Preview host itself. Never prints the connection string or any secret.
 * Before running: apply docs/migrations/20261209_course_publication_versions.sql on the branch.
 * Check 9 renames the history table INSIDE one transaction that is always rolled back
 * (also if the script stops or the connection drops), to prove a failed history write publishes
 * nothing. Other sessions never see the table missing. lock_timeout (5 s) only limits how long
 * THIS script waits to obtain the lock; once it holds the lock, other sessions that touch the
 * table wait until the ROLLBACK (normally well under a second).
 */
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {neon,neonConfig,Client} from '@neondatabase/serverless';
import {recordCoursePublication} from '../../server/authoring/course-publication.js';
import {issueVersionReceipt,lessonForVersion} from '../../server/research/lesson-version.js';
import {copyDraftToTeacher} from '../../server/authoring/lessons.js';

const PREVIEW_ENDPOINT='ep-square-term-b35ucjfc';
const url=process.env.ELEAP_QA_BRANCH_DATABASE_URL,expected=String(process.env.ELEAP_QA_EXPECT_ENDPOINT||'').trim();
if(!process.argv.includes('--confirm-throwaway-branch')||!url||!expected){console.error('Usage: see header. Needs ELEAP_QA_BRANCH_DATABASE_URL, ELEAP_QA_EXPECT_ENDPOINT and --confirm-throwaway-branch.');process.exit(2);}
let host='';try{host=new URL(url).hostname;}catch{console.error('Refused: the connection string is not a URL.');process.exit(2);}
const endpoint=host.split('.')[0].replace(/-pooler$/,'');
if(!/^ep-[a-z0-9-]+$/.test(expected)||expected===PREVIEW_ENDPOINT){console.error('Refused: ELEAP_QA_EXPECT_ENDPOINT must be the endpoint id of the new throwaway branch, not Preview.');process.exit(2);}
if(endpoint===PREVIEW_ENDPOINT||host.includes(PREVIEW_ENDPOINT)){console.error('Refused: this is the Preview database itself. Create a Neon branch and use its URL.');process.exit(2);}
if(endpoint!==expected||!/\.neon\.tech$/.test(host)){console.error('Refused: the connection string does not belong to endpoint '+expected+' (connected endpoint: '+endpoint+').');process.exit(2);}
if(!process.env.RESEARCH_PSEUDONYM_KEY){console.error('Set RESEARCH_PSEUDONYM_KEY (any test value).');process.exit(2);}
const sql=neon(url);
if(typeof WebSocket!=='undefined'&&!neonConfig.webSocketConstructor)neonConfig.webSocketConstructor=WebSocket;
const [where]=await sql`SELECT current_database() AS db, current_user AS role_name, inet_server_addr() IS NOT NULL AS remote`;
console.log('Target: endpoint '+endpoint+' · database '+where.db+' · role '+where.role_name+'  (QA rows only; history-table test runs in a rolled-back transaction)');
const results=[];const check=(name,ok,detail='')=>{results.push({name,ok:Boolean(ok),detail});console.log((ok?'PASS':'FAIL')+'  '+name+(detail?'  · '+detail:''));};

/* Load a server module with some imports replaced (same technique as the unit tests). */
async function loadWith(path,overrides){
  const fileUrl=new URL(path,import.meta.url);
  const source=await readFile(fileUrl,'utf8');
  const context=vm.createContext({process,console,Buffer,URLSearchParams,Date,setTimeout});
  const cache=new Map();
  const wrap=async name=>{
    if(cache.has(name))return cache.get(name);
    const real=overrides[name]??await import(name.startsWith('.')?new URL(name,fileUrl).href:name);
    const m=new vm.SyntheticModule(Object.keys(real),function(){for(const [k,v] of Object.entries(real))this.setExport(k,v)},{context});
    cache.set(name,m);return m;
  };
  const mod=new vm.SourceTextModule(source,{context,importModuleDynamically:async name=>{const m=await wrap(name);if(m.status==='unlinked')await m.link(()=>{});if(m.status==='linked')await m.evaluate();return m;}});
  await mod.link(wrap);await mod.evaluate();return mod.namespace.default;
}
const call=async(handler,{actor,method='GET',query={},body})=>{
  const out={code:200,body:null,headers:{},status(n){this.code=n;return this},json(b){this.body=JSON.parse(JSON.stringify(b));return this},send(b){this.body=b;return this},setHeader(k,v){this.headers[k.toLowerCase()]=v;return this},write(){},end(){return this}};
  await handler({actor,method,query,body,headers:{}},out);return out;
};

/* Minimal RFC 4180 reader for the export's CSV (every field quoted, "" escapes). */
function parseCsv(text){
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}
    else if(c==='"')quoted=true;
    else if(c===','){row.push(field);field='';}
    else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}
    else if(c!=='\r')field+=c;
  }
  if(field||row.length){row.push(field);rows.push(row);}
  const [header=[],...body]=rows;
  return {header,records:body.map(r=>Object.fromEntries(header.map((h,i)=>[h,r[i]])))};
}

const run=Math.random().toString(36).slice(2,8);
const SHELL=`qap2${run}-u01-l01`,SHELL2=`qap2${run}-u01-l02`,DRAFT=`qa-p2-${run}`;
const ids={teacherAuth:randomUUID(),otherTeacherAuth:randomUUID(),studentA:randomUUID(),studentB:randomUUID()};
const lesson=(answer,withQ3)=>({id:DRAFT,title:'QA P2 '+run,status:'draft',screens:[{id:'s1',title:'Q',blocks:[
  {id:'q1',type:'mcq',activity:{prompt:'Q1',options:[{id:'A',label:'a'},{id:'B',label:'b'}],answerKey:[answer]}},
  ...(withQ3?[{id:'q3',type:'mcq',activity:{prompt:'Q3',options:[{id:'A',label:'a'},{id:'B',label:'b'}],answerKey:['A']}}]:[])]}]});
const R1=lesson('A',true),R2=lesson('B',false),R3={...lesson('B',false),title:'QA P2 R3 '+run};
const rows={};

async function seed(){
  const [t]=await sql`INSERT INTO users(external_auth_id,email,display_name,role,is_active) VALUES(${ids.teacherAuth},${'qa-p2-t-'+run+'@example.invalid'},'QA P2 Teacher','teacher',TRUE) RETURNING user_id`;
  const [ua]=await sql`INSERT INTO users(external_auth_id,email,display_name,role,is_active) VALUES(${ids.studentA},NULL,'QA P2 A','student',TRUE) RETURNING user_id`;
  const [ub]=await sql`INSERT INTO users(external_auth_id,email,display_name,role,is_active) VALUES(${ids.studentB},NULL,'QA P2 B','student',TRUE) RETURNING user_id`;
  rows.teacherResearch=t.user_id;rows.studentAResearch=ua.user_id;rows.studentBResearch=ub.user_id;
  await sql`INSERT INTO auth_users(user_id,email,display_name,role) VALUES(${ids.teacherAuth},${'qa-p2-t-'+run+'@example.invalid'},'QA P2 Teacher','teacher'),(${ids.otherTeacherAuth},${'qa-p2-o-'+run+'@example.invalid'},'QA P2 Other','teacher')`;
  rows.codeA=('QAP2'+run+'A').toUpperCase();rows.codeB=('QAP2'+run+'B').toUpperCase();
  await sql`INSERT INTO auth_users(user_id,student_id,display_name,role) VALUES(${ids.studentA},${rows.codeA},'QA P2 A','student'),(${ids.studentB},${rows.codeB},'QA P2 B','student')`;
  const [c]=await sql`INSERT INTO classes(teacher_id,class_name,course_id,academic_year) VALUES(${rows.teacherResearch},${'QA P2 '+run},'objective-first-b2','QA') RETURNING class_id`;
  rows.classId=c.class_id;
  await sql`INSERT INTO auth_class_members(class_id,student_user_id,status) VALUES(${String(c.class_id)},${ids.studentA},'active'),(${String(c.class_id)},${ids.studentB},'active')`;
  await sql`INSERT INTO studio_lesson_drafts_v1(lesson_id,owner_user_id,course_profile_id,title,lesson,revision) VALUES(${DRAFT},${ids.teacherAuth},'objective-first-b2',${R1.title},${JSON.stringify(R1)}::jsonb,1)`;
  for(const activity of ['q1','q3']){
    const [a]=await sql`INSERT INTO assignments(teacher_id,class_id,resource_id,activity_id,title,status) VALUES(${rows.teacherResearch},${rows.classId},${SHELL},${activity},${'QA P2 '+activity},'active') RETURNING assignment_id`;
    rows['assignment_'+activity]=a.assignment_id;
  }
}
const setDraft=(rev,l)=>sql`UPDATE studio_lesson_drafts_v1 SET lesson=${JSON.stringify(l)}::jsonb,revision=${rev},updated_at=NOW() WHERE lesson_id=${DRAFT}`;
const publish=(rev,shellId=SHELL)=>recordCoursePublication(sql,{ownerId:ids.teacherAuth,draftId:DRAFT,revision:rev,shellId,slot:{}},{gate:()=>[]});

async function cleanup(){
  await sql`DELETE FROM events WHERE class_id=${rows.classId}`;
  await sql`DELETE FROM participants WHERE session_id IN (SELECT session_id FROM sessions WHERE class_id=${rows.classId})`;
  await sql`DELETE FROM sessions WHERE class_id=${rows.classId}`;
  await sql`DELETE FROM submissions WHERE assignment_id IN (SELECT assignment_id FROM assignments WHERE class_id=${rows.classId})`;
  await sql`DELETE FROM assignments WHERE class_id=${rows.classId}`;
  await sql`DELETE FROM auth_class_members WHERE class_id=${String(rows.classId)}`;
  await sql`DELETE FROM classes WHERE class_id=${rows.classId}`;
  await sql`DELETE FROM studio_course_publication_versions_v1 WHERE shell_id IN (${SHELL},${SHELL2})`;
  await sql`DELETE FROM studio_course_publications_v1 WHERE shell_id IN (${SHELL},${SHELL2})`;
  await sql`DELETE FROM studio_lesson_drafts_v1 WHERE lesson_id=${DRAFT} OR lesson_id LIKE ${DRAFT+'-t%'}`;
  await sql`DELETE FROM auth_users WHERE user_id IN (${ids.teacherAuth},${ids.otherTeacherAuth},${ids.studentA},${ids.studentB})`;
  await sql`DELETE FROM users WHERE external_auth_id IN (${ids.teacherAuth},${ids.studentA},${ids.studentB},${ids.otherTeacherAuth})`;
}

try{
  await seed();
  const studentA={user_id:ids.studentA,role:'student',student_id:rows.codeA,display_name:'QA P2 A'};
  const studentB={user_id:ids.studentB,role:'student',student_id:rows.codeB,display_name:'QA P2 B'};
  const teacher={user_id:ids.teacherAuth,role:'teacher',email:'qa-p2-t-'+run+'@example.invalid'};
  const other={user_id:ids.otherTeacherAuth,role:'teacher',email:'qa-p2-o-'+run+'@example.invalid'};
  const authMock={...await import('../../server/_auth.js'),requireAuth:async req=>req.actor,requireSameOrigin:()=>true};
  const dbMock={...await import('../../server/_research-db.js'),getResearchDb:()=>sql};
  const submissions=await loadWith('../../server/research/submissions.js',{'../_auth.js':authMock,'../_research-db.js':dbMock});
  const exporter=await loadWith('../../server/research/export.js',{'../_auth.js':authMock,'../_research-db.js':dbMock});

  // 1-2. Publish R1: publication and history in one statement.
  let p=await publish(1);
  const [h1]=await sql`SELECT count(*)::int AS n, bool_and(lesson=${JSON.stringify(R1)}::jsonb) AS same FROM studio_course_publication_versions_v1 WHERE shell_id=${SHELL}`;
  check('1 publish R1 stores publication + history (same content)',p.ok&&p.versionRecorded&&h1.n===1&&h1.same,JSON.stringify({ok:p.ok,history:h1.n}));
  // Race on a lesson that is not published yet: both calls must succeed, one history row.
  const both=await Promise.all([publish(1,SHELL2),publish(1,SHELL2)]);
  const [h1b]=await sql`SELECT count(*)::int AS n FROM studio_course_publication_versions_v1 WHERE shell_id=${SHELL2} AND draft_id=${DRAFT} AND draft_revision=1`;
  check('2 two concurrent first publishes of R1: BOTH succeed for revision 1, exactly one history row',
    both.length===2&&both.every(x=>x.ok===true&&x.revision===1&&x.versionRecorded===true)&&h1b.n===1,
    JSON.stringify({results:both.map(x=>({ok:x.ok,revision:x.revision,idempotent:x.idempotent===true})),historyRows:h1b.n}));

  // 3. Student A opens R1; Teacher publishes R2 (q3 removed, q1 answer changed).
  const receiptA=issueVersionReceipt({userId:ids.studentA,shellId:SHELL,draftId:DRAFT,revision:1});
  await setDraft(2,R2);p=await publish(2);
  const receiptB=issueVersionReceipt({userId:ids.studentB,shellId:SHELL,draftId:DRAFT,revision:2});
  const old=await lessonForVersion(sql,{shellId:SHELL,draftId:DRAFT,revision:1});
  check('3 R2 published; R1 still retrievable from history',p.ok&&old&&old.current===false&&old.lesson.screens[0].blocks.some(b=>b.id==='q3'));
  const stale=await publish(1);
  const [still2]=await sql`SELECT draft_revision FROM studio_course_publications_v1 WHERE shell_id=${SHELL}`;
  check('4 an older revision cannot overwrite the newer one',stale.ok===false&&still2.draft_revision===2,JSON.stringify({code:stale.code,current:still2.draft_revision}));

  // 5-7. Submit (real handler, real SQL incl. jsonb_path_exists).
  const sub=(actor,activity,receipt,consent)=>call(submissions,{actor,method:'POST',body:{assignmentId:rows['assignment_'+activity],clientRequestId:randomUUID(),researchConsent:consent,
    response:{resourceId:SHELL,activityId:activity,value:{'0':'0'}},...(receipt?{lessonVersionReceipt:receipt}:{})}});
  let r=await sub(studentA,'q1',receiptA,true);
  const vA=r.body?.submission?.metadata?.lessonVersion;
  check('5 A submits q1 on R1 after R2 was published: stored as R1, not current',r.code===201&&vA?.revision===1&&vA?.currentAtSubmit===false&&vA?.currentRevisionAtSubmit===2,JSON.stringify(vA));
  r=await sub(studentA,'q3',receiptA,true);
  check('6 A submits q3 (removed in R2) with the R1 receipt: accepted',r.code===201);
  r=await sub(studentB,'q3',receiptB,false);
  check('7 B submits q3 with an R2 receipt: refused ACTIVITY_NOT_IN_VERSION',r.code===409&&r.body.code==='ACTIVITY_NOT_IN_VERSION');
  r=await sub(studentB,'q1',null,false);
  check('8a no receipt for a Studio activity: refused',r.code===409&&r.body.code==='LESSON_VERSION_REQUIRED');
  r=await sub(studentB,'q1',receiptB,false);
  check('8b B submits q1 on R2 without consent: accepted',r.code===201&&r.body.submission.metadata.researchConsent===false);

  // 9. A failed history write publishes nothing (atomic statement). The rename happens inside a
  //    transaction that is ALWAYS rolled back, so the table can never stay renamed.
  await setDraft(3,R3);
  const client=new Client(url);await client.connect();
  const tx=async(parts,...v)=>(await client.query(parts.reduce((text,part,i)=>text+'$'+i+part),v)).rows;
  let failed=null;
  try{
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query('ALTER TABLE studio_course_publication_versions_v1 RENAME TO studio_course_publication_versions_v1_qa_off');
    try{await recordCoursePublication(tx,{ownerId:ids.teacherAuth,draftId:DRAFT,revision:3,shellId:SHELL,slot:{}},{gate:()=>[]});}
    catch(e){failed=e.code;}
  }finally{
    await client.query('ROLLBACK').catch(()=>{});
    await client.end().catch(()=>{});
  }
  const [cur]=await sql`SELECT draft_revision FROM studio_course_publications_v1 WHERE shell_id=${SHELL}`;
  const [restored]=await sql`SELECT to_regclass('public.studio_course_publication_versions_v1') IS NOT NULL AS ok`;
  check('9 history write fails -> nothing published (still R2); table name restored by rollback',failed==='42P01'&&cur.draft_revision===2&&restored.ok,JSON.stringify({failed,current:cur.draft_revision,tableRestored:restored.ok}));
  p=await publish(3);
  check('10 publish R3 after the table is back: ok',p.ok&&p.revision===3);

  // 11-15. Live Class events before/after consent, and the research export.
  const [se]=await sql`INSERT INTO sessions(class_id,teacher_id,lesson_id,join_code,status,started_at) VALUES(${rows.classId},${rows.teacherResearch},${SHELL},${'QAP2'+run},'active',NOW()) RETURNING session_id`;
  const [pa]=await sql`INSERT INTO participants(session_id,student_user_id,participant_code,display_name) VALUES(${se.session_id},${rows.studentAResearch},${rows.codeA},'QA P2 A') RETURNING participant_id`;
  const [pb]=await sql`INSERT INTO participants(session_id,student_user_id,participant_code,display_name) VALUES(${se.session_id},${rows.studentBResearch},${rows.codeB},'QA P2 B') RETURNING participant_id`;
  const ev=(pid,type,when)=>sql`INSERT INTO events(session_id,class_id,participant_id,lesson_id,activity_id,event_type,occurred_at,metadata) VALUES(${se.session_id},${rows.classId},${pid},${SHELL},'q1',${type},${when},'{}'::jsonb)`;
  await ev(pa.participant_id,'qa.before-consent',new Date(Date.now()-3600e3));
  await ev(pa.participant_id,'qa.after-consent',new Date(Date.now()+60e3));
  await ev(pb.participant_id,'qa.no-consent',new Date(Date.now()+60e3));
  const sx=await call(exporter,{actor:teacher,query:{kind:'submissions',classId:String(rows.classId)}});
  const ex=await call(exporter,{actor:teacher,query:{kind:'events',classId:String(rows.classId)}});
  const subRows=sx.body.rows||[],evRows=ex.body.rows||[];
  check('11 submissions CSV: only A\'s consented submissions, with R1',subRows.length===2&&subRows.every(x=>x.lesson_revision===1&&x.lesson_current_at_submit===false),JSON.stringify(subRows.map(x=>[x.activity_id,x.lesson_revision])));
  const types=evRows.map(x=>x.event_type).sort();
  check('12 events CSV: A\'s live event after consent + A\'s two submission events; nothing before consent; nothing from B',
    JSON.stringify(types)===JSON.stringify(['assignment.submitted','assignment.submitted','qa.after-consent']),JSON.stringify(types));
  const idsSeen=new Set([...subRows,...evRows].map(x=>x.research_participant_id));
  check('13 one research ID for A across both CSVs',idsSeen.size===1&&[...idsSeen][0].startsWith('P-'));
  check('14 no Student ID or name in the CSVs',!JSON.stringify([subRows,evRows]).includes(rows.codeA)&&!JSON.stringify([subRows,evRows]).includes('QA P2 A'));
  const denied=await call(exporter,{actor:other,query:{kind:'submissions',classId:String(rows.classId)}});
  check('15 a teacher of another class cannot export this class',denied.code===403);
  const responses=await call(submissions,{actor:teacher,query:{assignmentId:rows.assignment_q1}});
  check('16 Teacher Responses shows both A and B for q1',responses.code===200&&responses.body.submissions.length===2);

  // 17-20. The downloaded files themselves (format=csv), not only the JSON view.
  const sc=await call(exporter,{actor:teacher,query:{kind:'submissions',classId:String(rows.classId),format:'csv'}});
  const ec=await call(exporter,{actor:teacher,query:{kind:'events',classId:String(rows.classId),format:'csv'}});
  const subCsv=parseCsv(String(sc.body||'')),evCsv=parseCsv(String(ec.body||''));
  const SUB_COLS=['research_participant_id','submission_id','assignment_id','attempt_no','submitted_at','score','max_score','activity_id','class_id',
    'lesson_shell_id','lesson_draft_id','lesson_revision','lesson_opened_at','lesson_current_at_submit','lesson_current_revision_at_submit'];
  const EV_COLS=['research_participant_id','source','session_id','class_id','lesson_id','activity_id','event_type','occurred_at','submission_id','lesson_revision','consent_since'];
  check('17 submissions CSV: text/csv, header complete, 2 rows (A only), lesson_revision 1, not current at submit',
    String(sc.headers['content-type']).startsWith('text/csv')&&SUB_COLS.every(c=>subCsv.header.includes(c))&&subCsv.records.length===2&&
    subCsv.records.every(r=>r.lesson_revision==='1'&&r.lesson_current_at_submit==='false'&&r.lesson_current_revision_at_submit==='2'&&r.lesson_shell_id===SHELL&&r.lesson_draft_id===DRAFT),
    JSON.stringify({rows:subCsv.records.length,revisions:subCsv.records.map(r=>r.lesson_revision),missing:SUB_COLS.filter(c=>!subCsv.header.includes(c))}));
  const evTypes=evCsv.records.map(r=>r.event_type).sort();
  check('18 events CSV: header complete; A\'s Live Class event after consent + 2 submission events; no pre-consent event, nothing from B',
    String(ec.headers['content-type']).startsWith('text/csv')&&EV_COLS.every(c=>evCsv.header.includes(c))&&
    JSON.stringify(evTypes)===JSON.stringify(['assignment.submitted','assignment.submitted','qa.after-consent'])&&
    !evTypes.includes('qa.before-consent')&&!evTypes.includes('qa.no-consent')&&
    evCsv.records.filter(r=>r.source==='submission').every(r=>r.lesson_revision==='1'),
    JSON.stringify({types:evTypes,missing:EV_COLS.filter(c=>!evCsv.header.includes(c))}));
  const jsonId=[...idsSeen][0],csvIds=new Set([...subCsv.records,...evCsv.records].map(r=>r.research_participant_id));
  const subIdsInEvents=subCsv.records.every(r=>evCsv.records.some(e=>e.source==='submission'&&e.submission_id===r.submission_id&&e.research_participant_id===r.research_participant_id));
  check('19 one research ID across both CSV files, equal to the JSON export; each submission joins its event by submission_id',
    csvIds.size===1&&[...csvIds][0]===jsonId&&subIdsInEvents,JSON.stringify({ids:csvIds.size,sameAsJson:[...csvIds][0]===jsonId,joined:subIdsInEvents}));
  const csvText=String(sc.body)+String(ec.body);
  check('20 CSV files contain no Student ID, name or B\'s data',
    !csvText.includes(rows.codeA)&&!csvText.includes(rows.codeB)&&!csvText.includes('QA P2 A')&&!csvText.includes('QA P2 B')&&
    ![...subCsv.records,...evCsv.records].some(r=>r.submission_id&&!subCsv.records.some(s=>s.submission_id===r.submission_id)));

  // 21. Hand-over: an Admin copies the published draft to a Teacher; the copy takes the slot
  //     over once (real SQL lineage rule); the original can no longer overwrite it.
  const handed={code:0,body:null,status(n){this.code=n;return this},json(b){this.body=b;return this}};
  await copyDraftToTeacher(sql,{role:'admin',user_id:ids.teacherAuth},{draftId:DRAFT,teacherEmail:'qa-p2-o-'+run+'@example.invalid'},handed,
    {env:{STUDIO_EDITOR_EMAILS:'qa-p2-o-'+run+'@example.invalid'}});
  const copyId=handed.body?.draftId;
  const takeover=copyId?await recordCoursePublication(sql,{ownerId:ids.otherTeacherAuth,draftId:copyId,revision:1,shellId:SHELL,slot:{}},{gate:()=>[]}):{ok:false};
  const [now]=await sql`SELECT draft_id,published_by FROM studio_course_publications_v1 WHERE shell_id=${SHELL}`;
  const [hist]=await sql`SELECT count(DISTINCT draft_id)::int AS drafts FROM studio_course_publication_versions_v1 WHERE shell_id=${SHELL}`;
  await setDraft(4,{...R3,title:'QA P2 R4 '+run});
  const back=await publish(4);
  check('21 hand-over: Teacher copy publishes over the Admin publication; history keeps both drafts; the original cannot take it back',
    handed.code===201&&takeover.ok===true&&now.draft_id===copyId&&String(now.published_by)===ids.otherTeacherAuth&&hist.drafts===2&&back.ok===false,
    JSON.stringify({copy:handed.code,takeover:takeover.ok,current:now?.draft_id===copyId,historyDrafts:hist?.drafts,originalBack:back.ok}));
}catch(error){
  check('script error',false,error?.code||error?.message);
}finally{
  if(!process.argv.includes('--keep'))await cleanup().catch(e=>console.error('cleanup failed',e?.message));
}
const failed=results.filter(r=>!r.ok);
console.log(`\n${results.length-failed.length}/${results.length} PASS`+(failed.length?` · FAIL: ${failed.map(f=>f.name.split(' ')[0]).join(', ')}`:''));
process.exit(failed.length?1:0);
