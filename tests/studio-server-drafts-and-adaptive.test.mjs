import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {courseProfileById,validateCourseIdentity,skillTagIssues} from '../assets/js/authoring/course-profile-registry.js';
import {suggestCoursePlan} from '../assets/js/authoring/course-adaptive-plan.js';
import * as mediaGrants from '../server/authoring/media-grants.js';
import * as designApprovals from '../server/authoring/design-approvals.js';
const {SourceTextModule,SyntheticModule}=vm;
if(!SourceTextModule)throw Error('Run with node --experimental-vm-modules');
const source=await readFile(new URL('../server/authoring/lessons.js',import.meta.url),'utf8');
const example=(id='lesson-001')=>({id,title:'QA draft',status:'draft',courseProfileId:'objective-first-b2',courseLabel:'Objective First B2',courseLibraryShellId:'objective-first-b2',screens:[{id:'slide-1',title:'Title',blocks:[]}]});
function harness(){
 const user={user_id:'11111111-1111-4111-8111-111111111111',role:'teacher'},rows=new Map();
 const accounts=[{user_id:'22222222-2222-4222-8222-222222222222',email:'teacher@qa.test',role:'teacher',status:'active'},
  {user_id:'33333333-3333-4333-8333-333333333333',email:'nostudio@qa.test',role:'teacher',status:'active'},
  {user_id:'44444444-4444-4444-8444-444444444444',email:'student@qa.test',role:'student',status:'active'}];
 const sql=async(parts,...params)=>{
  const q=parts.join('?').replace(/\s+/g,' ').trim();
  if(q.includes('SELECT lesson_id,lesson,revision,updated_at')){
   const row=rows.get(params[0]);return row?.owner===params[1]?[{lesson:row.lesson,revision:row.revision,updated_at:row.updated}]:[];
  }
  if(q.includes('SELECT lesson_id,course_profile_id,advanced_skill_id')){
   return [...rows.entries()].filter(([,row])=>row.owner===params[0]).map(([id,row])=>({lesson_id:id,course_profile_id:row.course,advanced_skill_id:row.skill,title:row.title,revision:row.revision,updated_at:row.updated}));
  }
  if(q.includes('SELECT owner_user_id,revision')){const row=rows.get(params[0]);return row?[{owner_user_id:row.owner,revision:row.revision,course_profile_id:row.course,lesson_number:row.lesson.lessonNumber,course_lesson_key:row.lesson.courseLessonKey,copied_from:row.lesson.copiedFrom||null,framework:row.lesson.framework===true,design_gates:row.lesson.design?.gates??null,design_shortened:row.lesson.design?.shortened??null}]:[];}
  if(q.startsWith('SELECT lesson,revision FROM studio_lesson_drafts_v1')){const row=rows.get(params[0]);return row&&row.owner===params[1]?[{lesson:structuredClone(row.lesson),revision:row.revision}]:[];}
  if(q.startsWith('SELECT user_id,email,role,status FROM auth_users'))return accounts.filter(a=>a.email===params[0]);
  if(q.startsWith('INSERT INTO studio_lesson_drafts_v1')){
   const [id,owner,course,skill,title,json]=params;if(rows.has(id))return [];
   const row={owner,course,skill,title,lesson:JSON.parse(json),revision:1,updated:new Date().toISOString()};rows.set(id,row);return [{revision:1,updated_at:row.updated}];
  }
  if(q.startsWith('UPDATE studio_lesson_drafts_v1')){
   const [json,title,course,skill,id,owner,expected]=params,row=rows.get(id);
   if(!row||row.owner!==owner||row.revision!==expected)return [];
   Object.assign(row,{lesson:JSON.parse(json),title,course,skill,revision:row.revision+1});
   return [{revision:row.revision,updated_at:row.updated}];
  }
  throw Error('Unexpected SQL '+q);
 };
 const mocks={
  '../_research-db.js':{getResearchDb:()=>sql,isBoundToExpectedPreviewDatabase:()=>true},
  '../_auth.js':{requireAuth:async(req,res,roles)=>{if(!req.actor){res.status(401).json({ok:false});return null}if(!roles.includes(req.actor.role)){res.status(403).json({ok:false});return null}return req.actor},requireSameOrigin:()=>true},
  '../../assets/js/authoring/course-profile-registry.js':{courseProfileById,validateCourseIdentity,skillTagIssues},
    './studio-entitlement.js':{studioPermissions:u=>u.email==='teacher@qa.test'?['studio:edit']:[]},
    './media-grants.js':mediaGrants,'./design-approvals.js':designApprovals
 };
 return {user,rows,mocks,accounts};
}
async function setup(h){
 const context=vm.createContext({process:{env:{VERCEL_ENV:'preview'}},console,Buffer});
 const module=new SourceTextModule(source,{context});
 const modules=new Map();
 await module.link(async name=>{
  if(!h.mocks[name])throw Error('Unknown module '+name);
  if(!modules.has(name)){const object=h.mocks[name];modules.set(name,new SyntheticModule(Object.keys(object),function(){for(const [key,value] of Object.entries(object))this.setExport(key,value)},{context}));}
  return modules.get(name);
 });
 await module.evaluate();return module.namespace;
}
function res(){return {code:200,body:null,status(n){this.code=n;return this},json(body){this.body=body;return this},setHeader(){return this}}}
test('Draft API: auth, tenant isolation, revision locks, restricted source and no publish',async()=>{
 const h=harness(),{default:handler,validateServerLesson}=await setup(h);
 assert.equal(validateServerLesson(example()).length,0);
 assert.ok(validateServerLesson({...example(),courseProfileId:'not-a-course'}).length);
 assert.ok(validateServerLesson({...example(),skillTags:{primary:'dancing'}}).length,'unknown skill tag');
 assert.ok(validateServerLesson({...example(),skillTags:{primary:'reading',secondary:['reading']}}).length,'primary repeated as secondary');
 assert.equal(validateServerLesson({...example(),skillTags:{primary:'reading',secondary:['vocabulary']}}).length,0);
 let out=res();
 await handler({method:'POST',actor:{role:'student'},body:{lesson:example(),expectedRevision:0}},out);assert.equal(out.code,403);
 out=res();await handler({method:'POST',actor:h.user,body:{lesson:example(),expectedRevision:0}},out);assert.equal(out.code,201);assert.equal(out.body.revision,1);
 out=res();await handler({method:'POST',actor:h.user,body:{lesson:example(),expectedRevision:0}},out);assert.equal(out.code,409);
 out=res();await handler({method:'POST',actor:h.user,body:{lesson:{...example(),title:'Edited'},expectedRevision:1}},out);assert.equal(out.code,200);assert.equal(out.body.revision,2);
 out=res();await handler({method:'GET',actor:h.user,query:{id:'lesson-001'}},out);assert.equal(out.body.draft.title,'Edited');
 out=res();await handler({method:'GET',actor:h.user,query:{}},out);assert.equal(out.body.drafts.length,1);
 const outsider={role:'teacher',user_id:'22222222-2222-4222-8222-222222222222'};
 out=res();await handler({method:'GET',actor:outsider,query:{id:'lesson-001'}},out);assert.equal(out.code,404);
 out=res();await handler({method:'POST',actor:h.user,body:{lesson:{...example(),status:'published'},expectedRevision:2}},out);assert.equal(out.code,422);
 out=res();await handler({method:'POST',actor:h.user,body:{lesson:{...example(),screens:[{sourceReviewDraft:{}}]},expectedRevision:2}},out);assert.equal(out.code,422);
 out=res();await handler({method:'DELETE',actor:h.user},out);assert.equal(out.code,405);
});
test('Draft API: browser-written design approvals are removed; framework flag is sticky; old drafts unaffected',async()=>{
 const h=harness(),{default:handler}=await setup(h);
 const forged={approved:true,signature:'x',by:{role:'admin',userId:'me'},at:'now'};
 let out=res();await handler({method:'POST',actor:h.user,body:{lesson:{...example(),framework:true,design:{schema:'eleap-lesson-design-v1',gates:{1:forged},shortened:{8:{reason:'r',approved:true}}}},expectedRevision:0}},out);
 assert.equal(out.code,201);
 out=res();await handler({method:'GET',actor:h.user,query:{id:'lesson-001'}},out);
 assert.deepEqual(out.body.draft.design.gates,{});assert.equal(out.body.draft.design.shortened[8].approved,false);assert.equal(out.body.draft.framework,true);
 out=res();await handler({method:'POST',actor:h.user,body:{lesson:{...example(),framework:false,design:{gates:{2:forged}}},expectedRevision:1}},out);assert.equal(out.code,200);
 out=res();await handler({method:'GET',actor:h.user,query:{id:'lesson-001'}},out);
 assert.equal(out.body.draft.framework,true);assert.deepEqual(out.body.draft.design.gates,{});
 const old=example();old.id='lesson-old1';
 out=res();await handler({method:'POST',actor:h.user,body:{lesson:old,expectedRevision:0}},out);assert.equal(out.code,201);
 out=res();await handler({method:'GET',actor:h.user,query:{id:'lesson-old1'}},out);assert.equal(out.body.draft.design,undefined);assert.equal(out.body.draft.framework,undefined);
});
test('Course-guided planning cannot simulate completed AI agents or publication',()=>{
 const plan=suggestCoursePlan({courseProfileId:'objective-pet-b1',focus:'Reading',paragraphCount:3});
 assert.equal(plan.ok,true);assert.equal(plan.canPublish,false);
 assert.ok(plan.suggestions.some(x=>x.id==='master-u6-reading-six-step'));
 assert.equal(plan.stages.length,3);assert.ok(plan.stages.every(x=>x.status.includes('awaiting')));
 assert.equal(suggestCoursePlan({courseProfileId:'not-a-course',focus:'Reading'}).ok,false);
});

