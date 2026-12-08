import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as lessonVersionModule from '../server/research/lesson-version.js';

const source=await readFile(new URL('../server/research/submissions.js',import.meta.url),'utf8');
const {SourceTextModule,SyntheticModule}=vm;
if(!SourceTextModule)throw Error('Run with node --experimental-vm-modules');

function harness(){
 const teacher={user_id:'teacher-uuid',role:'teacher',email:'teacher@example.invalid'};
 const student={user_id:'student-uuid',student_id:'QA001',display_name:'Student QA',role:'student'};
 const outsider={user_id:'another-teacher-uuid',role:'teacher',email:'outside@example.invalid'};
 const assignment={assignment_id:'assignment-uuid',teacher_id:'teacher-uuid',class_id:'class-uuid',
  resource_id:'u6-reading',activity_id:'jigsaw-answer-1',status:'active',title:'U6 Jigsaw',
  attempt_limit:3,deadline:null,late_policy:'allow-late'};
 const submissions=[];
 const publication={shellId:'objective-first-b2-u04-l01',current:null,blocks:[],lessons:{},history:[]};
 const jigsawState={enabled:false,account:'A',verified:true,passage:'I saw a science laboratory on my first day at school.',photoLabels:['Mavis Carver','Anita Green','Neil Johnson']};
 let next=0;
 const sql=async(parts,...args)=>{
  const q=parts.join('?').replace(/\s+/g,' ').trim();
  if(q.includes('FROM assignments WHERE assignment_id=')&&q.includes('status='))return args[0]===assignment.assignment_id?[assignment]:[];
  if(q.includes('FROM assignments WHERE assignment_id='))return args[0]===assignment.assignment_id?[assignment]:[];
  if(q.includes('FROM reading_jigsaw_materials j LEFT JOIN reading_jigsaw_members m'))return jigsawState.enabled?[{source_text_verified:jigsawState.verified,photo_assets_verified:jigsawState.verified,
      account:jigsawState.account,passage:jigsawState.passage,photo_labels:jigsawState.photoLabels}]:[];
  if(q.includes('FROM auth_class_members'))return args[0]===assignment.class_id&&args[1]===student.user_id?[{one:1}]:[];
  if(q.includes('FROM users WHERE external_auth_id='))return [{user_id:teacher.user_id}];
  if(q.includes('SELECT 1 FROM classes'))return args[0]===assignment.class_id&&
    (args[1]===teacher.user_id||args[2]===teacher.user_id)?[{one:1}]:[];
  if(q.includes('SELECT COALESCE(MAX(attempt_no)'))return [{n:submissions.filter(x=>x.assignment_id===args[0]&&x.student_user_id===args[1]).length}];
  if(q.includes('FROM submissions WHERE assignment_id=')&&q.includes('client_request_id=')&&q.includes('same_payload')){
   return submissions.filter(x=>x.assignment_id===args[1]&&x.student_user_id===args[2]&&x.client_request_id===args[3])
    .map(x=>({...x,same_payload:JSON.stringify(x.response)===JSON.stringify(args[0])}));
  }
  if(q.includes('INSERT INTO submissions(')){
   const [assignmentId,userId,studentCode,studentName,response,attempt,metadata,requestId]=args;
   const status='submitted';
   if(submissions.some(x=>x.assignment_id===assignmentId&&x.student_user_id===userId&&
     (x.attempt_no===attempt||x.client_request_id===requestId)))return [];
   const row={submission_id:'receipt-'+(++next),assignment_id:assignmentId,student_user_id:userId,
    student_code:studentCode,student_name:studentName,response,attempt_no:attempt,status,
    metadata,client_request_id:requestId,submitted_at:'2026-11-16T00:00:00Z'};
   submissions.push(row);return [row];
  }
  if(q.includes('INSERT INTO events('))return [];
  if(q.startsWith('SELECT draft_id,draft_revision, jsonb_path_exists'))return publication.current&&args[1]===publication.shellId?[{draft_id:publication.current.draftId,draft_revision:publication.current.revision,has_activity:publication.blocks.includes(args[0])}]:[];
  if(q.startsWith('SELECT draft_id,draft_revision,lesson,published_by FROM studio_course_publications_v1'))return publication.current?[{draft_id:publication.current.draftId,draft_revision:publication.current.revision,lesson:publication.lessons[publication.current.revision],published_by:'teacher-uuid'}]:[];
  if(q.startsWith('SELECT lesson,published_by FROM studio_course_publication_versions_v1'))return publication.history.includes(args[2])&&publication.lessons[args[2]]?[{lesson:publication.lessons[args[2]],published_by:'teacher-uuid'}]:[];
  if(q.includes('FROM submissions s JOIN assignments a')&&q.includes('WHERE s.assignment_id=')){
   return submissions.filter(x=>x.assignment_id===args[0]&&
     (!q.includes('s.student_user_id=')||x.student_user_id===args[1]))
     .map(x=>({...x,title:assignment.title,class_id:assignment.class_id,
      resource_id:assignment.resource_id,activity_id:assignment.activity_id}));
  }
  if(q.includes('FROM submissions s JOIN assignments a')&&q.includes('WHERE s.student_user_id=')){
   return submissions.filter(x=>x.student_user_id===args[0]);
  }
  if(q.includes('FROM submissions s JOIN assignments a')&&q.includes('JOIN classes c')){
   return args.includes(teacher.user_id)?submissions:[];
  }
  throw Error('Unexpected SQL in M3 test: '+q);
 };
 const specs={
  '../_research-db.js':{getResearchDb:()=>sql},
  './lesson-version.js':{...lessonVersionModule},
  '../_auth.js':{
   requireAuth:async(req,res)=>{if(!req.actor){res.status(401).json({ok:false});return null}return req.actor},
   requireSameOrigin:()=>true,
   teacherOwnsClass:async(_sql,u,classId)=>u.role==='admin'||(u.role==='teacher'&&u.user_id===teacher.user_id&&classId===assignment.class_id),
   studentInClass:async(_sql,u,classId)=>u.role==='student'&&u.user_id===student.user_id&&classId===assignment.class_id,
   ensureResearchStaffUser:async()=>teacher.user_id
  },
  '../_submission-schema-contract.js':{requireSubmissionSchema:async()=>true},
  '../_submission-payload-contract.js':{validateAssignedResponse:(a,r)=>{
   if(r.resourceId!==a.resource_id)return {ok:false,code:'RESOURCE_MISMATCH',error:'resource'};
   if(r.activityId!==a.activity_id)return {ok:false,code:'ACTIVITY_MISMATCH',error:'activity'};
   if(!Object.hasOwn(r,'value'))return {ok:false,code:'ANSWER_MISSING',error:'answer'};
   return {ok:true,response:{resourceId:a.resource_id,activityId:a.activity_id,value:r.value}};
  }}
 };
 return {teacher,student,outsider,assignment,submissions,jigsawState,specs,publication};
}
async function loadHandler(h){
 const context=vm.createContext({console,Date,JSON,String,Number,Boolean,Math,Array,Object,RegExp,Error});
 const main=new SourceTextModule(source,{context,identifier:'submissions-api'});
 const modules=new Map();
 await main.link(async(specifier)=>{
  if(!h.specs[specifier])throw Error('Unsupported import '+specifier);
  if(!modules.has(specifier)){
   const values=h.specs[specifier];
   modules.set(specifier,new SyntheticModule(Object.keys(values),function(){
    for(const [key,value] of Object.entries(values))this.setExport(key,value);
   },{context,identifier:specifier}));
  }
  return modules.get(specifier);
 });
 await main.evaluate();return main.namespace.default;
}
async function call(handler,{actor,method='GET',body={},assignmentId}={}){
 const result={code:200,body:null};
 const req={actor,method,body,query:assignmentId?{assignmentId}:{},headers:{}};
 const res={status(code){result.code=code;return this},json(data){result.body=JSON.parse(JSON.stringify(data));return this},
   setHeader(){return this}};
 await handler(req,res);
 return result;
}
test('M3 API Student Submit → Teacher Responses → reload, idempotence and cross-role privacy',async()=>{
 const h=harness();const handler=await loadHandler(h);
 const response={resourceId:'u6-reading',activityId:'jigsaw-answer-1',value:{evidence:'Page 4',why:'Because...'},forgedScore:100};
 const data={assignmentId:h.assignment.assignment_id,clientRequestId:'10000000-0000-4000-8000-000000000011',response};
 const first=await call(handler,{actor:h.student,method:'POST',body:data});
 assert.equal(first.code,201);
 assert.ok(first.body.submission.submission_id);
 assert.equal(Object.hasOwn(first.body.submission.response,'forgedScore'),false);
 const duplicate=await call(handler,{actor:h.student,method:'POST',body:data});
 assert.equal(duplicate.code,200);assert.equal(duplicate.body.idempotent,true);
 assert.equal(duplicate.body.submission.submission_id,first.body.submission.submission_id);
 const tamper=await call(handler,{actor:h.student,method:'POST',body:{...data,response:{...response,value:{evidence:'changed'}}}});
 assert.equal(tamper.code,409);assert.equal(tamper.body.code,'IDEMPOTENCY_PAYLOAD_CONFLICT');
 const mismatch=await call(handler,{actor:h.student,method:'POST',body:{...data,clientRequestId:'10000000-0000-4000-8000-000000000012',response:{...response,activityId:'wrong'}}});
 assert.equal(mismatch.code,400);assert.equal(mismatch.body.code,'ACTIVITY_MISMATCH');
 const teacherRead=await call(handler,{actor:h.teacher,assignmentId:h.assignment.assignment_id});
 assert.equal(teacherRead.code,200);assert.equal(teacherRead.body.submissions.length,1);
 const teacherReload=await call(handler,{actor:h.teacher,assignmentId:h.assignment.assignment_id});
 assert.equal(teacherReload.body.submissions[0].submission_id,first.body.submission.submission_id);
 const studentReload=await call(handler,{actor:h.student,assignmentId:h.assignment.assignment_id});
 assert.equal(studentReload.code,200);assert.equal(studentReload.body.submissions.length,1);
 const guest=await call(handler,{actor:null,assignmentId:h.assignment.assignment_id});
 assert.equal(guest.code,401);
 const other=await call(handler,{actor:h.outsider,assignmentId:h.assignment.assignment_id});
 assert.equal(other.code,403);
 const teacherPosting=await call(handler,{actor:h.teacher,method:'POST',body:{...data,clientRequestId:'10000000-0000-4000-8000-000000000013'}});
 assert.equal(teacherPosting.code,403);
 assert.equal(h.submissions.length,1);
});

