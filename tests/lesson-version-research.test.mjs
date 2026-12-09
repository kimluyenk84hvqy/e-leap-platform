/* Lesson version traceability (patch P2).
 * - Publishing writes the publication and its version-history row together, or neither.
 * - Two close publishes: only newer revisions replace; history keeps every published revision.
 * - Student opens R1; Teacher publishes R2 that replaces the picture and removes a question;
 *   the Student still gets R1's picture, and Check grades R1.
 * The fake database emulates the statements' effects; the same flow runs on real Postgres in
 * scripts/qa/p2-postgres-check.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as lessonVersion from '../server/research/lesson-version.js';
import {recordCoursePublication} from '../server/authoring/course-publication.js';
import {SLOT} from '../assets/js/authoring/destination-catalog.js';
import {COURSE_PROFILES} from '../assets/js/authoring/course-profile-registry.js';
import {resolveCourseSlot} from '../server/authoring/course-slots.js';
import {studioPermissions} from '../server/authoring/studio-entitlement.js';
import {projectCourseLesson,checkCourseActivity,courseImage} from '../server/authoring/course-learner.js';
import * as mediaGrants from '../server/authoring/media-grants.js';
import * as designApprovals from '../server/authoring/design-approvals.js';
const {SourceTextModule,SyntheticModule}=vm;
process.env.RESEARCH_PSEUDONYM_KEY='test-key';
const {issueVersionReceipt,readVersionReceipt}=lessonVersion;

const fixtures=JSON.parse(await readFile(new URL('./fixtures/type-scale-lessons.json',import.meta.url),'utf8'));
const SHELL='objective-first-b2-u05-l01',DRAFT='draft-u51';
const IMG1='11111111-aaaa-4aaa-8aaa-111111111111',IMG2='22222222-bbbb-4bbb-8bbb-222222222222';
const TEACHER={user_id:'11111111-1111-4111-8111-111111111111',role:'admin'};
const STUDENT={user_id:'55555555-5555-4555-8555-555555555555',role:'student',student_id:'QA2026A'};
const withImage=(lesson,assetId)=>{const l=structuredClone(lesson);l.screens[0].blocks.push({id:'photo',type:'image',content:{assetId,alt:'Photo'}});return l;};
const v1=withImage(fixtures['objective-first-b2'].lesson,IMG1);
// R2: different answer for q1, q3 removed, picture replaced.
const v2=withImage(fixtures['objective-first-b2'].lesson,IMG2);
const q1=v2.screens.flatMap(s=>s.blocks).find(b=>b.id==='q1');
q1.activity.answerKey=[q1.activity.options.find(o=>!q1.activity.answerKey.includes(o.id)).id];
for(const s of v2.screens)s.blocks=s.blocks.filter(b=>b.id!=='q3');
const v3=structuredClone(v2);v3.title='R3';

function database(){
  const db={current:null,history:[],drafts:new Map([[1,v1],[2,v2],[3,v3]]),historyTable:true,failHistoryOnce:false,
    media:new Map([[IMG1,{blob_path:'b/r1.png',content_type:'image/png',status:'archived'}],[IMG2,{blob_path:'b/r2.png',content_type:'image/png',status:'active'}]])};
  const missing=()=>Object.assign(Error('relation does not exist'),{code:'42P01'});
  const sql=async(parts,...v)=>{
    const q=parts.join('?').replace(/\s+/g,' ').trim();
    if(q.startsWith('SELECT 1 FROM auth_class_members'))return [{}];
    if(q.startsWith('SELECT lesson FROM studio_lesson_drafts_v1')){const l=db.drafts.get(v[2]);return v[0]===DRAFT&&v[1]===TEACHER.user_id&&l?[{lesson:structuredClone(l)}]:[];}
    if(q.startsWith('WITH up AS')){
      const [shell,draftId,owner,rev]=v;const lesson=db.drafts.get(rev);
      if(!lesson||draftId!==DRAFT||owner!==TEACHER.user_id)return [];
      const c=db.current;
      if(c&&!(c.draft_id===draftId&&c.published_by===owner&&c.draft_revision<rev))return [];
      // Atomic: if the history insert fails, the publication is not changed either.
      if(!db.historyTable||db.failHistoryOnce){db.failHistoryOnce=false;throw missing();}
      const row={shell_id:shell,draft_id:draftId,draft_revision:rev,published_by:owner,lesson:structuredClone(lesson),published_at:new Date().toISOString()};
      db.current=row;
      if(!db.history.some(h=>h.draft_revision===rev&&h.draft_id===draftId))db.history.push(structuredClone(row));
      return [{shell_id:shell,draft_revision:rev,history_saved:true}];
    }
    if(q.startsWith('WITH cur AS')){
      const c=db.current;
      return c&&c.shell_id===v[0]&&c.draft_id===v[1]&&c.draft_revision===v[2]&&c.published_by===v[3]?[{shell_id:c.shell_id}]:[];
    }
    if(q.startsWith('SELECT lesson,published_by,draft_id,draft_revision,published_at FROM studio_course_publications_v1'))return db.current?[db.current]:[];
    if(q.startsWith('SELECT draft_id,draft_revision,lesson,published_by FROM studio_course_publications_v1'))return db.current?[db.current]:[];
    if(q.startsWith('SELECT lesson,published_by FROM studio_course_publications_v1'))return db.current?[db.current]:[];
    if(q.startsWith('SELECT lesson,published_by,draft_id FROM studio_course_publications_v1'))return db.current?[db.current]:[];
    if(q.startsWith('SELECT lesson,draft_revision FROM studio_course_publications_v1'))return db.current?[db.current]:[];
    if(q.startsWith('SELECT lesson,published_by FROM studio_course_publication_versions_v1')){
      if(!db.historyTable)throw missing();
      return db.history.filter(h=>h.draft_id===v[1]&&h.draft_revision===v[2]).map(h=>({lesson:h.lesson,published_by:h.published_by}));
    }
    if(q.startsWith('SELECT m.blob_path,m.content_type FROM studio_media_v1 m')){const m=db.media.get(v[0]);return m&&v[1]===TEACHER.user_id?[m]:[];}
    throw Error('Unexpected SQL '+q);
  };
  return {db,sql};
}
const publish=(store,revision)=>recordCoursePublication(store.sql,{ownerId:TEACHER.user_id,draftId:DRAFT,revision,shellId:SHELL,slot:{}},{gate:()=>[]});

async function load(store,actor){
  const source=await readFile(new URL('../server/authoring/publish-course.js',import.meta.url),'utf8');
  const mocks={
    '../_auth.js':{requireSameOrigin:()=>true,requireAuth:async(req,res,roles)=>roles.includes(actor.role)?actor:(res.status(403).json({ok:false}),null)},
    '../_research-db.js':{getResearchDb:()=>store.sql,isBoundToExpectedPreviewDatabase:()=>true},
    './course-publication.js':{recordCoursePublication:(sql,args)=>recordCoursePublication(sql,args,{gate:()=>[]})},
    './studio-entitlement.js':{studioPermissions},
    './media-grants.js':mediaGrants,'./design-approvals.js':designApprovals,
    './course-slots.js':{resolveCourseSlot},
    './course-learner.js':{courseImage,projectCourseLesson,checkCourseActivity},
    '../content/catalog.js':{loadOverlay:async()=>({shells:[]})},
    '../research/lesson-version.js':{...lessonVersion},
    '../../assets/js/authoring/destination-catalog.js':{SLOT},
    '../../assets/js/authoring/course-profile-registry.js':{COURSE_PROFILES}
  };
  const context=vm.createContext({process:{env:{VERCEL_ENV:'preview'}},console,Buffer,URLSearchParams});
  const cache=new Map();
  const link=name=>{
    if(name==='@vercel/blob')return new SyntheticModule(['get'],function(){this.setExport('get',async path=>({stream:(async function*(){yield Buffer.from('IMG:'+path);})()}));},{context});
    const o=mocks[name];if(!o)throw Error('Unknown '+name);
    if(!cache.has(name))cache.set(name,new SyntheticModule(Object.keys(o),function(){for(const [k,x] of Object.entries(o))this.setExport(k,x)},{context}));return cache.get(name);
  };
  const mod=new SourceTextModule(source,{context,importModuleDynamically:async name=>{const m=link(name);if(m.status==='unlinked')await m.link(()=>{});if(m.status==='linked')await m.evaluate();return m;}});
  await mod.link(async name=>link(name));
  await mod.evaluate();
  return async(method,{query={},body}={})=>{const out={code:200,body:null,chunks:[],headers:{},status(n){this.code=n;return this},json(b){this.body=b;return this},setHeader(k,v){this.headers[k]=v;return this},write(c){this.chunks.push(c)},end(){return this}};
    await mod.namespace.default({method,query,body,headers:{}},out);return out;};
}
const correctOf=(lesson,id)=>{const a=lesson.screens.flatMap(s=>s.blocks).find(b=>b.id===id).activity;return String(a.options.findIndex(o=>a.answerKey.includes(o.id)));};
const imageSrc=lesson=>lesson.screens.flatMap(s=>s.blocks).find(b=>b.type==='image').src;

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

test('publish = publication + history together; a history failure publishes nothing',async()=>{
  const store=database();
  store.db.failHistoryOnce=true;
  await assert.rejects(publish(store,1),e=>e.code==='42P01');
  assert.equal(store.db.current,null,'nothing published');assert.equal(store.db.history.length,0);
  const out=await publish(store,1);
  assert.deepEqual([out.ok,out.revision,out.versionRecorded],[true,1,true]);
  assert.deepEqual(store.db.history.map(h=>[h.draft_revision,h.lesson.screens.length]),[[1,v1.screens.length]]);
  assert.deepEqual(store.db.history[0].lesson,store.db.current.lesson,'same content as published');
  // Through the API: a history failure is reported as a failure, never as success.
  const admin=await load(store,TEACHER);
  store.db.failHistoryOnce=true;
  let res=await admin('POST',{body:{draftId:DRAFT,revision:2,shellId:SHELL}});
  assert.deepEqual([res.code,res.body.code],[503,'HISTORY_UNAVAILABLE']);
  assert.equal(store.db.current.draft_revision,1,'R1 still published');
  res=await admin('POST',{body:{draftId:DRAFT,revision:2,shellId:SHELL}});
  assert.deepEqual([res.code,res.body.revision,res.body.versionRecorded],[200,2,true]);
});

test('two close publishes: newest wins, every published revision is in history, an older one cannot overwrite',async()=>{
  const store=database();await publish(store,1);
  const [a,b]=await Promise.all([publish(store,2),publish(store,3)]);
  assert.ok(a.ok&&b.ok);
  assert.equal(store.db.current.draft_revision,3);
  assert.deepEqual(store.db.history.map(h=>h.draft_revision),[1,2,3]);
  const late=await publish(store,2);
  assert.deepEqual([late.ok,late.code],[false,'VERSION_OR_SLOT_CONFLICT'],'R2 after R3 is refused');
  assert.equal(store.db.current.draft_revision,3);
  const again=await publish(store,3);
  assert.deepEqual([again.ok,again.idempotent],[true,true],'retry of the same revision is confirmed');
  assert.equal(store.db.history.length,3);
});

test('Student opens R1; Teacher publishes R2 (new picture, a question removed): R1 picture and Check still work',async()=>{
  const store=database();await publish(store,1);
  const admin=await load(store,TEACHER),student=await load(store,STUDENT);
  let out=await student('GET',{query:{shellId:SHELL}});
  assert.deepEqual([out.body.version.revision,out.body.version.draftId],[1,DRAFT]);
  const receipt=out.body.versionReceipt,r1Src=imageSrc(out.body.lesson);
  assert.match(r1Src,/draftId=draft-u51&revision=1$/,'picture URL names the version');
  assert.equal(JSON.stringify(out.body.lesson).includes('answerKey'),false,'answers never reach the Student');

  await publish(store,2);
  const query=Object.fromEntries(new URL(r1Src,'http://x').searchParams);
  out=await student('GET',{query});
  assert.equal(out.code,200);assert.equal(Buffer.concat(out.chunks).toString(),'IMG:b/r1.png','R1 picture, even though archived in the library');
  const r2=(await student('GET',{query:{shellId:SHELL}})).body;
  assert.equal(r2.version.revision,2);
  assert.equal(Buffer.concat((await student('GET',{query:Object.fromEntries(new URL(imageSrc(r2.lesson),'http://x').searchParams)})).chunks).toString(),'IMG:b/r2.png');
  out=await student('GET',{query:{shellId:SHELL,image:IMG1}});
  assert.equal(out.code,404,'R1 picture is not part of the current version without naming R1');

  const answer1=correctOf(v1,'q1');assert.notEqual(answer1,correctOf(v2,'q1'));
  out=await student('POST',{body:{action:'check',shellId:SHELL,blockId:'q1',values:{0:answer1},versionReceipt:receipt}});
  assert.deepEqual([out.code,out.body.score.correctCount,out.body.score.lessonRevision],[200,1,1],'graded against R1');
  out=await student('POST',{body:{action:'check',shellId:SHELL,blockId:'q3',values:{0:correctOf(v1,'q3')},versionReceipt:receipt}});
  assert.equal(out.code,200,'q3 removed in R2 still exists in R1');
  out=await student('POST',{body:{action:'check',shellId:SHELL,blockId:'q1',values:{0:answer1}}});
  assert.deepEqual([out.body.score.correctCount,out.body.score.lessonRevision],[0,2],'without a receipt: current version');

  out=await admin('GET',{query:{shellId:SHELL,draftId:DRAFT,revision:'1'}});
  assert.deepEqual([out.code,out.body.version.current,correctOf(out.body.lesson,'q1')],[200,false,answer1]);
  assert.equal((await student('GET',{query:{shellId:SHELL,draftId:DRAFT,revision:'1'}})).body.version.revision,2,'Students cannot pick old versions');
});

test('versionHasActivity: only visible, interactive blocks of that version count',()=>{
  assert.equal(lessonVersion.versionHasActivity(v1,'q3'),true);
  assert.equal(lessonVersion.versionHasActivity(v2,'q3'),false);
  assert.equal(lessonVersion.versionHasActivity(v1,'photo'),false);
  const hidden=structuredClone(v1);hidden.screens.flatMap(s=>s.blocks).find(b=>b.id==='q1').audience='teacher';
  assert.equal(lessonVersion.versionHasActivity(hidden,'q1'),false);
});
