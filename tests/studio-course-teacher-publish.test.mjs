import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {publicationBlockers} from '../server/authoring/course-publication.js';
import {resolveCourseSlot} from '../server/authoring/course-slots.js';
import {SLOT} from '../assets/js/authoring/destination-catalog.js';
import {COURSE_PROFILES} from '../assets/js/authoring/course-profile-registry.js';
import {studioPermissions} from '../server/authoring/studio-entitlement.js';
process.env.STUDIO_EDITOR_EMAILS='teacher@qa.test, Other@QA.test, editor@qa.test';
process.env.STUDIO_B2_PUBLISHER_EMAILS='teacher@qa.test, Other@QA.test';
import * as mediaGrants from '../server/authoring/media-grants.js';
import * as designApprovals from '../server/authoring/design-approvals.js';
const {SourceTextModule,SyntheticModule}=vm;
if(!SourceTextModule)throw Error('Run with node --experimental-vm-modules');

const REVIEW='Original source, answers and media require teacher review.';
const lesson=(extra={})=>({id:'qa-b2-u41',title:'Going places',status:'draft',
  courseProfileId:'objective-first-b2',courseLabel:'Objective First B2',
  courseLibraryShellId:'objective-first-b2',lessonNumber:'U4.1',
  screens:[{id:'s1',title:'Cover',blocks:[]}],...extra});

test('Review gate applies to AI-assisted drafts only, as in the Studio Quality Gate',()=>{
  assert.ok(!publicationBlockers('objective-first-b2-u04-l01',lesson()).includes(REVIEW));
  assert.ok(publicationBlockers('objective-first-b2-u04-l01',
    lesson({assistedAuthoring:{reviews:{},teacherApproved:false,sourceVerified:false}})).includes(REVIEW));
  assert.ok(!publicationBlockers('objective-first-b2-u04-l01',
    lesson({assistedAuthoring:{reviews:{},teacherApproved:true,sourceVerified:true}})).includes(REVIEW));
  assert.deepEqual(publicationBlockers('objective-first-b2-u04-l02',lesson()),
    ['The draft does not match the selected Course B2 lesson.']);
});

const TEACHER={user_id:'11111111-1111-4111-8111-111111111111',role:'teacher',email:'Teacher@qa.test'};
const OTHER={user_id:'22222222-2222-4222-8222-222222222222',role:'teacher',email:'other@qa.test'};
const UNLISTED={user_id:'44444444-4444-4444-8444-444444444444',role:'teacher',email:'new@qa.test'};
const ADMIN={user_id:'33333333-3333-4333-8333-333333333333',role:'admin'};

async function load(){
  const source=await readFile(new URL('../server/authoring/publish-course.js',import.meta.url),'utf8');
  const state={linkedTeachers:new Map(),classes:new Set([TEACHER.user_id]),drafts:new Map([['qa-b2-u41',{owner:TEACHER.user_id,revision:2}]]),published:new Map()};
  const sql=async(parts,...params)=>{
    const q=parts.join('?').replace(/\s+/g,' ').trim();
    if(q.startsWith('SELECT 1 FROM classes')){
      assert.ok(q.includes("SELECT user_id FROM users WHERE external_auth_id=?"));
      return state.classes.has(params[0]) || state.classes.has(state.linkedTeachers.get(params[1])) ? [{}] : [];
    }
    throw Error('Unexpected SQL '+q);
  };
  const mocks={
    '../_auth.js':{requireSameOrigin:()=>true,requireAuth:async(req,res,roles)=>{
      if(!roles.includes(req.actor?.role)){res.status(403).json({ok:false});return null}return req.actor}},
    '../_research-db.js':{getResearchDb:()=>sql,isBoundToExpectedPreviewDatabase:()=>true},
    './course-publication.js':{recordCoursePublication:async(_sql,{ownerId,draftId,revision,shellId})=>{
      const d=state.drafts.get(draftId);
      if(!d||d.owner!==ownerId||d.revision!==revision)return {ok:false,code:'VERSION_CONFLICT'};
      if(state.published.has(shellId))return {ok:false,code:'VERSION_OR_SLOT_CONFLICT'};
      state.published.set(shellId,{draftId,ownerId});return {ok:true,shellId};
    }},
    './studio-entitlement.js':{studioPermissions},
    './media-grants.js':mediaGrants,'./design-approvals.js':designApprovals,
    './course-slots.js':{resolveCourseSlot},
    '../content/catalog.js':{loadOverlay:async()=>({shells:[]})},
    '../research/lesson-version.js':{issueVersionReceipt:()=>'receipt',readVersionReceipt:()=>({ok:false,code:'LESSON_VERSION_INVALID'}),recordPublicationVersion:async()=>true,lessonForVersion:async()=>null},
    '../../assets/js/authoring/destination-catalog.js':{SLOT},
    '../../assets/js/authoring/course-profile-registry.js':{COURSE_PROFILES},
    './course-learner.js':{courseImage:()=>false,projectCourseLesson:x=>x,checkCourseActivity:()=>null}
  };
  const context=vm.createContext({process:{env:{VERCEL_ENV:'preview'}},console,Buffer,URLSearchParams});
  const module=new SourceTextModule(source,{context});
  const cache=new Map();
  await module.link(async name=>{
    if(name==='@vercel/blob'||!mocks[name])throw Error('Unknown module '+name);
    if(!cache.has(name)){const o=mocks[name];cache.set(name,new SyntheticModule(Object.keys(o),function(){for(const [k,v] of Object.entries(o))this.setExport(k,v)},{context}));}
    return cache.get(name);
  });
  await module.evaluate();
  return {handler:module.namespace.default,state};
}
const res=()=>({code:200,body:null,status(n){this.code=n;return this},json(b){this.body=b;return this},setHeader(){return this}});
const post=(actor,body)=>({method:'POST',actor,body:{draftId:'qa-b2-u41',revision:2,shellId:'objective-first-b2-u04-l01',...body}});

