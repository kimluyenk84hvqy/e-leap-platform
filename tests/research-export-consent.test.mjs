import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const {SourceTextModule,SyntheticModule}=vm;
if(!SourceTextModule)throw Error('Run with node --experimental-vm-modules');

// Contract: ASSESSMENT-RESEARCH-DATA-V1 §7 — default export is de-identified and
// consent-filtered on every path (class, teacher-wide and admin-wide).
// The SQL mock returns what the database returns for one class with two Students:
// QA2026A ticked consent, QA2026B did not (the database filter removes B's rows; the
// filter text itself is asserted below on every path).
async function load(){
  const source=await readFile(new URL('../server/research/export.js',import.meta.url),'utf8');
  const queries=[];
  const sql=async(parts,...params)=>{
    const q=parts.join('?').replace(/\s+/g,' ');queries.push({q,params});
    if(q.startsWith('SELECT class_id::text AS id FROM classes'))return [{id:'c1'}];
    if(q.includes("'live-session' AS source"))return [
      {research_code:'qa2026a',source:'live-session',session_id:'se',class_id:'c1',lesson_id:'l',activity_id:'x',event_type:'attempt.checked',is_correct:true,score:1,occurred_at:'2026-12-09T01:00:00Z',submission_id:null,lesson_revision:null,consent_since:'2026-12-09T01:00:00Z'}];
    if(q.includes("'submission' AS source"))return [
      {research_code:'QA2026A',source:'submission',session_id:null,class_id:'c1',lesson_id:'objective-first-b2-u04-l01',activity_id:'x',event_type:'assignment.submitted',is_correct:null,score:null,occurred_at:'2026-12-09T02:00:00Z',submission_id:'s1',lesson_revision:3,consent_since:'2026-12-09T02:00:00Z'}];
    if(q.includes('AS research_code')&&q.includes('FROM submissions s JOIN assignments a'))return [
      {research_code:'QA2026A',submission_id:'s1',assignment_id:'a1',attempt_no:1,status:'submitted',score:8,max_score:10,rubric_scores:null,title:'U4.1',resource_id:'objective-first-b2-u04-l01',activity_id:'x',rubric_id:null,class_id:'c1',
       lesson_shell_id:'objective-first-b2-u04-l01',lesson_draft_id:'draft-b2-u41',lesson_revision:3,lesson_opened_at:'2026-12-09T01:55:00Z',lesson_current_at_submit:false,lesson_current_revision_at_submit:4}];
    throw Error('Unexpected SQL '+q);
  };
  const mocks={'../_research-db.js':{getResearchDb:()=>sql},
    '../_auth.js':{requireAuth:async req=>req.actor,teacherOwnsClass:async(sql,user,classId)=>user.role==='admin'||classId==='c1'}};
  const context=vm.createContext({process:{env:{RESEARCH_PSEUDONYM_KEY:'k'}},console,Buffer,Date});
  const mod=new SourceTextModule(source,{context});const cache=new Map();
  await mod.link(async name=>{
    if(name==='node:crypto'){const c=await import('node:crypto');return new SyntheticModule(['createHmac'],function(){this.setExport('createHmac',c.createHmac)},{context});}
    const o=mocks[name];if(!o)throw Error('Unknown '+name);
    if(!cache.has(name))cache.set(name,new SyntheticModule(Object.keys(o),function(){for(const [k,v] of Object.entries(o))this.setExport(k,v)},{context}));return cache.get(name);});
  await mod.evaluate();return {handler:mod.namespace.default,queries};
}
const res=()=>({code:200,body:null,status(n){this.code=n;return this},json(b){this.body=b;return this},send(b){this.body=b;return this},setHeader(){return this}});
const CONSENT="(s.metadata->>'researchConsent')::boolean,false)=true";

