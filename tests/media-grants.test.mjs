/* Read grants for Admin images handed over with Copy to Teacher. Runs on a REAL PostgreSQL
 * (set ELEAP_TEST_PG or use the default local socket); skipped when none is reachable.
 * node --experimental-vm-modules --test tests/media-grants.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import vm from 'node:vm';
import {courseProfileById,validateCourseIdentity,skillTagIssues} from '../assets/js/authoring/course-profile-registry.js';
import * as grants from '../server/authoring/media-grants.js';
import * as designApprovals from '../server/authoring/design-approvals.js';
import {makeSql,pgAvailable} from './helpers/psql-sql.mjs';
const {SourceTextModule,SyntheticModule}=vm;
const skip=!pgAvailable()?'no PostgreSQL reachable (set ELEAP_TEST_PG)':false;
const ADMIN='99999999-9999-4999-8999-999999999999',TEACHER='22222222-2222-4222-8222-222222222222',OTHER='55555555-5555-4555-8555-555555555555';
const DRAFT='lesson-mwxnq8d5-4iia7';

async function lessons(sql){
  const source=await readFile(new URL('../server/authoring/lessons.js',import.meta.url),'utf8');
  const mocks={
    '../_research-db.js':{getResearchDb:()=>sql,isBoundToExpectedPreviewDatabase:()=>true},
    '../_auth.js':{requireAuth:async(req)=>req.actor,requireSameOrigin:()=>true},
    '../../assets/js/authoring/course-profile-registry.js':{courseProfileById,validateCourseIdentity,skillTagIssues},
    './studio-entitlement.js':{studioPermissions:()=>['studio:edit']},
    './media-grants.js':grants,'./design-approvals.js':designApprovals};
  const context=vm.createContext({process:{env:{VERCEL_ENV:'preview'}},console,Buffer});
  const module=new SourceTextModule(source,{context}),cache=new Map();
  await module.link(async name=>{if(!mocks[name])throw Error('Unknown module '+name);
    if(!cache.has(name))cache.set(name,new SyntheticModule(Object.keys(mocks[name]),function(){for(const [k,v] of Object.entries(mocks[name]))this.setExport(k,v)},{context}));return cache.get(name)});
  await module.evaluate();return module.namespace;
}
async function world(){
  const schema='t'+randomUUID().replace(/-/g,'').slice(0,12),sql=makeSql(schema);
  sql.exec(`CREATE SCHEMA ${schema};SET search_path=${schema};
   CREATE TABLE studio_media_v1(asset_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id text NOT NULL,blob_path text NOT NULL UNIQUE,content_type text,original_name text,status text NOT NULL DEFAULT 'active');
   CREATE TABLE studio_lesson_drafts_v1(lesson_id text PRIMARY KEY,owner_user_id uuid NOT NULL,course_profile_id text,advanced_skill_id text,title text,lesson jsonb NOT NULL,revision int NOT NULL DEFAULT 1,updated_at timestamptz DEFAULT now());
   CREATE TABLE auth_users(user_id uuid PRIMARY KEY,email text,role text,status text);
   INSERT INTO auth_users VALUES('${TEACHER}','teacher@qa.test','teacher','active'),('${ADMIN}','admin@qa.test','admin','active');`);
  sql.exec(await readFile(new URL('../docs/migrations/20261209_studio_media_grants.sql',import.meta.url),'utf8'));
  const asset=async(owner,n,status='active')=>(await sql`INSERT INTO studio_media_v1(owner_id,blob_path,content_type,original_name,status)
    VALUES(${owner},${'studio/'+owner+'/'+randomUUID()+'-'+n+'.png'},'image/png',${'img'+n+'.png'},${status}) RETURNING asset_id`)[0].asset_id;
  const lessonWith=ids=>({id:DRAFT,title:'Endangered',status:'draft',courseProfileId:'objective-first-b2',courseLabel:'Objective First B2',courseLibraryShellId:'objective-first-b2',lessonNumber:'U4.1',courseLessonKey:'objective-first-b2:U4.1',
    screens:[{id:'slide-1',title:'Title',blocks:ids.map(assetId=>({type:'image',assetId,alt:'x'}))}]});
  const mine=[];for(let i=1;i<=8;i++)mine.push(await asset(ADMIN,i));
  const saveAdmin=lesson=>sql`INSERT INTO studio_lesson_drafts_v1(lesson_id,owner_user_id,course_profile_id,title,lesson,revision) VALUES(${DRAFT},${ADMIN},'objective-first-b2','Endangered',${JSON.stringify(lesson)}::jsonb,2)
    ON CONFLICT(lesson_id) DO UPDATE SET lesson=EXCLUDED.lesson`;
  await saveAdmin(lessonWith(mine));
  const {default:handler}=await lessons(sql);
  const res=()=>({code:200,body:null,status(n){this.code=n;return this},json(b){this.body=b;return this},setHeader(){return this}});
  const copy=async(email='teacher@qa.test')=>{const o=res();await handler({method:'POST',actor:{user_id:ADMIN,role:'admin'},body:{action:'copy-to-teacher',draftId:DRAFT,teacherEmail:email}},o);return o};
  const count=async t=>(await sql`SELECT count(*)::int AS n FROM ${{raw:t}}`)[0]?.n;
  return {sql,schema,asset,mine,lessonWith,saveAdmin,copy,lessons:()=>sql`SELECT lesson_id FROM studio_lesson_drafts_v1 ORDER BY lesson_id`};
}
const drop=w=>w.sql.exec(`DROP SCHEMA ${w.schema} CASCADE`);

test('1. Student side: all 8 handed-over images load after copy + publish; Teacher sees them in Studio',{skip},async()=>{
  const w=await world();try{
    const out=await w.copy();assert.equal(out.code,201,JSON.stringify(out.body));assert.equal(out.body.sharedImages,8);
    const teacherDraft=out.body.draftId;
    assert.equal((await w.sql`SELECT count(*)::int AS n FROM studio_media_v1`)[0].n,8,'still one media row (one blob) per image');
    for(const id of w.mine){
      // Studio (Teacher opens in the editor)
      assert.ok(await grants.readGrantedAsset(w.sql,{assetId:id,granteeId:TEACHER}),'Teacher sees '+id);
      // Courses (publisher = Teacher, version of the Teacher draft)
      const a=await grants.readPublishedAsset(w.sql,{assetId:id,publishedBy:TEACHER,draftId:teacherDraft});
      assert.ok(a&&a.blob_path.startsWith('studio/'+ADMIN+'/'),'Student loads '+id);
    }
    assert.equal((await w.sql`SELECT count(*)::int AS n FROM studio_media_grants_v1 WHERE draft_id=${teacherDraft}`)[0].n,8);
    assert.equal((await w.sql`SELECT owner_user_id FROM studio_lesson_drafts_v1 WHERE lesson_id=${teacherDraft}`)[0].owner_user_id,TEACHER);
  }finally{drop(w)}
});

test('2. R1 keeps loading its own images while R2 replaces or removes images',{skip},async()=>{
  const w=await world();try{
    const teacherDraft=(await w.copy()).body.draftId;
    // R1 = the handed-over 8 images. R2 (Teacher edit): image 1 replaced by the Teacher's own upload, image 2 removed.
    const own=await w.asset(TEACHER,'r2');
    const r1=w.lessonWith(w.mine),r2=w.lessonWith([own,...w.mine.slice(2)]);
    assert.deepEqual(grants.lessonAssetIds(r1).sort(),[...w.mine].sort());
    assert.ok(!grants.lessonAssetIds(r2).includes(w.mine[0])&&!grants.lessonAssetIds(r2).includes(w.mine[1]));
    for(const id of grants.lessonAssetIds(r1)){ // Student still on R1
      assert.ok(await grants.readPublishedAsset(w.sql,{assetId:id,publishedBy:TEACHER,draftId:teacherDraft}),'R1 image '+id);
    }
    for(const id of grants.lessonAssetIds(r2)){ // Student on R2
      assert.ok(await grants.readPublishedAsset(w.sql,{assetId:id,publishedBy:TEACHER,draftId:teacherDraft}),'R2 image '+id);
    }
    assert.equal((await w.sql`SELECT count(*)::int AS n FROM studio_media_grants_v1`)[0].n,8,'grants do not depend on the revision, so an edit cannot break R1');
  }finally{drop(w)}
});

test('3. Images outside the handed-over scope are still refused',{skip},async()=>{
  const w=await world();try{
    const outside=await w.asset(ADMIN,'not-in-lesson'),theirs=await w.asset(OTHER,'someone-else');
    const out=await w.copy(),teacherDraft=out.body.draftId;
    for(const id of [outside,theirs]){
      assert.equal(await grants.readGrantedAsset(w.sql,{assetId:id,granteeId:TEACHER}),null);
      assert.equal(await grants.readPublishedAsset(w.sql,{assetId:id,publishedBy:TEACHER,draftId:teacherDraft}),null);
    }
    // a grant belongs to one copied draft: another draft of the same Teacher, or another publisher, gets nothing
    assert.equal(await grants.readPublishedAsset(w.sql,{assetId:w.mine[0],publishedBy:TEACHER,draftId:'some-other-draft'}),null);
    assert.equal(await grants.readPublishedAsset(w.sql,{assetId:w.mine[0],publishedBy:OTHER,draftId:teacherDraft}),null);
    assert.equal(await grants.readGrantedAsset(w.sql,{assetId:w.mine[0],granteeId:OTHER}),null);
    // the Admin cannot hand over a file the Admin does not own: nothing is written at all
    await w.saveAdmin(w.lessonWith([...w.mine,theirs]));
    const before=(await w.lessons()).length,bad=await w.copy();
    assert.equal(bad.code,422);assert.equal(bad.body.code,'ASSET_NOT_OWNED');
    assert.equal((await w.lessons()).length,before,'no draft created');
    assert.equal((await w.sql`SELECT count(*)::int AS n FROM studio_media_grants_v1`)[0].n,8,'no grant created');
    await w.saveAdmin(w.lessonWith([...w.mine,randomUUID()]));
    assert.equal((await w.copy()).body.code,'ASSET_NOT_OWNED','unknown asset id');
  }finally{drop(w)}
});

test('4. Archived images still load in the version that references them',{skip},async()=>{
  const w=await world();try{
    const teacherDraft=(await w.copy()).body.draftId;
    await w.sql`UPDATE studio_media_v1 SET status='archived' WHERE asset_id=${w.mine[0]}`;
    assert.ok(await grants.readPublishedAsset(w.sql,{assetId:w.mine[0],publishedBy:TEACHER,draftId:teacherDraft}),'Student on the published version');
    assert.ok(await grants.readGrantedAsset(w.sql,{assetId:w.mine[0],granteeId:TEACHER}),'Teacher in Studio');
    // an already archived image can still be handed over (the draft references it)
    const old=await w.asset(ADMIN,'old','archived');
    await w.saveAdmin(w.lessonWith([...w.mine,old]));
    const second=await w.copy();assert.equal(second.code,201);assert.equal(second.body.sharedImages,9);
    // the grant dies with the Teacher's draft: deleting the copy ends the read right in Studio
    await w.sql`DELETE FROM studio_lesson_drafts_v1 WHERE lesson_id=${second.body.draftId}`;
    assert.equal(await grants.readGrantedAsset(w.sql,{assetId:old,granteeId:TEACHER}),null);
  }finally{drop(w)}
});

test('5. Copy and grants are one transaction',{skip},async()=>{
  const w=await world();try{
    // CHECK(grantee<>granted_by) fails inside the same statement: the draft must not survive.
    const lesson=w.lessonWith(w.mine);
    await assert.rejects(grants.copyDraftWithGrants(w.sql,{adminId:ADMIN,teacherId:ADMIN,sourceDraftId:DRAFT,sourceRevision:2,newId:DRAFT+'-tx',lesson,assetIds:w.mine}));
    assert.deepEqual((await w.lessons()).map(r=>r.lesson_id),[DRAFT],'no half-copied draft');
    assert.equal((await w.sql`SELECT count(*)::int AS n FROM studio_media_grants_v1`)[0].n,0);
    // id collision: nothing granted
    const first=await grants.copyDraftWithGrants(w.sql,{adminId:ADMIN,teacherId:TEACHER,sourceDraftId:DRAFT,sourceRevision:2,newId:DRAFT+'-tx',lesson,assetIds:w.mine});
    assert.deepEqual([first.drafts,first.grants],[1,8]);
    const again=await grants.copyDraftWithGrants(w.sql,{adminId:ADMIN,teacherId:TEACHER,sourceDraftId:DRAFT,sourceRevision:2,newId:DRAFT+'-tx',lesson,assetIds:w.mine});
    assert.deepEqual([again.drafts,again.grants],[0,0]);
  }finally{drop(w)}
});

test('6. Before the migration: code keeps working, never leaks, and refuses to hand over images',{skip},async()=>{
  const w=await world();try{
    const own=await w.asset(TEACHER,'own');
    w.sql.exec('DROP TABLE studio_media_grants_v1');
    assert.ok(await grants.readPublishedAsset(w.sql,{assetId:own,publishedBy:TEACHER,draftId:'x-draft'}),'owner reads unchanged');
    assert.equal(await grants.readPublishedAsset(w.sql,{assetId:w.mine[0],publishedBy:TEACHER,draftId:'x-draft'}),null);
    assert.equal(await grants.readGrantedAsset(w.sql,{assetId:w.mine[0],granteeId:TEACHER}),null);
    const out=await w.copy();assert.equal(out.code,503);assert.equal(out.body.code,'MIGRATION_PENDING');
    assert.equal((await w.lessons()).length,1,'nothing copied');
    await w.saveAdmin(w.lessonWith([]));
    assert.equal((await w.copy()).code,201,'drafts without images still copy');
  }finally{drop(w)}
});

test('7. Wiring: Courses image route and Studio open use the grant-aware readers',async()=>{
  const pc=await readFile(new URL('../server/authoring/publish-course.js',import.meta.url),'utf8');
  const sm=await readFile(new URL('../api/studio-media.js',import.meta.url),'utf8');
  assert.match(pc,/readPublishedAsset\(sql,\{assetId:id,publishedBy:source\.publishedBy,draftId:source\.draftId\|\|''\}\)/);
  assert.match(pc,/SELECT lesson,published_by,draft_id FROM studio_course_publications_v1/);
  assert.match(sm,/readGrantedAsset\(sql,\{assetId:id,granteeId:owner\}\)/);
  assert.doesNotMatch(sm,/INSERT INTO studio_media_grants_v1/,'only Copy to Teacher writes grants');
  assert.doesNotMatch(pc,/INSERT INTO studio_media_grants_v1/);
});
