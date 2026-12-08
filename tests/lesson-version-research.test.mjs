/* Lesson version traceability: Student opens revision 1, Teacher publishes revision 2 while the
 * Student is still working, Check grades against revision 1, history keeps both versions, and
 * staff can reopen the exact version named in the research CSV. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as lessonVersion from '../server/research/lesson-version.js';
import {SLOT} from '../assets/js/authoring/destination-catalog.js';
import {COURSE_PROFILES} from '../assets/js/authoring/course-profile-registry.js';
import {resolveCourseSlot} from '../server/authoring/course-slots.js';
import {studioPermissions} from '../server/authoring/studio-entitlement.js';
import {projectCourseLesson,checkCourseActivity,courseImage} from '../server/authoring/course-learner.js';
const {SourceTextModule,SyntheticModule}=vm;
process.env.RESEARCH_PSEUDONYM_KEY='test-key';
const {issueVersionReceipt,readVersionReceipt}=lessonVersion;

const fixtures=JSON.parse(await readFile(new URL('./fixtures/type-scale-lessons.json',import.meta.url),'utf8'));
const SHELL='objective-first-b2-u05-l01';
const v1=structuredClone(fixtures['objective-first-b2'].lesson);
// Revision 2 changes the correct answer of q1 and removes q3.
const v2=structuredClone(v1);
const q1=v2.screens.flatMap(s=>s.blocks).find(b=>b.id==='q1');
q1.activity.answerKey=[q1.activity.options.find(o=>!q1.activity.answerKey.includes(o.id)).id];
for(const s of v2.screens)s.blocks=s.blocks.filter(b=>b.id!=='q3');

const STUDENT={user_id:'55555555-5555-4555-8555-555555555555',role:'student',student_id:'QA2026'};
const TEACHER={user_id:'11111111-1111-4111-8111-111111111111',role:'admin'};

function database(){
  const db={current:{draft_id:'draft-u51',draft_revision:1,lesson:v1,published_by:TEACHER.user_id,published_at:'2026-12-09T01:00:00Z'},history:[],historyTable:true};
  const sql=async(parts,...v)=>{
    const q=parts.join('?').replace(/\s+/g,' ').trim();
    if(q.startsWith('SELECT 1 FROM auth_class_members'))return [{}];
    if(q.includes('FROM studio_course_publications_v1 WHERE shell_id=')&&q.startsWith('SELECT lesson,published_by,draft_id'))return [db.current];
    if(q.startsWith('SELECT draft_id,draft_revision,lesson FROM studio_course_publications_v1'))return [db.current];
    if(q.startsWith('SELECT lesson,draft_revision FROM studio_course_publications_v1'))return [db.current];
    if(q.startsWith('INSERT INTO studio_course_publication_versions_v1')){
      if(!db.historyTable)throw Object.assign(Error('missing'),{code:'42P01'});
      if(!db.history.some(h=>h.draft_id===db.current.draft_id&&h.draft_revision===db.current.draft_revision))db.history.push(structuredClone(db.current));return [];
    }
    if(q.startsWith('SELECT lesson FROM studio_course_publication_versions_v1')){
      if(!db.historyTable)throw Object.assign(Error('missing'),{code:'42P01'});
      return db.history.filter(h=>h.draft_id===v[1]&&h.draft_revision===v[2]).map(h=>({lesson:h.lesson}));
    }
    throw Error('Unexpected SQL '+q);
  };
  return {db,sql};
}
async function load(store,actor){
  const source=await readFile(new URL('../server/authoring/publish-course.js',import.meta.url),'utf8');
  const mocks={
    '../_auth.js':{requireSameOrigin:()=>true,requireAuth:async(req,res,roles)=>roles.includes(actor.role)?actor:(res.status(403).json({ok:false}),null)},
    '../_research-db.js':{getResearchDb:()=>store.sql,isBoundToExpectedPreviewDatabase:()=>true},
    './course-publication.js':{recordCoursePublication:async()=>({ok:true})},
    './studio-entitlement.js':{studioPermissions},
    './course-slots.js':{resolveCourseSlot},
    './course-learner.js':{courseImage,projectCourseLesson,checkCourseActivity},
    '../content/catalog.js':{loadOverlay:async()=>({shells:[]})},
    '../research/lesson-version.js':{...lessonVersion},
    '../../assets/js/authoring/destination-catalog.js':{SLOT},
    '../../assets/js/authoring/course-profile-registry.js':{COURSE_PROFILES}
  };
  const context=vm.createContext({process:{env:{VERCEL_ENV:'preview'}},console,Buffer,URLSearchParams});
  const mod=new SourceTextModule(source,{context});const cache=new Map();
  await mod.link(async name=>{const o=mocks[name];if(!o)throw Error('Unknown '+name);
    if(!cache.has(name))cache.set(name,new SyntheticModule(Object.keys(o),function(){for(const [k,x] of Object.entries(o))this.setExport(k,x)},{context}));return cache.get(name);});
  await mod.evaluate();
  return async(method,{query={},body}={})=>{const out={code:200,body:null,status(n){this.code=n;return this},json(b){this.body=b;return this},setHeader(){return this}};
    await mod.namespace.default({method,query,body,headers:{}},out);return out;};
}
const correctOf=(lesson,id)=>{const a=lesson.screens.flatMap(s=>s.blocks).find(b=>b.id===id).activity;return String(a.options.findIndex(o=>a.answerKey.includes(o.id)));};

test('receipt: signed, bound to Student and lesson, expires',()=>{
  const r=issueVersionReceipt({userId:'u1',shellId:SHELL,draftId:'d1',revision:2,openedAt:new Date('2026-12-09T00:00:00Z')});
  const now=Date.parse('2026-12-09T01:00:00Z');
  assert.deepEqual(readVersionReceipt(r,{userId:'u1',shellId:SHELL,now}).version,{shellId:SHELL,draftId:'d1',revision:2,openedAt:'2026-12-09T00:00:00.000Z'});
  assert.equal(readVersionReceipt(r,{userId:'u2',shellId:SHELL,now}).code,'LESSON_VERSION_MISMATCH');
  assert.equal(readVersionReceipt(r,{userId:'u1',shellId:'objective-first-b2-u05-l02',now}).code,'LESSON_VERSION_MISMATCH');
  assert.equal(readVersionReceipt(r,{userId:'u1',shellId:SHELL,now:now+15*864e5}).code,'LESSON_VERSION_EXPIRED');
  const [payload,sig]=r.split('.');
  const forged=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(payload,'base64url')),r:9})).toString('base64url')+'.'+sig;
  assert.equal(readVersionReceipt(forged,{userId:'u1',shellId:SHELL,now}).code,'LESSON_VERSION_INVALID');
  assert.equal(readVersionReceipt(undefined,{userId:'u1',shellId:SHELL,now}).code,'LESSON_VERSION_REQUIRED');
});

test('Teacher publishes revision 2 while the Student works on revision 1: Check uses revision 1; staff can reopen both',async()=>{
  const store=database();
  const admin=await load(store,TEACHER),student=await load(store,STUDENT);
  // Revision 1 is published (history row written by the publish path).
  await lessonVersion.recordPublicationVersion(store.sql,SHELL);
  let out=await student('GET',{query:{shellId:SHELL}});
  assert.equal(out.code,200);
  assert.deepEqual([out.body.version.draftId,out.body.version.revision],['draft-u51',1]);
  const receipt=out.body.versionReceipt;assert.ok(receipt);
  assert.equal(JSON.stringify(out.body.lesson).includes('answerKey'),false,'answers never reach the Student');

  // Teacher publishes revision 2.
  store.db.current={...store.db.current,draft_revision:2,lesson:v2,published_at:'2026-12-09T01:30:00Z'};
  await lessonVersion.recordPublicationVersion(store.sql,SHELL);

  const answer1=correctOf(v1,'q1');assert.notEqual(answer1,correctOf(v2,'q1'));
  out=await student('POST',{body:{action:'check',shellId:SHELL,blockId:'q1',values:{0:answer1},versionReceipt:receipt}});
  assert.deepEqual([out.code,out.body.score.correctCount,out.body.score.lessonRevision],[200,1,1],'graded against the version opened');
  out=await student('POST',{body:{action:'check',shellId:SHELL,blockId:'q3',values:{0:correctOf(v1,'q3')},versionReceipt:receipt}});
  assert.equal(out.code,200,'q3 still exists in the version the Student opened');
  out=await student('POST',{body:{action:'check',shellId:SHELL,blockId:'q1',values:{0:answer1}}});
  assert.deepEqual([out.body.score.correctCount,out.body.score.lessonRevision],[0,2],'without a receipt: current version');
  const fresh=(await student('GET',{query:{shellId:SHELL}})).body;
  assert.equal(fresh.version.revision,2,'a reload opens the new version');

  // Staff reopen the exact version named in the CSV.
  out=await admin('GET',{query:{shellId:SHELL,draftId:'draft-u51',revision:'1'}});
  assert.deepEqual([out.code,out.body.version.current,correctOf(out.body.lesson,'q1')],[200,false,answer1]);
  out=await admin('GET',{query:{shellId:SHELL,draftId:'draft-u51',revision:'2'}});
  assert.equal(out.body.version.current,true);
  assert.equal((await student('GET',{query:{shellId:SHELL,draftId:'draft-u51',revision:'1'}})).body.version.revision,2,'Students cannot pick old versions');
});

test('without the history table (migration not applied) old versions cannot be graded, never silently mis-graded',async()=>{
  const store=database();store.db.historyTable=false;
  const student=await load(store,STUDENT);
  const receipt=(await student('GET',{query:{shellId:SHELL}})).body.versionReceipt;
  assert.equal(await lessonVersion.recordPublicationVersion(store.sql,SHELL),false);
  store.db.current={...store.db.current,draft_revision:2,lesson:v2};
  const out=await student('POST',{body:{action:'check',shellId:SHELL,blockId:'q1',values:{0:'0'},versionReceipt:receipt}});
  assert.deepEqual([out.code,out.body.code],[409,'LESSON_VERSION_CHANGED']);
});
