import {isObjectiveActivity,isSupportedActivity} from '../activities/activity-registry.js';
import {E_LEAP_LAYOUTS} from '../authoring/layout-registry.js';
import {isContentBlock} from '../authoring/content-block-registry.js';
import {validateVisualContracts} from '../authoring/visual-template-contracts.js';
import {learnerBlockReady} from '../authoring/learner-preview-policy.js';
import {validateCertifiedTemplate} from '../authoring/certified-templates.js';
import {certifiedGroupStatus} from '../authoring/certification-gates.js';
import {methodTemplateIssues} from '../authoring/method-template-builder.js';
import {functionalSlideIssues} from '../authoring/functional-slide-library.js';
import {layoutIssues} from '../authoring/visual-layout-editor.js';

const hasAnswer=(a,t)=>{if(['mcq','multi-select','true-false','listening','video-question'].includes(t))return (a.answerKey||[]).length>0;if(t==='fill')return (a.items||[]).every(x=>(x.answers||[]).length);if(t==='matching')return (a.pairs||[]).length>0;if(t==='ordering')return (a.answerKey||[]).length>0;if(t==='categorising')return (a.items||[]).every(x=>x.category);return true};
/* Is this open response marked? Explicit setting wins; otherwise writing/speaking are marked,
 * discussion is marked only when it carries points. Poll, reveal, flashcards: never. */
export function openResponseGraded(block){
  const a=block?.activity||{};
  if(a.assessment==='graded')return true;
  if(a.assessment==='ungraded')return false;
  if(['writing','speaking-record'].includes(block?.type))return true;
  if(block?.type==='discussion')return Number(a.points||0)>0;
  return false;
}
const pushDup=(issues,seen,id,where)=>{if(!id)return;if(seen.has(id))issues.push(['error',`${where}: duplicate id ${id}`]);else seen.add(id)};

