import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const {SourceTextModule,SyntheticModule}=vm;
if(!SourceTextModule)throw Error('Run with node --experimental-vm-modules');

// Contract: ASSESSMENT-RESEARCH-DATA-V1 §7 — default export is de-identified and
// consent-filtered on every path (class, teacher-wide and admin-wide).
async function load(){
  const source=await readFile(new URL('../server/research/export.js',import.meta.url),'utf8');
  const queries=[];
  const sql=async(parts,...params)=>{
    const q=parts.join('?').replace(/\s+/g,' ');queries.push(q);
    if(q.startsWith('SELECT s.student_code'))return [{student_code:'SV001',submission_id:'s1',assignment_id:'a1',attempt_no:1,status:'submitted',score:8,max_score:10,rubric_scores:null,title:'U4.1',resource_id:'r',activity_id:'x',rubric_id:null,class_id:'c1'}];
    return [{participant_code:'SV001',session_id:'se',class_id:'c1',lesson_id:'l',activity_id:'x',event_type:'attempt.checked',is_correct:true,score:1,occurred_at:'t'}];
  };
  const mocks={'../_research-db.js':{getResearchDb:()=>sql},
    '../_auth.js':{requireAuth:async req=>req.actor,teacherOwnsClass:async()=>true}};
  const context=vm.createContext({process:{env:{RESEARCH_PSEUDONYM_KEY:'k'}},console,Buffer});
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
      assert.ok(queries.at(-1).includes(CONSENT),'consent filter in SQL');
      const row=out.body.rows[0];
      assert.match(row.research_participant_id,/^P-[0-9a-f]{20}$/);
      assert.equal(JSON.stringify(row).includes('SV001'),false,'no Student ID');
      for(const k of ['student_code','participant_code','student_name','display_name','metadata','response','answer'])assert.equal(k in row,false,k);
    });
  }
}

test('Identified export is refused',async()=>{
  const {handler}=await load();const out=res();
  await handler({method:'GET',actor:{role:'admin',user_id:'a'},query:{identified:'1'}},out);
  assert.equal(out.code,403);
});