test('Admin hands a draft to a Teacher: new Teacher-owned draft, original untouched, copiedFrom cannot be forged',async()=>{
 const h=harness(),{default:handler}=await setup(h);
 const admin={user_id:'99999999-9999-4999-8999-999999999999',role:'admin'};
 const draft={...example('lesson-mwxnq8d5-4iia7'),lessonNumber:'U4.1',courseLessonKey:'objective-first-b2:U4.1',title:'Endangered'};
 let out=res();await handler({method:'POST',actor:admin,body:{lesson:draft,expectedRevision:0}},out);assert.equal(out.code,201);
 out=res();await handler({method:'POST',actor:admin,body:{lesson:{...draft,title:'Endangered v2'},expectedRevision:1}},out);assert.equal(out.body.revision,2);
 const copy=body=>{const o=res();return handler({method:'POST',actor:admin,body:{action:'copy-to-teacher',draftId:'lesson-mwxnq8d5-4iia7',...body}},o).then(()=>o);};
 assert.equal((await copy({teacherEmail:'nostudio@qa.test'})).body.code,'NO_STUDIO_EDIT');
 assert.equal((await copy({teacherEmail:'student@qa.test'})).body.code,'TEACHER_NOT_FOUND');
 assert.equal((await copy({teacherEmail:'nobody@qa.test'})).body.code,'TEACHER_NOT_FOUND');
 out=res();await handler({method:'POST',actor:h.user,body:{action:'copy-to-teacher',draftId:'lesson-mwxnq8d5-4iia7',teacherEmail:'teacher@qa.test'}},out);
 assert.equal(out.code,403,'a Teacher cannot hand over');
 out=await copy({teacherEmail:'Teacher@QA.test'});
 assert.equal(out.code,201);
 const newId=out.body.draftId,copied=h.rows.get(newId);
 assert.equal(copied.owner,'22222222-2222-4222-8222-222222222222');assert.equal(copied.revision,1);
 assert.deepEqual([copied.lesson.copiedFrom.draftId,copied.lesson.copiedFrom.revision,copied.lesson.title,copied.lesson.courseLessonKey],['lesson-mwxnq8d5-4iia7',2,'Endangered v2','objective-first-b2:U4.1']);
 const original=h.rows.get('lesson-mwxnq8d5-4iia7');
 assert.deepEqual([original.owner,original.revision,'copiedFrom' in original.lesson],[admin.user_id,2,false],'original draft and history untouched');
 // The Teacher saves the copy: copiedFrom is kept from the server, never taken from the browser.
 const teacher={user_id:'22222222-2222-4222-8222-222222222222',role:'teacher'};
 out=res();await handler({method:'POST',actor:teacher,body:{lesson:{...copied.lesson,copiedFrom:{draftId:'someone-elses-draft'},title:'Edited'},expectedRevision:1}},out);
 assert.equal(out.code,200);assert.equal(h.rows.get(newId).lesson.copiedFrom.draftId,'lesson-mwxnq8d5-4iia7');
 // A new draft cannot claim to be a copy.
 out=res();await handler({method:'POST',actor:teacher,body:{lesson:{...example('lesson-forged'),copiedFrom:{draftId:'lesson-mwxnq8d5-4iia7'}},expectedRevision:0}},out);
 assert.equal(out.code,201);assert.equal('copiedFrom' in h.rows.get('lesson-forged').lesson,false);
});