for(const [label,actor,query] of [
  ['class',{role:'teacher',user_id:'t'},{classId:'c1'}],
  ['teacher-wide',{role:'teacher',user_id:'t'},{}],
  ['admin-wide',{role:'admin',user_id:'a'},{}]]){
  for(const kind of ['submissions','events']){
    test(`${kind} export (${label}) is consent-filtered and pseudonymous`,async()=>{
      const {handler,queries}=await load();const out=res();
      await handler({method:'GET',actor,query:{...query,kind}},out);
      assert.equal(out.code,200);
      const data=queries.filter(x=>x.q.includes('research_code'));
      assert.equal(data.length,kind==='events'?2:1);
      for(const {q} of data)assert.ok(q.includes(CONSENT),'consent filter in SQL');
      for(const row of out.body.rows){
        assert.match(row.research_participant_id,/^P-[0-9a-f]{20}$/);
        assert.equal(/QA2026/i.test(JSON.stringify(row)),false,'no Student ID');
        for(const k of ['student_code','participant_code','research_code','student_name','display_name','metadata','response','answer'])assert.equal(k in row,false,k);
      }
    });
  }
}

test('one Student = one research ID in the submissions CSV and both kinds of events',async()=>{
  const {handler}=await load();
  const sub=res();await handler({method:'GET',actor:{role:'teacher',user_id:'t'},query:{classId:'c1',kind:'submissions'}},sub);
  const ev=res();await handler({method:'GET',actor:{role:'teacher',user_id:'t'},query:{classId:'c1',kind:'events'}},ev);
  const ids=new Set([...sub.body.rows,...ev.body.rows].map(r=>r.research_participant_id));
  assert.equal(ids.size,1,'same pseudonym whatever the letter case of the stored code');
  assert.equal(JSON.stringify(ev.body.rows.map(r=>r.source)),JSON.stringify(['live-session','submission']));
});

test('identity and consent SQL: Student ID from the signed-in account; live events linked through users.external_auth_id',async()=>{
  const {handler,queries}=await load();
  await handler({method:'GET',actor:{role:'admin',user_id:'a'},query:{kind:'events'}},res());
  const live=queries.find(x=>x.q.includes("'live-session' AS source")).q;
  assert.ok(live.includes('LEFT JOIN auth_users au ON au.user_id::text=u.external_auth_id'));
  assert.ok(live.includes('s.student_user_id=au.user_id OR s.student_user_id=p.student_user_id'),'consent found for authenticated Students');
  assert.ok(live.includes('AND e.occurred_at>=c.first_consent_at'),'live events only from the first consent in that class');
  assert.ok(live.includes('WHERE a.class_id=e.class_id'),'consent scope = the same class');
  const submitted=queries.find(x=>x.q.includes("'submission' AS source")).q;
  assert.ok(submitted.includes("e.answer->>'submissionId'"),'event tied to its own submission and that submission\'s consent');
});

test('submissions CSV carries the lesson version opened, and whether it was still current',async()=>{
  const {handler}=await load();const out=res();
  await handler({method:'GET',actor:{role:'teacher',user_id:'t'},query:{classId:'c1',kind:'submissions',format:'csv'}},out);
  const [head,row]=out.body.split('\n');
  for(const col of ['lesson_shell_id','lesson_draft_id','lesson_revision','lesson_opened_at','lesson_current_at_submit','lesson_current_revision_at_submit'])assert.ok(head.includes(col),col);
  assert.ok(row.includes('"draft-b2-u41"')&&row.includes('"3"')&&row.includes('"false"')&&row.includes('"4"'));
});

test('class export refused for a teacher of another class',async()=>{
  const {handler}=await load();const out=res();
  await handler({method:'GET',actor:{role:'teacher',user_id:'t'},query:{classId:'other',kind:'submissions'}},out);
  assert.equal(out.code,403);
});

test('Identified export is refused',async()=>{
  const {handler}=await load();const out=res();
  await handler({method:'GET',actor:{role:'admin',user_id:'a'},query:{identified:'1'}},out);
  assert.equal(out.code,403);
});
