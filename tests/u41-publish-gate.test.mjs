/* B2 U4.1 publish gate: one gate for Studio and server, a reviewable path for the certified
 * Aims slide (Knowledge · Skills · Attitude), rubric only for marked responses, and the
 * teacher review checklist. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {lessonGateIssues,blockingMessages} from '../assets/js/quality/publish-readiness.js';
import {auditLesson,openResponseGraded} from '../assets/js/quality/quality-gate.js';
import {publicationBlockers} from '../server/authoring/course-publication.js';
import {resolveCourseSlot} from '../server/authoring/course-slots.js';
import {makeCertifiedTemplate,applyCertifiedTemplate,draftSourceFromScreen,parseAimsSections,certifiedLayoutSignature,certifiedSourceSignature} from '../assets/js/authoring/certified-templates.js';
import {certifiedGroupStatus,evaluateCertifiedGates,recordProjectionReview,projectionReviewValid} from '../assets/js/authoring/certification-gates.js';
import {VISUAL_TEMPLATE_CONTRACTS} from '../assets/js/authoring/visual-template-contracts.js';
import {lessonReviewChecklist,gateTable,explainIssue} from '../assets/js/quality/review-checklist.js';

const SHELL='objective-first-b2-u04-l01';
const txt=(id,text)=>({id,type:'text',content:{text}});
const cover={id:'s1',title:'Cover',templateId:'lesson-cover',stage:'Cover',layout:'hero',blocks:[txt('c1','VIETNAM MILITARY MEDICAL UNIVERSITY'),txt('c2','FACULTY OF FOREIGN LANGUAGES'),txt('c3','Unit 4 · Endangered')]};
const aimsSlide=()=>({id:'s2',title:'Aims',stage:'Aims',templateId:'lesson-aims',layout:'three-cards',blocks:[
  txt('a1','Knowledge'),txt('a2','• Identify vocabulary about endangered animals\n• Recognise noun and adjective suffixes'),
  txt('a3','Skills'),txt('a4','• Scan a text for specific information\n• Match paragraphs to multiple-matching questions'),
  txt('a5','Attitude'),txt('a6','• Show respect for wildlife protection\n• Share opinions politely in pairs')]});
const lesson=(screens)=>({id:'lesson-u41-qa',title:'Endangered',status:'draft',courseProfileId:'objective-first-b2',courseLabel:'Objective First B2',
  courseLibraryShellId:'objective-first-b2',lessonNumber:'U4.1',courseLessonKey:'objective-first-b2:U4.1',theme:{fontFamily:'Poppins'},screens});
const certify=screen=>{
  const data=draftSourceFromScreen(screen,'aims');
  const out=applyCertifiedTemplate(screen,data);assert.ok(out.ok);
  const s=out.screen;s.certifiedTemplate.layoutReview={signature:certifiedLayoutSignature(s.certifiedTemplate),passed:true};
  return s;
};

test('Studio Quality Check and the server use one gate: no always-on block, no AI-review block for non-AI lessons',async()=>{
  const l=lesson([cover,aimsSlide()]);
  assert.deepEqual(blockingMessages(lessonGateIssues(l)),[]);
  assert.deepEqual(publicationBlockers(SHELL,l,resolveCourseSlot(SHELL)),[]);
  assert.ok(blockingMessages(lessonGateIssues({...l,pdfAiReview:{teacherApproved:false}})).length,'AI-generated still needs approval');
  assert.ok(blockingMessages(lessonGateIssues({...l,assistedAuthoring:{teacherApproved:true,sourceVerified:false}})).length);
  const studio=await readFile(new URL('../assets/js/authoring-studio.js',import.meta.url),'utf8');
  assert.equal(studio.includes("issues.push(['error','Three-AI authoring"),false,'no hard-coded Studio block');
  assert.match(studio,/function runQuality\(\)\{const issues=lessonGateIssues\(lesson\)/);
});

test('Aims (uncertified): a full Knowledge · Skills · Attitude slide fits the template contract',()=>{
  assert.deepEqual([VISUAL_TEMPLATE_CONTRACTS['lesson-aims'].family,VISUAL_TEMPLATE_CONTRACTS['lesson-aims'].maxBlocks],['Aims',9]);
  const nine=aimsSlide();nine.blocks=[...nine.blocks,txt('a7','x'),txt('a8','y'),txt('a9','z')];
  assert.equal(auditLesson(lesson([cover,nine])).some(([,m])=>/too many blocks/.test(m)),false);
  const ten={...nine,blocks:[...nine.blocks,txt('a10','w')]};
  assert.ok(auditLesson(lesson([cover,ten])).some(([k,m])=>k==='error'&&/too many blocks for Aims template \(10\/9\)/.test(m)));
});

test('Aims conversion maps Knowledge · Skills · Attitude into the six slots without guessing',()=>{
  const data=draftSourceFromScreen(aimsSlide(),'aims');
  assert.deepEqual(data.values,{knowledge1:'Identify vocabulary about endangered animals',knowledge2:'Recognise noun and adjective suffixes',
    skills1:'Scan a text for specific information',skills2:'Match paragraphs to multiple-matching questions',
    attitudes1:'Show respect for wildlife protection',attitudes2:'Share opinions politely in pairs'});
  assert.deepEqual(data.mappingNotes,[]);
  // Three outcomes in one domain: those two slots stay empty with a note; nothing is dropped.
  const three=parseAimsSections([txt('k','Knowledge: Identify a'),txt('k2','Recognise b\nRecall c'),txt('s','Skills'),txt('s1','Scan d\nMatch e')]);
  assert.deepEqual(three.domains.knowledge,['Identify a','Recognise b','Recall c']);
  assert.match(three.notes.join(' '),/knowledge: found 3/);
  assert.match(three.notes.join(' '),/attitudes: found 0/);
  const partial=draftSourceFromScreen({blocks:[txt('k','Knowledge: Identify a'),txt('k2','Recognise b\nRecall c')]},'aims');
  assert.equal(partial.values.knowledge1,'','not filled when the count is not two');
  assert.deepEqual(parseAimsSections([txt('x','Knowledge of animals matters'),txt('y','Skills')]).domains.knowledge,[],'a sentence is not a heading');
  const tagged=draftSourceFromScreen({blocks:[{...txt('t','Use as and like'),content:{text:'Use as and like',aimSlot:'skills1'}},txt('k','Knowledge')]},'aims');
  assert.equal(tagged.values.skills1,'Use as and like','explicit aimSlot tags still win');
});

test('certified Aims: source approval + recorded projection review make it PASSED; the server then publishes',()=>{
  const s=certify(aimsSlide());
  assert.equal(s.certifiedTemplate.sourceReview.required,true);
  let l=lesson([cover,s]);
  assert.equal(certifiedGroupStatus(s),'BLOCKED','source mapping not approved yet');
  assert.ok(publicationBlockers(SHELL,l,resolveCourseSlot(SHELL)).some(m=>/Certified template awaiting/.test(m)));
  // 1. Teacher approves the mapping (Studio "Approve source mapping").
  s.certifiedTemplate.sourceReview={required:true,approved:true,contentSignature:JSON.stringify(s.certifiedTemplate.values),sourceSignature:certifiedSourceSignature(s.blocks)};
  assert.equal(certifiedGroupStatus(s),'AWAITING QA');
  assert.equal(evaluateCertifiedGates(s).find(g=>g.id==='publish').status,'not-applicable','publication is the server\'s check, not a slide gate');
  // 2. Projection review is recorded by a Studio editor, only after the layout check.
  assert.equal(recordProjectionReview(s.certifiedTemplate,{role:'student'}).ok,false);
  assert.equal(recordProjectionReview({...s.certifiedTemplate,layoutReview:null},{role:'teacher',userId:'t'}).ok,false);
  const rec=recordProjectionReview(s.certifiedTemplate,{role:'teacher',userId:'t',at:'2026-12-09T00:00:00Z'});
  assert.ok(rec.ok);s.certifiedTemplate=rec.data;
  assert.equal(certifiedGroupStatus(s),'PASSED');
  l=lesson([cover,s]);
  assert.deepEqual(publicationBlockers(SHELL,l,resolveCourseSlot(SHELL)),[]);
  // 3. Any later content change invalidates the review.
  s.certifiedTemplate.values.attitudes2='Share opinions respectfully in pairs';
  assert.equal(projectionReviewValid(s.certifiedTemplate),false);
  assert.notEqual(certifiedGroupStatus(s),'PASSED');
});

test('rubric only for marked open responses',()=>{
  const at=(type,activity)=>auditLesson(lesson([cover,{id:'s9',title:'Task',templateId:'speaking-task',layout:'speaking-prompt',blocks:[{id:'b',type,activity:{id:'x',prompt:'Talk about it',...activity}}]}]))
    .some(([,m])=>/rubric\/criteria/.test(m));
  assert.equal(at('writing',{}),true,'writing is marked by default');
  assert.equal(at('writing',{assessment:'ungraded'}),false);
  assert.equal(at('writing',{rubric:'Task achievement; organisation; vocabulary; accuracy'}),false);
  assert.equal(at('speaking-record',{}),true);
  assert.equal(at('discussion',{}),false,'open discussion is not marked by default');
  assert.equal(at('discussion',{points:2}),true);
  assert.equal(at('discussion',{assessment:'graded'}),true);
  assert.equal(at('poll',{options:[{id:'a',label:'A'}]}),false);
  assert.equal(openResponseGraded({type:'flashcards',activity:{}}),false);
});

test('review checklist: images, answers, Evidence & Why and interactions are "to check" unless evidence is recorded',()=>{
  const reading={id:'s5',title:'Reading',stage:'Reading',templateId:'reading-task',layout:'reading-split',instruction:'Read and answer.',blocks:[
    {id:'p',type:'text',content:{text:'Saola live in the Annamite mountains.'}},
    {id:'img',type:'image',content:{assetId:'11111111-aaaa-4aaa-8aaa-111111111111',alt:'Saola'}},
    {id:'q1',type:'mcq',activity:{id:'aq1',prompt:'Where do saola live?',options:[{id:'A',label:'Mountains'},{id:'B',label:'Sea'}],answerKey:['A'],points:1,evidenceByItem:{choice:{quote:'Annamite mountains',why:'The text says so.'}}}},
    {id:'d',type:'discussion',activity:{id:'ad',prompt:'Why protect them?'}}]};
  const rows=lessonReviewChecklist(lesson([cover,certify(aimsSlide()),reading]));
  const kinds=rows.filter(r=>r.slide===3).map(r=>r.kind);
  assert.deepEqual(kinds,['image','answer','evidence','interaction','rubric','interaction']);
  assert.ok(rows.filter(r=>r.slide===3).every(r=>r.status==='to check'),'nothing marked verified without evidence');
  assert.ok(rows.some(r=>r.slide===2&&/projector size/.test(r.item)&&r.status==='to check'));
  const table=gateTable(lesson([cover,certify(aimsSlide())]));
  const blocked=table.find(r=>/Certified template awaiting/.test(r.message));
  assert.ok(blocked.blocks&&/Record projection review/.test(blocked.resolve));
  assert.equal(explainIssue('info','Auditorium: Manual acceptance required: …').blocks,false);
});