test('U6 server requires role assignment, reviewed media and nonempty Evidence & Why before Submit',async()=>{
 const h=harness();h.jigsawState.enabled=true;
 const handler=await loadHandler(h);
 const base={assignmentId:h.assignment.assignment_id,clientRequestId:'10000000-0000-4000-8000-000000000021',
  response:{resourceId:'u6-reading',activityId:'jigsaw-answer-1',
   value:{account:'A',photoName:'Mavis Carver',evidence:'I saw a science laboratory',why:'It suggests a school with a lab',yearEstimate:'an older period'}}};
 h.jigsawState.account=null;
 const missing=await call(handler,{actor:h.student,method:'POST',body:base});
 assert.equal(missing.code,403);assert.equal(missing.body.code,'READING_NOT_ASSIGNED');
 h.jigsawState.account='A';h.jigsawState.verified=false;
 const unverified=await call(handler,{actor:h.student,method:'POST',body:base});
 assert.equal(unverified.code,423);assert.equal(unverified.body.code,'SOURCE_REVIEW_REQUIRED');
 h.jigsawState.verified=true;
 const wrongRole=await call(handler,{actor:h.student,method:'POST',body:{...base,response:{...base.response,value:{...base.response.value,account:'B'}}}});
 assert.equal(wrongRole.code,403);assert.equal(wrongRole.body.code,'ACCOUNT_MISMATCH');
 const incomplete=await call(handler,{actor:h.student,method:'POST',body:{...base,response:{...base.response,value:{...base.response.value,why:''}}}});
 assert.equal(incomplete.code,400);assert.equal(incomplete.body.code,'EVIDENCE_WHY_REQUIRED');
 const notInText=await call(handler,{actor:h.student,method:'POST',body:{...base,response:{...base.response,value:{...base.response.value,evidence:'This quotation does not appear anywhere in my text'}}}});
 assert.equal(notInText.code,400);assert.equal(notInText.body.code,'EVIDENCE_NOT_IN_TEXT');
 const noPhoto=await call(handler,{actor:h.student,method:'POST',body:{...base,response:{...base.response,value:{...base.response.value,photoName:'Not a printed photograph'}}}});
 assert.equal(noPhoto.code,400);assert.equal(noPhoto.body.code,'PHOTO_MATCH_REQUIRED');
 const noYear=await call(handler,{actor:h.student,method:'POST',body:{...base,response:{...base.response,value:{...base.response.value,yearEstimate:''}}}});
 assert.equal(noYear.code,400);assert.equal(noYear.body.code,'YEAR_ESTIMATE_REQUIRED');
 const good=await call(handler,{actor:h.student,method:'POST',body:base});
 assert.equal(good.code,201);
 assert.equal(good.body.submission.response.value.account,'A');
 const teacher=await call(handler,{actor:h.teacher,assignmentId:h.assignment.assignment_id});
 assert.equal(teacher.code,200);assert.equal(teacher.body.submissions.length,1);
 const reload=await call(handler,{actor:h.teacher,assignmentId:h.assignment.assignment_id});
 assert.equal(reload.body.submissions[0].submission_id,good.body.submission.submission_id);
 assert.equal(h.submissions.length,1);
});

