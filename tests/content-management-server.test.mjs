/* Courses content management end to end on an in-memory database:
 * Teacher adds a unit/lesson or topic, attaches a real file, another session reloads it,
 * the Teacher publishes it, it becomes a Studio destination, and wrong class / wrong
 * area / other teacher's items are refused. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createContentHandler,applyShellAction} from '../server/research/content.js';
import {resolveCourseSlot} from '../server/authoring/course-slots.js';
import {publicationBlockers} from '../server/authoring/course-publication.js';
import {fullCatalog} from '../server/content/catalog.js';
import {createCourseDraft} from '../assets/js/authoring/course-profile-registry.js';
import {createLesson} from '../assets/js/authoring/lesson-model.js';
import {decide,indexShells} from '../assets/js/content/content-policy.js';

import {U,USERS,ASSET,database} from './fixtures/content-fake-db.mjs';
/* A new handler per "session": nothing is shared except the database. */
function session(store,who,{acceptance=true}={}){
  const user=USERS[who];
  const handler=createContentHandler({getResearchDb:()=>store.sql,getAuth:async()=>user,
    requireAuth:async(req,res,roles)=>roles.includes(user?.role)?user:(res.status(403).json({ok:false}),null),
    requireSameOrigin:()=>true,acceptance:()=>acceptance,
    blobGet:async path=>({stream:(async function*(){yield Buffer.from('%PDF '+path);})()})});
  const call=async(method,{query={},body}={})=>{
    const out={code:200,body:null,headers:{},chunks:[],status(n){this.code=n;return this},json(b){this.body=b;return this},
      setHeader(k,v){this.headers[k]=v;return this},write(c){this.chunks.push(c)},end(){this.ended=true;return this}};
    await handler({method,query,body,headers:{}},out);return out;
  };
  return {get:query=>call('GET',{query}),post:body=>call('POST',{body})};
}
const shellsSeen=async s=>(await s.get({})).body.shells;

