import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createWorkspaceIndex} from '../assets/js/authoring/course-workspaces.mjs';
import {destinationFromLessonShell,sameDestination} from '../assets/js/authoring/course-destination.js';
import {validateNativePackage} from '../assets/js/authoring/native-blueprint.js';
import {courseProfileById,validateCourseIdentity,skillTagIssues} from '../assets/js/authoring/course-profile-registry.js';
import * as mediaGrants from '../server/authoring/media-grants.js';
import * as designApprovals from '../server/authoring/design-approvals.js';
const {SourceTextModule,SyntheticModule}=vm;
if(!SourceTextModule)throw Error('Run with node --experimental-vm-modules');

const config=JSON.parse(await readFile(new URL('../data/course-intelligence-v2.json',import.meta.url),'utf8'));
const shells=JSON.parse(await readFile(new URL('../data/course-shells.json',import.meta.url),'utf8')).shells;
const index=createWorkspaceIndex(config);

test('Courses lesson shells map to (course, lesson key), never to a lesson number alone',()=>{
  for(const id of ['objective-first-b2-u04-l01','life-intermediate-u04-l01','objective-pet-b1-u04-l01'])
    assert.ok(shells.some(s=>s.id===id&&s.type==='lesson'),id+' is a Courses lesson');
  const b2=destinationFromLessonShell('objective-first-b2-u04-l01',index);
  assert.deepEqual([b2.courseProfileId,b2.lessonKey,b2.lessonNumber,b2.unitTitle],['objective-first-b2','objective-first-b2:U4.1','U4.1','Endangered']);
  const life=destinationFromLessonShell('life-intermediate-u04-l01',index);
  assert.deepEqual([life.courseProfileId,life.lessonKey,life.unitTitle],['life','life:U4.1','Challenges']);
  assert.equal(life.lesson.sections,'ab','LIFE keeps its own section progression');
  assert.equal(destinationFromLessonShell('objective-pet-b1-u04-l01',index).lessonKey,'objective-pet-b1:U4.1');
  assert.throws(()=>destinationFromLessonShell('medical-english-u01-l01',index),/not published/,'ESP needs the Courses tree');
  assert.throws(()=>destinationFromLessonShell('objective-first-b2-u99-l01',index),/Unknown lesson/);
  assert.throws(()=>destinationFromLessonShell('objective-first-b2',index),/Not a Courses lesson/);

  const lifeDraft={courseProfileId:'life',lessonNumber:'U4.1',courseLessonKey:'life:U4.1'};
  assert.equal(sameDestination(lifeDraft,b2),false,'LIFE U4.1 is not B2 U4.1');
  assert.equal(sameDestination({courseProfileId:'life',lessonNumber:'U4.1'},b2),false,'legacy LIFE draft without key');
  assert.equal(sameDestination(lifeDraft,life),true);
  assert.equal(sameDestination({courseProfileId:'objective-first-b2',lessonNumber:'u4.1'},b2),true);
});

const pkg=(extra={})=>({schema:'eleap-native-lesson-package-v1',lessonNumber:'U4.1',title:'Adventurers',
  screens:[{stage:'Reading',blocks:[{id:'t1',type:'text',content:{text:'Read the story.'}}]}],assets:[],...extra});
const b2Target={courseProfileId:'objective-first-b2',lessonNumber:'U4.1',courseLessonKey:'objective-first-b2:U4.1'};

test('Importing a LIFE U4.1 package into a B2 U4.1 draft is rejected as a wrong destination',()=>{
  assert.throws(()=>validateNativePackage(pkg({courseProfileId:'life',courseLessonKey:'life:U4.1'}),b2Target),/Course identity mismatch: package is for life/);
  assert.throws(()=>validateNativePackage(pkg({courseProfileId:'objective-first-b2',courseLessonKey:'objective-first-b2:U4.2'}),b2Target),/Course lesson mismatch/);
  assert.throws(()=>validateNativePackage(pkg({courseProfileId:'objective-first-b2',lessonNumber:'U4.2'}),b2Target),/Lesson identity mismatch/);
  assert.equal(validateNativePackage(pkg({courseProfileId:'objective-first-b2',courseLessonKey:'objective-first-b2:U4.1'}),b2Target),'Adventurers');
});