test('Courses lesson version: Submit must prove a retrievable version that contains the assigned activity',async()=>{
 process.env.RESEARCH_PSEUDONYM_KEY='test-key';
 const {issueVersionReceipt}=lessonVersionModule;
 const lessonWith=ids=>({screens:[{blocks:ids.map(id=>({id,type:'mcq',activity:{prompt:'Q',options:[{id:'A',label:'a'},{id:'B',label:'b'}],answerKey:['A']}}))}]});
 const h=harness();
 Object.assign(h.assignment,{resource_id:'objective-first-b2-u04-l01',activity_id:'blk-reading-1',title:'U4.1'});
 // R3 has the activity; R4 (published while the Student works) removed it.
 h.publication.lessons={3:lessonWith(['blk-reading-1','blk-2']),4:lessonWith(['blk-2'])};
 h.publication.history=[3,4];h.publication.blocks=['blk-reading-1'];h.publication.current={draftId:'draft-b2-u41',revision:3};
 const handler=await loadHandler(h);
 const response={resourceId:'objective-first-b2-u04-l01',activityId:'blk-reading-1',value:{'0':'1'}};
 const base={assignmentId:h.assignment.assignment_id,response,researchConsent:true};
 const receipt=r=>issueVersionReceipt({userId:h.student.user_id,shellId:'objective-first-b2-u04-l01',draftId:'draft-b2-u41',revision:r});
 const opened=receipt(3);
 let n=0;const post=body=>call(handler,{actor:h.student,method:'POST',body:{...base,clientRequestId:'20000000-0000-4000-8000-00000000000'+(++n),...body}});
 let out=await post({});
 assert.deepEqual([out.code,out.body.code],[409,'LESSON_VERSION_REQUIRED'],'Studio activity needs the receipt');
 out=await post({lessonVersionReceipt:opened.replace(/.$/,c=>c==='A'?'B':'A')});
 assert.deepEqual([out.code,out.body.code],[409,'LESSON_VERSION_INVALID'],'tampered receipt');
 out=await post({lessonVersionReceipt:issueVersionReceipt({userId:'someone-else',shellId:'objective-first-b2-u04-l01',draftId:'draft-b2-u41',revision:3})});
 assert.deepEqual([out.code,out.body.code],[409,'LESSON_VERSION_MISMATCH'],'another student\'s receipt');
 out=await post({lessonVersionReceipt:receipt(9)});
 assert.deepEqual([out.code,out.body.code],[409,'LESSON_VERSION_UNAVAILABLE'],'version not on record');
 out=await post({lessonVersionReceipt:receipt(4)});
 assert.deepEqual([out.code,out.body.code],[409,'ACTIVITY_NOT_IN_VERSION'],'assigned activity missing from that version');
 // Teacher publishes R4 before the Student (who opened R3) submits.
 h.publication.current={draftId:'draft-b2-u41',revision:4};
 out=await post({lessonVersionReceipt:opened});
 assert.equal(out.code,201);
 const v=out.body.submission.metadata.lessonVersion;
 assert.deepEqual([v.shellId,v.draftId,v.revision,v.currentAtSubmit,v.currentRevisionAtSubmit],['objective-first-b2-u04-l01','draft-b2-u41',3,false,4]);
 assert.equal(out.body.submission.metadata.researchConsent,true);
 const teacher=await call(handler,{actor:h.teacher,assignmentId:h.assignment.assignment_id});
 assert.equal(teacher.body.submissions[0].metadata.lessonVersion.revision,3);
 // A static lesson sharing the slot id (no Studio activity, no receipt) keeps the legacy path.
 h.publication.blocks=[];
 out=await post({});
 assert.equal(out.code,201);assert.equal('lessonVersion' in out.body.submission.metadata,false);
});