test('ESP Y: Teacher adds a unit and lesson, attaches a file, reloads in a new session, publishes to the right destination',async()=>{
  const store=database(),y=session(store,'y');
  let r=await y.post({action:'add',parentId:'medical-english',type:'unit',name:'Patient history'});
  assert.equal(r.code,200);assert.deepEqual(r.body.created,['medical-english-u03'],'after the two acceptance test units');
  r=await y.post({action:'add',parentId:'medical-english-u03',type:'lesson',name:'Taking a history'});
  assert.deepEqual(r.body.created,['medical-english-u03-l01']);
  r=await y.post({action:'resource-add',shellId:'medical-english-u03-l01',title:'Case notes',kind:'file',assetId:ASSET});
  assert.equal(r.code,201);const resourceId=r.body.resourceId;
  r=await y.post({action:'resource-add',shellId:'medical-english-u03-l01',title:'Not mine',kind:'file',assetId:'cccccccc-cccc-4ccc-8ccc-cccccccccccc'});
  assert.equal(r.code,422,'only files in the teacher\'s own private library');
  r=await y.post({action:'resource-add',shellId:'medical-english-u03-l01',title:'Bad link',kind:'link',url:'javascript:alert(1)'});
  assert.equal(r.code,400,'https links only');

  // Another session of the same teacher sees the drafts; the student does not.
  const y2nd=session(store,'y'),student=session(store,'st');
  assert.deepEqual((await shellsSeen(y2nd)).filter(s=>s.custom).map(s=>[s.id,s.status]),[['medical-english-u03','draft'],['medical-english-u03-l01','draft']]);
  assert.equal((await shellsSeen(student)).some(s=>s.id==='medical-english-u03-l01'),false);
  assert.deepEqual((await y2nd.get({shellId:'medical-english-u03-l01'})).body.resources.map(x=>[x.title,x.status,x.mine]),[['Case notes','draft',true]]);
  assert.deepEqual((await student.get({shellId:'medical-english-u03-l01'})).body.resources,[]);
  assert.equal(resolveCourseSlot('medical-english-u03-l01',store.db.overlay,true),null,'draft chain is not publishable');

  for(const id of ['medical-english-u03','medical-english-u03-l01'])assert.equal((await y2nd.post({action:'status',id,status:'published'})).code,200);
  assert.equal((await y2nd.post({action:'resource-status',resourceId,status:'published'})).code,200);
  const slot=resolveCourseSlot('medical-english-u03-l01',store.db.overlay,true);
  assert.deepEqual([slot.courseProfileId,slot.lessonKey,slot.unitTitle],['esp-medicine','esp-medicine:U3.1','Patient history']);
  const draft={...createCourseDraft('esp-medicine',createLesson),lessonNumber:'U3.1',courseLessonKey:'esp-medicine:U3.1'};
  assert.equal(publicationBlockers('medical-english-u03-l01',draft,slot).some(m=>m.includes('does not match')),false);
  const dcDraft={...createCourseDraft('esp-pharmacy',createLesson),lessonNumber:'U3.1',courseLessonKey:'esp-pharmacy:U3.1'};
  assert.equal(publicationBlockers('medical-english-u03-l01',dcDraft,slot).some(m=>m.includes('does not match')),true,'a Dược draft cannot go to Y');

  // The student now sees the lesson and opens the real file.
  assert.ok((await shellsSeen(student)).some(s=>s.id==='medical-english-u03-l01'));
  const list=(await student.get({shellId:'medical-english-u03-l01'})).body.resources;
  assert.equal(list.length,1);
  const file=await student.get({resource:list[0].id,open:'1'});
  assert.equal(file.headers['Content-Type'],'application/pdf');
  assert.match(Buffer.concat(file.chunks).toString(),/^%PDF studio-library\//);
  assert.equal((await session(store,'out').get({resource:list[0].id,open:'1'})).code,404,'no class, no file');
  assert.deepEqual(store.db.audit.map(a=>a.action),['add','add','resource-add','status','status','resource-status']);
});

test('ESP Dược: own destination; wrong class and another teacher\'s items are refused',async()=>{
  const store=database(),dc=session(store,'dc'),y=session(store,'y'),y2=session(store,'y2');
  let r=await dc.post({action:'add',parentId:'medical-english',type:'unit',name:'Not my course'});
  assert.deepEqual([r.code,r.body.code],[403,'WRONG_CLASS']);
  r=await dc.post({action:'add',parentId:'english-for-pharmacy-u01',type:'lesson',name:'Dispensing'});
  assert.deepEqual(r.body.created,['english-for-pharmacy-u01-l03']);
  await dc.post({action:'status',id:'english-for-pharmacy-u01-l03',status:'published'});
  assert.equal(resolveCourseSlot('english-for-pharmacy-u01-l03',store.db.overlay,true).courseProfileId,'esp-pharmacy');

  await y.post({action:'add',parentId:'medical-english-u01',type:'lesson',name:'Y lesson'});
  const res=await y.post({action:'resource-add',shellId:'medical-english-u01-l03',title:'Glossary',kind:'link',url:'https://example.org/glossary'});
  for(const body of [{action:'status',id:'medical-english-u01-l03',status:'hidden'},{action:'rename',id:'medical-english-u01-l03',name:'Taken'},
    {action:'resource-status',resourceId:res.body.resourceId,status:'archived'}]){
    r=await y2.post(body);assert.deepEqual([r.code,r.body.code],[403,'NOT_OWNER'],body.action);
  }
  r=await y2.post({action:'rename',id:'medical-english',name:'Renamed'});assert.equal(r.code,403,'course roots are protected');
  r=await y.post({action:'move',id:'medical-english-u01-l03',parentId:'english-for-pharmacy-u01'});
  assert.deepEqual([r.code,r.body.code],[422,'SLOT_FIXED'],'a destination lesson never changes course');
  r=await session(store,'st').post({action:'add',parentId:'medical-english-u01',type:'lesson',name:'x'});assert.equal(r.code,403);
});

test('Advanced Skills and Skills Lab: Teacher adds a topic in each of the 8 skill branches and publishes it to that branch',async()=>{
  const store=database(),sk=session(store,'sk'),seen=new Set();
  const modules={'adv-listening':'adv-listening-listening-foundations','adv-speaking':'adv-speaking-speaking-foundations','adv-reading':'adv-reading-reading-foundations','adv-writing':'adv-writing-paragraph-writing',
    'lab-listening':'lab-listening-core','lab-speaking':'lab-speaking-core','lab-reading':'lab-reading-core','lab-writing':'lab-writing-paragraph'};
  for(const [root,module] of Object.entries(modules)){
    const type=root.startsWith('adv')?'teaching-topic':'practice-topic';
    const r=await sk.post({action:'add',parentId:module,type,name:'Teacher topic '+root});
    assert.equal(r.code,200,root);const [topic,slotId]=r.body.created;
    assert.match(slotId,new RegExp('^'+root+'-u\\d{2}-l\\d{2}$'));assert.ok(!seen.has(slotId));seen.add(slotId);
    for(const id of [topic,slotId])assert.equal((await sk.post({action:'status',id,status:'published'})).code,200);
    const slot=resolveCourseSlot(slotId,store.db.overlay,true);
    assert.deepEqual([slot.courseProfileId,slot.courseId,slot.lessonTitle],[root,root.startsWith('adv')?'advanced-skills':'skills-lab','Teacher topic '+root]);
  }
  const writing=[...seen].find(id=>id.startsWith('adv-writing'));
  assert.equal(writing,'adv-writing-u02-l15','next slot after the 14 Paragraph Writing topics');
  const topic=store.db.overlay.find(s=>s.id===writing).parentId;
  let r=await sk.post({action:'move',id:topic,parentId:'adv-reading-reading-foundations'});
  assert.deepEqual([r.code,r.body.code],[422,'WRONG_AREA'],'Writing topic cannot move to Reading');
  r=await sk.post({action:'move',id:topic,parentId:'lab-writing-paragraph'});
  assert.equal(r.code,422,'lecture topic cannot move to the practice lab');
  r=await sk.post({action:'move',id:topic,parentId:'adv-writing-essay-writing'});assert.equal(r.code,200,'same branch is fine');
  r=await sk.post({action:'reorder',id:topic,delta:-1});assert.equal(r.code,200);
  r=await sk.post({action:'add',parentId:'medical-english-u01',type:'lesson',name:'x'});
  assert.deepEqual([r.code,r.body.code],[403,'WRONG_CLASS'],'a B2 teacher has no ESP Medicine class');
  r=await sk.post({action:'add',parentId:'objective-first-b2-u04',type:'lesson',name:'x'});
  assert.equal(r.code,422,'textbook units keep the official progression');
});

test('Admin manages system shells but not protected roots; whole flow is audited; edits merge under concurrency',async()=>{
  const store=database(),admin=session(store,'admin');
  assert.equal((await admin.post({action:'rename',id:'adv-writing-paragraph-writing',name:'Paragraphs'})).code,200);
  assert.equal((await admin.post({action:'rename',id:'advanced-skills',name:'x'})).code,403);
  assert.equal(fullCatalog(store.db.overlay,true).find(s=>s.id==='adv-writing-paragraph-writing').name,'Paragraphs');
  // A stale version is retried against the latest overlay, never overwritten.
  const before=store.db.version;
  const sql=store.sql;let raced=false;
  store.sql=async(parts,...v)=>{const q=parts.join('?');if(!raced&&q.includes('UPDATE platform_shell_state')){raced=true;store.db.overlay.push({id:'adv-writing-essay-writing',name:'Essays (other tab)'});store.db.version++;}return sql(parts,...v);};
  assert.equal((await session(store,'admin').post({action:'rename',id:'adv-reading-reading-foundations',name:'Reading basics'})).code,200);
  const names=Object.fromEntries(fullCatalog(store.db.overlay,true).map(s=>[s.id,s.name]));
  assert.deepEqual([names['adv-writing-essay-writing'],names['adv-reading-reading-foundations']],['Essays (other tab)','Reading basics']);
  assert.ok(store.db.version>before+1);
});

test('acceptance gate: ESP TEST lessons exist only on the verified Preview',async()=>{
  const store=database();
  const prod=await session(store,'st',{acceptance:false}).get({});
  assert.equal(prod.body.acceptance,false);
  assert.equal(prod.body.shells.some(s=>s.testContent),false);
  assert.equal(resolveCourseSlot('medical-english-u01-l01',[],false),null);
  const pre=await session(store,'st',{acceptance:true}).get({});
  assert.equal(pre.body.shells.filter(s=>s.testContent).length,12);
  assert.ok(resolveCourseSlot('medical-english-u01-l01',[],true));
  // Without storage the page still loads (no actor, no overlay).
  const none=createContentHandler({getResearchDb:()=>{throw Error('no db')},acceptance:()=>false});
  const out={code:200,status(n){this.code=n;return this},json(b){this.body=b;return this},setHeader(){return this}};
  await none({method:'GET',query:{}},out);assert.deepEqual([out.body.storage,out.body.shells.length],[false,0]);
});

test('policy is the same object in the browser: a client decision matches the server',()=>{
  const byId=indexShells(fullCatalog([],true));
  const actor={role:'teacher',userId:U(2),permissions:['studio:edit','studio:publish:all'],classCourses:['esp-pharmacy'],hasActiveClass:true};
  assert.equal(decide(actor,'add',{byId,parent:byId.get('english-for-pharmacy-u01'),type:'lesson'}).ok,true);
  assert.equal(decide(actor,'add',{byId,parent:byId.get('medical-english-u01'),type:'lesson'}).code,'WRONG_CLASS');
  assert.equal(applyShellAction(actor,[],{action:'add',parentId:'medical-english-u01',type:'lesson',name:'x'},{acceptance:true}).status,403);
});

test('Preview evidence: bootstrap reports whether the any-slot publications CHECK is applied',async()=>{
  const {contentStorageEvidence}=await import('../server/research/bootstrap.js');
  const fake=def=>async parts=>{const q=parts.join('?');if(q.includes('pg_constraint'))return def?[{def}]:[];if(q.includes('information_schema'))return [{table_name:'studio_course_publications_v1'}];return [];};
  assert.equal((await contentStorageEvidence(fake("CHECK ((shell_id ~ '^[a-z0-9]+(-[a-z0-9]+)*-u[0-9]{2}-l[0-9]{2}$'::text))"))).publicationsSlotCheck,'any-slot (20261208 applied)');
  assert.equal((await contentStorageEvidence(fake("CHECK ((shell_id = ANY (ARRAY['objective-first-b2-u04-l01'::text])))"))).publicationsSlotCheck,'legacy fixed list');
  assert.equal((await contentStorageEvidence(fake(null))).publicationsSlotCheck,'missing');
});

test('Courses Submit sends research consent only when the student ticks it',async()=>{
  const {readFile}=await import('node:fs/promises');
  const src=await readFile(new URL('../assets/js/authoring/course-learner-view.js',import.meta.url),'utf8');
  assert.match(src,/consent\.type='checkbox'/);
  assert.doesNotMatch(src,/consent\.checked\s*=\s*true/,'never pre-ticked');
  assert.match(src,/researchConsent:consent\.checked===true/);
});
