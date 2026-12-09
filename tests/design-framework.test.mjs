/* Lesson design framework P0. node --test tests/design-framework.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {designIssues} from '../assets/js/authoring/design/design-checks.js';
import {approveGate,gateStatus,designGateIssues} from '../assets/js/authoring/design/design-gates.js';
import {lessonGateIssues} from '../assets/js/quality/publish-readiness.js';
import {configFor} from '../assets/js/authoring/design/design-schema.js';
import {goodDesign} from './fixtures/design-synthetic.mjs';
const errs=d=>designIssues(d).filter(i=>i.severity==='error');
const codes=(d,o)=>designIssues(d,o).map(i=>i.code+':'+i.severity);
const admin={role:'admin',userId:'u1'};

test('a complete synthetic design has no blocking issue',()=>{assert.deepEqual(errs(goodDesign()).map(i=>i.message),[]);});
test('bad outcome verb, no criteria, missing K/S/A',()=>{
  const d=goodDesign();d.outcomes=[{id:'LO1',text:'Understand the passage.',criteria:'',domain:'S'}];
  const c=codes(d);assert.ok(c.includes('O1:error')&&c.includes('O2:error')&&c.filter(x=>x==='O3:error').length===2);});
test('exercise not assigned, total minutes off, outcome without activity',()=>{
  const d=goodDesign();d.analysis.inventory.push({id:'E9',skill:'reading',page:12});d.activities[2].minutes+=30;d.outcomes.push({id:'LO4',text:'Write a note.',criteria:'x',domain:'S'});
  const c=codes(d);assert.ok(c.includes('P3:error')&&c.includes('P2:error')&&c.includes('P4:error'));});
test('5-10% off is a warning only',()=>{const d=goodDesign();d.activities[2].minutes+=12;const c=codes(d);assert.ok(c.includes('P2:warn')&&!c.includes('P2:error'));});
test('missing activity part and missing Pre/While/Post stage',()=>{
  const d=goodDesign();delete d.activities[3].procedure;d.activities=d.activities.filter(a=>a.id!=='R1');
  const c=codes(d);assert.ok(c.includes('P1:error')&&c.includes('P5:error'));});
test('language guidance and model answer rules',()=>{
  const d=goodDesign();d.activities[2].detail.languageGuidance={patterns:[],vocab:[]};d.activities[3].detail.modelAnswer='Yes.';
  const c=codes(d);assert.ok(c.includes('C1:error')&&c.includes('C2:warn'));});
test('keys need a source; unconfirmed keys block gate 3 only',()=>{
  const d=goodDesign();d.activities[3].detail.keys=[{item:1,answer:'A',source:'inferred - pending teacher'}];
  const i=designIssues(d).find(x=>x.code==='C3');assert.equal(i.gate,3);assert.equal(i.severity,'error');});
test('grammar needs CCQ; instruction style warns',()=>{
  const d=goodDesign();d.activities[5].detail.ccq=[];d.activities[3].detail.instruction='The following is a passage about a city.';
  const c=codes(d);assert.ok(c.includes('C5:error')&&c.includes('C6:warn'));});
test('evidence must be in the source text',()=>{
  const d=goodDesign();d.activities[3].detail.keys[0].evidence='no such phrase';
  assert.ok(codes(d,{sourceText:{R2:'The bridge is old.'}}).includes('C4:error'));});
test('vocabulary outside the unit lists is a warning',()=>{
  const d=goodDesign();assert.ok(codes(d,{knownWords:['bridge']}).includes('C7:warn'));});
test('worksheet containing answers is blocked; unequal pre/post warns; rubric needed',()=>{
  const d=goodDesign();d.materials.worksheets[0].text='1. ... Answer: B';d.assessment.post.items=3;d.activities[4].skill='speaking';
  const c=codes(d);assert.ok(c.includes('L1:error')&&c.includes('L2:warn')&&c.includes('L3:error'));});
test('review needs all 9 answers; a "not yet" blocks',()=>{
  const d=goodDesign();delete d.review.answers.q3;d.review.answers.q4={ok:false,note:'no alignment'};
  const c=codes(d);assert.ok(c.includes('R2:error')&&c.includes('R1:error'));});
test('storyboard and QA rules; approved shortened storyboard is exempt',()=>{
  const d=goodDesign();d.storyboard.pop();d.storyboard[0].visuals=[{name:'p'}];d.qa.checks.pop();
  const c=codes(d);assert.ok(c.includes('S1:error')&&c.includes('S2:error')&&c.includes('Q1:error'));
  d.shortened={8:{reason:'review lesson',approved:true}};assert.ok(!codes(d).some(x=>x.startsWith('S')));});

test('gates: order, role, signature invalidation',()=>{
  const d=goodDesign();
  assert.throws(()=>approveGate(d,2,admin),/gate 1/);
  assert.throws(()=>approveGate(d,1,{role:'teacher',userId:'t'}),/role/);
  approveGate(d,1,admin);approveGate(d,2,admin);assert.equal(gateStatus(d,2).state,'approved');
  d.outcomes[0].criteria='changed';
  assert.equal(gateStatus(d,1).state,'needs-review');assert.equal(gateStatus(d,2).state,'needs-review');
  assert.ok(designGateIssues({framework:true,design:d}).some(([,m])=>/needs re-approval/.test(m)));});
test('blocked gate cannot be approved',()=>{const d=goodDesign();d.outcomes=[];assert.throws(()=>approveGate(d,1,admin),/blocking/);});
test('publish gate: framework lessons only; old lessons unaffected',()=>{
  const d=goodDesign();
  assert.equal(designGateIssues({}).length,0);assert.equal(designGateIssues({design:{}}).length,0);
  assert.ok(lessonGateIssues({framework:true}).some(([s,m])=>s==='error'&&/no design data/.test(m)));
  const l={framework:true,design:d};assert.ok(designGateIssues(l).some(([,m])=>/gate 3/.test(m)&&/not approved/.test(m)));
  [1,2,3].forEach(g=>approveGate(d,g,admin));assert.deepEqual(designGateIssues(l).filter(([s])=>s==='error'),[]);});
test('lesson config drives time and pre/post-test: 45-min period, optional pre/post, research source',()=>{
  const d=goodDesign();d.config={profile:'period-45',totalMinutes:45,prePost:{required:false},requiredKinds:[]};
  d.activities=d.activities.filter(a=>!['pretest','posttest','aims','homework'].includes(a.kind));
  const k=d.activities.length;d.activities.forEach((a,i)=>a.minutes=i<k-1?Math.floor(45/k):45-Math.floor(45/k)*(k-1));
  assert.deepEqual(errs(d).filter(i=>['P2','P6','L2'].includes(i.code)),[]);
  d.config.totalMinutes=0;assert.ok(codes(d).includes('P7:error'));
  const e=goodDesign();e.config.prePost={required:true,preMinutes:3,postMinutes:2,source:'research'};
  assert.ok(codes(e).includes('P6:error'));e.config.prePost.approvedDesignRef='RD-2026-01';assert.ok(!codes(e).includes('P6:error'));
  const f=goodDesign();f.activities=f.activities.filter(a=>a.kind!=='pretest');assert.ok(codes(f).includes('P6:error'));
  f.config.prePost.required=false;assert.ok(!codes(f).includes('P6:error'));});
test('LIFE U2A style 90-minute lesson and the 45-minute regression',()=>{
  const fit=(d,total)=>{const body=d.activities.filter(a=>!['pretest','posttest','aims','homework'].includes(a.kind));d.activities=body;
    const k=body.length;body.forEach((a,i)=>a.minutes=i<k-1?Math.floor(total/k):total-Math.floor(total/k)*(k-1));};
  const d90=goodDesign();d90.config=configFor('period-90');fit(d90,90);
  assert.equal(d90.config.totalMinutes,90);assert.deepEqual(errs(d90).filter(i=>['P2','P6','P7'].includes(i.code)),[]);
  d90.activities[0].minutes+=15;assert.ok(codes(d90).includes('P2:error'),'105 vs 90 is off by more than 10%');
  const d45=goodDesign();d45.config=configFor('period-45');fit(d45,45);assert.deepEqual(errs(d45).filter(i=>['P2','P6','P7'].includes(i.code)),[]);
  const bg=goodDesign();assert.equal(bg.config.totalMinutes,180);assert.deepEqual(errs(bg).filter(i=>['P2','P6','P7'].includes(i.code)),[]);});
test('changing the lesson length invalidates an approval',()=>{const d=goodDesign();approveGate(d,1,admin);d.config.totalMinutes=170;assert.equal(gateStatus(d,1).state,'needs-review');});
test('design data size stays small',()=>{assert.ok(JSON.stringify(goodDesign()).length<20000);});
