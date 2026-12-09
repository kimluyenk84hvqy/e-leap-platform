/* Server-made design approvals (no database needed: a tiny in-memory stand-in for the SQL tag).
 * node --test tests/design-approvals-server.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {carryServerDesignState,approveDesignGate,approveShortenedStage,readHandedOverDraft} from '../server/authoring/design-approvals.js';
import {designGateIssues,gateStatus} from '../assets/js/authoring/design/design-gates.js';
import {goodDesign} from './fixtures/design-synthetic.mjs';
const clone=o=>JSON.parse(JSON.stringify(o));
const res=()=>{const r={code:200,body:null,status(c){r.code=c;return r;},json(b){r.body=b;return r;}};return r;};
const ADMIN={role:'admin',user_id:'admin-1'},TEACHER={role:'teacher',user_id:'t-1'};
function fakeSql(row){ // one draft; handles the statements used by design-approvals.js
  const mine=(uid,txt)=>row.owner===uid||String(row.lesson.copiedFrom&&row.lesson.copiedFrom.ownerUserId)===txt;
  return async(strings,...v)=>{const q=strings.join('?').replace(/\s+/g,' ');
    if(/^\s*SELECT lesson,revision,owner_user_id/.test(q))return mine(v[1],v[2])?[{lesson:clone(row.lesson),revision:row.revision,owner_user_id:row.owner}]:[];
    if(/^\s*SELECT lesson,revision,updated_at,owner_user_id/.test(q))return String(row.lesson.copiedFrom&&row.lesson.copiedFrom.ownerUserId)===v[1]?[{lesson:clone(row.lesson),revision:row.revision,updated_at:'t',owner_user_id:row.owner}]:[];
    if(/^\s*UPDATE/.test(q)){const [json,,rev,uid,txt]=v;if(!mine(uid,txt)||rev!==row.revision)return [];row.lesson=JSON.parse(json);row.revision++;return [{revision:row.revision}];}
    throw new Error('unexpected sql '+q.slice(0,50));};}
const draft=(over={})=>({owner:'admin-1',revision:3,lesson:{id:'draft-0001',framework:true,design:goodDesign(),...over}});

test('a save cannot bring an approval from the browser',()=>{
  const fake=goodDesign();fake.gates={1:{approved:true,signature:'x',by:{role:'admin',userId:'me'},at:'now'}};fake.shortened={8:{reason:'skip',approved:true}};
  const out=carryServerDesignState({framework:true,design:fake},null);
  assert.deepEqual(out.design.gates,{});assert.equal(out.design.shortened[8].approved,false);});
test('stored approvals survive a save; framework cannot be switched off; the reason must still match',()=>{
  const d=goodDesign();d.gates={1:{approved:true,signature:'s',by:{role:'admin',userId:'a'},at:'t'}};d.shortened={8:{reason:'review',approved:true,by:{role:'admin',userId:'a'}}};
  const stored={framework:true,design:{gates:d.gates,shortened:d.shortened}};
  const next=carryServerDesignState({framework:false,design:{...goodDesign(),shortened:{8:{reason:'review'}}}},stored);
  assert.equal(next.framework,true);assert.equal(next.design.gates[1].by.userId,'a');assert.equal(next.design.shortened[8].approved,true);
  const changed=carryServerDesignState({design:{...goodDesign(),shortened:{8:{reason:'other reason'}}}},stored);
  assert.equal(changed.design.shortened[8].approved,false);});
test('Admin approves gates in order; the server records the user and the signature',async()=>{
  const row=draft(),sql=fakeSql(row);
  let r=res();await approveDesignGate(sql,ADMIN,{draftId:'draft-0001',gate:2,expectedRevision:3},r);assert.equal(r.code,422);
  r=res();await approveDesignGate(sql,ADMIN,{draftId:'draft-0001',gate:1,expectedRevision:3},r);
  assert.equal(r.code,200);assert.equal(r.body.revision,4);assert.equal(row.lesson.design.gates[1].by.userId,'admin-1');
  r=res();await approveDesignGate(sql,ADMIN,{draftId:'draft-0001',gate:2,expectedRevision:4},r);assert.equal(r.code,200);
  assert.equal(gateStatus(row.lesson.design,2).state,'approved');});
test('Teacher cannot approve; stale revision conflicts; other owner gets 404; non-framework refused',async()=>{
  const row=draft(),sql=fakeSql(row);let r=res();
  await approveDesignGate(sql,TEACHER,{draftId:'draft-0001',gate:1,expectedRevision:3},r);assert.equal(r.code,403);
  r=res();await approveDesignGate(sql,ADMIN,{draftId:'draft-0001',gate:1,expectedRevision:2},r);assert.equal(r.code,409);
  r=res();await approveDesignGate(sql,{role:'admin',user_id:'other'},{draftId:'draft-0001',gate:1,expectedRevision:3},r);assert.equal(r.code,404);
  const old=draft({framework:undefined,design:undefined});r=res();
  await approveDesignGate(fakeSql(old),ADMIN,{draftId:'draft-0001',gate:1,expectedRevision:3},r);assert.equal(r.code,422);});
test('after server approval of all gates the publish gate passes; any content change reopens it',async()=>{
  const row=draft(),sql=fakeSql(row);
  for(const g of [1,2,3]){const r=res();await approveDesignGate(sql,ADMIN,{draftId:'draft-0001',gate:g,expectedRevision:row.revision},r);assert.equal(r.code,200,r.body&&r.body.error);}
  assert.deepEqual(designGateIssues(row.lesson).filter(([s])=>s==='error'),[]);
  row.lesson.design.outcomes[0].criteria='edited';
  assert.ok(designGateIssues(row.lesson).some(([,m])=>/needs re-approval/.test(m)));});
test('shortened stage needs a written reason, then Admin approval by the server',async()=>{
  const row=draft(),sql=fakeSql(row);let r=res();
  await approveShortenedStage(sql,ADMIN,{draftId:'draft-0001',stage:8,expectedRevision:3},r);assert.equal(r.code,422);
  row.lesson.design.shortened={8:{reason:'review lesson'}};
  r=res();await approveShortenedStage(sql,ADMIN,{draftId:'draft-0001',stage:8,expectedRevision:3},r);assert.equal(r.code,200);
  assert.equal(row.lesson.design.shortened[8].approved,true);assert.equal(row.lesson.design.shortened[8].by.userId,'admin-1');});

/* Hand-over: the Admin's draft is copied to a Teacher (new row, owner = Teacher, copiedFrom set by the server). */
const handOver=(adminRow,teacherId='t-1')=>({owner:teacherId,revision:1,lesson:{...clone(adminRow.lesson),id:'draft-0001-t1abc',copiedFrom:{draftId:'draft-0001',revision:adminRow.revision,ownerUserId:'admin-1',by:'admin',at:'now'}}});
const ids=(row)=>({draftId:row.lesson.id});
test('E2E: Admin approves -> hand-over -> Teacher edits -> re-approval needed -> Admin approves new revision -> Teacher can publish',async()=>{
  const adminRow=draft(),aSql=fakeSql(adminRow);
  for(const g of [1,2,3]){const r=res();await approveDesignGate(aSql,ADMIN,{draftId:'draft-0001',gate:g,expectedRevision:adminRow.revision},r);assert.equal(r.code,200);}
  const row=handOver(adminRow),sql=fakeSql(row);                 // copy keeps stored approvals
  assert.deepEqual(designGateIssues(row.lesson).filter(([s])=>s==='error'),[],'unedited copy is still approved');
  // Teacher saves an edit: server restores gates and copiedFrom; signature no longer matches
  const edited=clone(row.lesson);edited.design.outcomes[0].criteria='teacher edit';edited.copiedFrom={ownerUserId:'someone-else',by:'admin'};
  const saved=carryServerDesignState(edited,{framework:true,copiedFrom:row.lesson.copiedFrom,design:{gates:row.lesson.design.gates,shortened:row.lesson.design.shortened}});
  saved.copiedFrom=row.lesson.copiedFrom;row.lesson=saved;row.revision++;                       // lessons.js restores copiedFrom the same way
  const blocked=designGateIssues(row.lesson).filter(([s])=>s==='error').map(([,m])=>m);
  assert.ok(blocked.some(m=>/re-approval/.test(m)),'edit reopens the gates');
  // Admin reads the handed-over draft, then approves the NEW revision
  let r=res();await readHandedOverDraft(sql,ADMIN,row.lesson.id,r);assert.equal(r.code,200);assert.equal(r.body.revision,row.revision);
  r=res();await approveDesignGate(sql,ADMIN,{draftId:row.lesson.id,gate:1,expectedRevision:row.revision-1},r);assert.equal(r.code,409,'old revision refused');
  for(const g of [1,2,3]){r=res();await approveDesignGate(sql,ADMIN,{draftId:row.lesson.id,gate:g,expectedRevision:row.revision},r);assert.equal(r.code,200,r.body&&r.body.error);}
  assert.equal(row.lesson.design.gates[1].by.userId,'admin-1');
  assert.deepEqual(designGateIssues(row.lesson).filter(([s])=>s==='error'),[],'Teacher can publish');
});
test('Admin approval limits on handed-over drafts',async()=>{
  const adminRow=draft(),row=handOver(adminRow),sql=fakeSql(row);let r=res();
  await approveDesignGate(sql,{role:'admin',user_id:'admin-2'},{draftId:row.lesson.id,gate:1,expectedRevision:1},r);assert.equal(r.code,404,'another Admin');
  r=res();await readHandedOverDraft(sql,{role:'admin',user_id:'admin-2'},row.lesson.id,r);assert.equal(r.code,404);
  r=res();await approveDesignGate(sql,TEACHER,{draftId:row.lesson.id,gate:1,expectedRevision:1},r);assert.equal(r.code,403,'Teacher cannot approve');
  r=res();await readHandedOverDraft(sql,TEACHER,row.lesson.id,r);assert.equal(r.code,403);
  const plain={owner:'t-1',revision:1,lesson:{...clone(adminRow.lesson),id:'teacher-own-1'}};   // Teacher's own draft, never handed over
  r=res();await approveDesignGate(fakeSql(plain),ADMIN,{draftId:'teacher-own-1',gate:1,expectedRevision:1},r);assert.equal(r.code,404);
});