test('Teacher publishes own saved revision into Unit 4 only when teaching an active B2 class',async()=>{
  const {handler,state}=await load();
  let out=res();await handler(post({role:'student',user_id:'x'}),out);assert.equal(out.code,403);
  const editorOnly={...UNLISTED,email:'editor@qa.test'};
  state.classes.add(UNLISTED.user_id);
  out=res();await handler(post(editorOnly),out);assert.equal(out.code,403,'Studio editor without B2 publication permission');
  out=res();await handler(post(UNLISTED),out);assert.equal(out.code,403,'teacher without Studio entitlement');
  out=res();await handler(post(OTHER),out);assert.equal(out.code,403,'no active B2 class');
  state.classes.add(OTHER.user_id);
  out=res();await handler(post(OTHER),out);assert.equal(out.code,409,'cannot publish another teacher\'s draft');
  out=res();await handler(post(TEACHER,{revision:1}),out);assert.equal(out.code,409,'stale revision');
  state.classes.delete(TEACHER.user_id);
  state.linkedTeachers.set(TEACHER.user_id,'55555555-5555-4555-8555-555555555555');
  state.classes.add(state.linkedTeachers.get(TEACHER.user_id));
  out=res();await handler(post(TEACHER),out);assert.equal(out.code,200,'class uses linked research identity');
  assert.deepEqual(state.published.get('objective-first-b2-u04-l01'),{draftId:'qa-b2-u41',ownerId:TEACHER.user_id});
  out=res();await handler(post(TEACHER),out);assert.equal(out.code,409,'published slot is not overwritten');
  // Slots are resolved from the registry/progression, not a fixed Unit 4 list.
  out=res();await handler(post(TEACHER,{shellId:'objective-first-b2-u99-l01'}),out);assert.equal(out.code,400,'lesson outside the official progression');
  out=res();await handler(post(TEACHER,{shellId:'objective-pet-b1-u20-l01'}),out);assert.equal(out.code,400,'lesson without a Courses shell');
  out=res();await handler(post(TEACHER,{shellId:'objective-pet-b1-u04-l01'}),out);assert.equal(out.code,403,'PET slot needs the generic publisher grant and a PET class');
  out=res();await handler(post(TEACHER,{shellId:'objective-first-b2-u05-l01'}),out);assert.equal(out.code,200,'valid B2 slot outside Unit 4');
});

test('Admin keeps publication rights without a class',async()=>{
  const {handler,state}=await load();
  state.drafts.set('qa-admin',{owner:ADMIN.user_id,revision:1});
  const out=res();await handler(post(ADMIN,{draftId:'qa-admin',revision:1,shellId:'objective-first-b2-u04-l02'}),out);
  assert.equal(out.code,200);
});

test('Studio entitlement: admins always, teachers only when listed by email',()=>{
  const env={STUDIO_EDITOR_EMAILS:' a@x.vn ,B@x.vn'};
  assert.deepEqual(studioPermissions({role:'admin'},env),['studio:edit','content:publish']);
  assert.deepEqual(studioPermissions({role:'teacher',email:'b@X.vn'},env),['studio:edit']);
  assert.deepEqual(studioPermissions({role:'teacher',email:'b@X.vn'},
    {...env,STUDIO_B2_PUBLISHER_EMAILS:' B@x.vn '}),['studio:edit','studio:publish:b2']);
  assert.deepEqual(studioPermissions({role:'teacher',email:'b@X.vn'},
    {STUDIO_B2_PUBLISHER_EMAILS:'b@x.vn'}),[]);
  assert.deepEqual(studioPermissions({role:'teacher',email:'c@x.vn'},env),[]);
  assert.deepEqual(studioPermissions({role:'teacher',email:'a@x.vn'},{}),[]);
  assert.deepEqual(studioPermissions({role:'student',email:'a@x.vn'},env),[]);
});