export function auditLesson(lesson={}){
  const issues=[],seen=new Set();
  if(!String(lesson.title||'').trim())issues.push(['error','Lesson title is missing']);
  if(!lesson.deliveryPolicy?.id)issues.push(['warn','Delivery policy is not explicit; Practice defaults will be used.']);
  pushDup(issues,seen,lesson.id,'Lesson');
  const cover=(lesson.screens||[])[0];
  if(!cover||cover.templateId!=='lesson-cover')issues.push(['error','Slide 1 must use the official Lesson Cover template']);
  else{
    const coverText=cover.certifiedTemplate?Object.values(cover.certifiedTemplate.values||{}).join(' | '):(cover.blocks||[]).map(b=>b.content?.text||'').join(' | ');
    if(!coverText.includes('VIETNAM MILITARY MEDICAL UNIVERSITY'))issues.push(['error','Lesson Cover: VMMU institution line is missing']);
    if(!coverText.includes('FACULTY OF FOREIGN LANGUAGES'))issues.push(['error','Lesson Cover: Faculty of Foreign Languages line is missing']);
  }
  if((lesson.theme?.fontFamily||'')!=='Poppins')issues.push(['warn','Template Contract: Poppins is the default lesson font']);
  (lesson.screens||[]).forEach((s,si)=>{
    const sw=`Slide ${si+1}`;pushDup(issues,seen,s.id,sw);
    if(s.sourceReviewDraft)issues.push(['error',`${sw}: unverified source review draft cannot be published; teacher must verify original content and convert it to an approved activity.`]);
    for(const message of layoutIssues(s))issues.push(['error',`${sw}: ${message}`]);
    if(s.visualLayout&&Object.keys(s.visualLayout.regions||{}).length)issues.push(['error',`${sw}: Custom visual layout requires interactive projection QA before Publish; review only.`]);
    if(!s.certifiedTemplate&&!String(s.title||'').trim())issues.push(['error',`${sw}: missing title`]);
    if(s.functionalDraft){for(const message of functionalSlideIssues(s))issues.push(['error',`${sw}: ${message}`]);return;}
    if(s.methodDraft){for(const message of methodTemplateIssues(s))issues.push(['error',`${sw}: ${message}`]);return;}
    if(s.certifiedTemplate){for(const message of validateCertifiedTemplate(s.certifiedTemplate,{sourceBlocks:s.blocks}))issues.push(['error',`${sw}: ${message}`]);if(certifiedGroupStatus(s)!=='PASSED')issues.push(['error',`${sw}: Certified template awaiting full visual, runtime and source QA. Preview only; Publish blocked.`]);}
    if(!E_LEAP_LAYOUTS[s.layout||'standard'])issues.push(['error',`${sw}: unsupported layout ${s.layout}`]);
    if(!(s.blocks||[]).length&&!s.certifiedTemplate)issues.push(['warn',`${sw}: no content blocks`]);
    if(s.certifiedTemplate)return;
    (s.blocks||[]).forEach((b,bi)=>{
      const where=`${sw}, block ${bi+1}`;pushDup(issues,seen,b.id,where);
      const content=isContentBlock(b.type),activity=isSupportedActivity(b.type);
      if(!content&&!activity)issues.push(['error',`${where}: unsupported block/activity type ${b.type||'(missing)'}`]);
      if(b.type==='image'&&!String(b.content?.alt||'').trim())issues.push(['warn',`${where}: image missing alt text`]);
      if(['image','audio','video'].includes(b.type)){
        if(!String(b.content?.src||'').trim()&&!b.content?.assetId)issues.push(['error',`${where}: ${b.type} source missing`]);
        if(String(b.content?.src||'').trim()&&!b.content?.assetId)issues.push(['info',`${where}: legacy path is supported, but new lessons should use a Media Asset ID`]);
      }
      if(['audio','video'].includes(b.type)&&!String(b.content?.transcript||b.content?.caption||'').trim())issues.push(['info',`${where}: consider transcript/caption for accessibility`]);
      if(!learnerBlockReady(b)&&b.audience!=='internal'&&b.audience!=='teacher')issues.push(['error',`${where}: incomplete or placeholder content cannot be published`]);
      if(b.activity){
        const a=b.activity;pushDup(issues,seen,a.id,`${where} activity`);
        if(!String(a.prompt||'').trim())issues.push(['error',`${where}: activity prompt missing`]);
        if(isObjectiveActivity(b.type)&&b.type!=='poll'&&!hasAnswer(a,b.type))issues.push(['error',`${where}: correct answer missing`]);
        if(isObjectiveActivity(b.type)&&Number(a.points||0)<=0)issues.push(['error',`${where}: objective activity points must be greater than 0`]);
        // Rubric only for responses that are actually marked: writing and speaking are marked
        // unless set 'ungraded'; an open discussion is not marked unless set 'graded' or given points.
        if(['writing','discussion','speaking-record'].includes(b.type)&&!String(a.rubric||'').trim()&&openResponseGraded(b))
          issues.push(['warn',`${where}: marked open response needs rubric/criteria (or set Assessment to "Not graded")`]);
        if(['listening','video-question'].includes(b.type)){
          if(!a.media?.assetId&&!String(a.media?.src||'').trim())issues.push(['error',`${where}: activity media source missing`]);
          if(String(a.media?.src||'').trim()&&!a.media?.assetId)issues.push(['info',`${where}: use Media Asset ID for new interactive media`]);
        }
      }
    });
  });
  if(lesson.deliveryPolicy?.id==='mock'){
    (lesson.screens||[]).forEach((s,si)=>(s.blocks||[]).forEach((b,bi)=>{if(b.activity?.policy?.studentReveal===true)issues.push(['error',`Slide ${si+1}, block ${bi+1}: Mock Test cannot reveal answers during attempt`]);}));
  }
  issues.push(...validateVisualContracts(lesson));
  return issues;
}