async function draftHandler(){
  const source=await readFile(new URL('../server/authoring/lessons.js',import.meta.url),'utf8');
  const rows=new Map();
  const sql=async(parts,...params)=>{
    const q=parts.join('?').replace(/\s+/g,' ').trim();
    if(q.includes('SELECT owner_user_id,revision')){const r=rows.get(params[0]);return r?[{owner_user_id:r.owner,revision:r.revision,course_profile_id:r.lesson.courseProfileId,lesson_number:r.lesson.lessonNumber,course_lesson_key:r.lesson.courseLessonKey}]:[];}
    if(q.startsWith('INSERT INTO studio_lesson_drafts_v1')){const [id,owner,, ,,json]=params;rows.set(id,{owner,lesson:JSON.parse(json),revision:1});return [{revision:1,updated_at:'t'}];}
    if(q.startsWith('UPDATE studio_lesson_drafts_v1')){const [json,,,,id,owner,expected]=params,r=rows.get(id);if(!r||r.owner!==owner||r.revision!==expected)return [];r.lesson=JSON.parse(json);r.revision++;return [{revision:r.revision,updated_at:'t'}];}
    if(q.includes('SELECT lesson_id,course_profile_id,advanced_skill_id')){return [...rows.entries()].filter(([,r])=>r.owner===params[0]).map(([id,r])=>({lesson_id:id,course_profile_id:r.lesson.courseProfileId,title:r.lesson.title,revision:r.revision,lesson_number:r.lesson.lessonNumber,course_lesson_key:r.lesson.courseLessonKey}));}
    if(q.includes('SELECT lesson_id,lesson,revision,updated_at')){const r=rows.get(params[0]);return r?.owner===params[1]?[{lesson:r.lesson,revision:r.revision,updated_at:'t'}]:[];}
    throw Error('Unexpected SQL '+q);
  };
  const mocks={
    '../_research-db.js':{getResearchDb:()=>sql,isBoundToExpectedPreviewDatabase:()=>true},
    '../_auth.js':{requireSameOrigin:()=>true,requireAuth:async(req,res)=>req.actor},
    '../../assets/js/authoring/course-profile-registry.js':{courseProfileById,validateCourseIdentity,skillTagIssues},
    './studio-entitlement.js':{studioPermissions:()=>['studio:edit']},
    './media-grants.js':mediaGrants,'./design-approvals.js':designApprovals
  };
  const context=vm.createContext({process:{env:{VERCEL_ENV:'preview'}},console,Buffer});
  const module=new SourceTextModule(source,{context});const cache=new Map();
  await module.link(async name=>{const o=mocks[name];if(!o)throw Error('Unknown module '+name);
    if(!cache.has(name))cache.set(name,new SyntheticModule(Object.keys(o),function(){for(const [k,v] of Object.entries(o))this.setExport(k,v)},{context}));return cache.get(name);});
  await module.evaluate();return module.namespace.default;
}
const res=()=>({code:200,body:null,status(n){this.code=n;return this},json(b){this.body=b;return this},setHeader(){return this}});
const teacher={user_id:'11111111-1111-4111-8111-111111111111',role:'teacher'};
const draft=(course,label,no,extra={})=>({id:`${course}-${no.replace('.','-')}`,title:'Unit 4',status:'draft',courseProfileId:course,courseLabel:label,
  courseLibraryShellId:course==='life'?'life-intermediate':course,lessonNumber:no,courseLessonKey:`${course}:${no}`,screens:[{id:'s1',title:'Cover',blocks:[]}],...extra});

test('LIFE and B2 drafts stay independent and a saved draft cannot be moved to another destination',async()=>{
  const handler=await draftHandler();
  const b2=draft('objective-first-b2','Objective First B2','U4.1'),life=draft('life','LIFE','U4.1');
  for(const d of [b2,life]){const out=res();await handler({method:'POST',actor:teacher,body:{lesson:d,expectedRevision:0}},out);assert.equal(out.code,201,d.id);}
  let out=res();await handler({method:'GET',actor:teacher,query:{}},out);
  assert.deepEqual(out.body.drafts.map(d=>[d.id,d.courseProfileId,d.lessonNumber,d.courseLessonKey]).sort(),
    [['life-U4-1','life','U4.1','life:U4.1'],['objective-first-b2-U4-1','objective-first-b2','U4.1','objective-first-b2:U4.1']]);
  out=res();await handler({method:'POST',actor:teacher,body:{lesson:{...b2,title:'Endangered species'},expectedRevision:1}},out);
  assert.equal(out.code,200,'same destination saves');
  out=res();await handler({method:'GET',actor:teacher,query:{id:b2.id}},out);
  assert.deepEqual([out.body.draft.title,out.body.draft.courseLessonKey,out.body.revision],['Endangered species','objective-first-b2:U4.1',2],'reopened with content and destination');
  out=res();await handler({method:'POST',actor:teacher,body:{lesson:{...b2,courseProfileId:'life',courseLabel:'LIFE',courseLibraryShellId:'life-intermediate',courseLessonKey:'life:U4.1'},expectedRevision:2}},out);
  assert.equal(out.code,409);assert.equal(out.body.code,'DESTINATION_CHANGED');
  out=res();await handler({method:'POST',actor:teacher,body:{lesson:{...b2,lessonNumber:'U4.2',courseLessonKey:'objective-first-b2:U4.2'},expectedRevision:2}},out);
  assert.equal(out.body.code,'DESTINATION_CHANGED','lesson change also needs a new draft');
  out=res();await handler({method:'POST',actor:teacher,body:{lesson:{...b2,courseLessonKey:'life:U4.1'},expectedRevision:2}},out);
  assert.equal(out.code,422,'key must agree with course and lesson');
  out=res();await handler({method:'GET',actor:teacher,query:{id:life.id}},out);
  assert.equal(out.body.draft.courseProfileId,'life','LIFE draft untouched');
});
