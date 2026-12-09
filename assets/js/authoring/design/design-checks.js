/* Automatic design checks. Every check is a pure function of lesson.design; no AI, no network.
 * Result: {code,severity:'error'|'warn',gate:1|2|3,stage,message}. 'error' blocks the gate at
 * `gate` (and publishing); 'warn' is shown to the person who approves. */
import {ACTIVITY_PARTS,BIG_FOUR,FORBIDDEN_VERBS,INSTRUCTION_VERBS,OBSERVABLE_VERBS,OUTCOME_DOMAINS,REVIEW_QUESTIONS,
  hasText,num,words} from './design-schema.js';

const issue=(code,severity,gate,stage,message)=>({code,severity,gate,stage,message});
const acts=d=>Array.isArray(d.activities)?d.activities:[];
const main=d=>acts(d).filter(a=>!a.kind||a.kind==='main');
const lc=s=>String(s||'').toLowerCase();
const tokens=s=>lc(s).replace(/[^a-z0-9'\s-]/g,' ').split(/\s+/).filter(Boolean);
const label=a=>a.id||a.title||'(no id)';
const shortened=(d,stage)=>d.shortened&&d.shortened[stage]&&hasText(d.shortened[stage].reason)&&d.shortened[stage].approved===true;

/* Stage 1 ------------------------------------------------------------------ */
export function checkAnalysis(d){
  const out=[],inv=d.analysis&&d.analysis.inventory||[];
  if(!inv.length)out.push(issue('A0','error',1,1,'Analysis: the exercise inventory is empty.'));
  inv.forEach(e=>{
    const miss=['id','skill','page'].filter(k=>!hasText(String(e[k]??'')));
    if(miss.length)out.push(issue('A1','error',1,1,`Analysis: exercise ${e.id||'?'} lacks ${miss.join(', ')}.`));
    if(e.skill==='listening'&&!hasText(String(e.track??'')))out.push(issue('A1','warn',1,1,`Analysis: listening exercise ${e.id} has no track number.`));
  });
  return out;
}
/* Stage 2 ------------------------------------------------------------------ */
export function checkOutcomes(d){
  const out=[],los=Array.isArray(d.outcomes)?d.outcomes:[];
  if(!los.length)return [issue('O0','error',1,2,'Outcomes: no learning outcome defined.')];
  los.forEach(lo=>{
    const first=lc(words(lo.text)[0]||'').replace(/[^a-z-]/g,'');
    if(FORBIDDEN_VERBS.includes(first)||FORBIDDEN_VERBS.some(v=>lc(lo.text).startsWith(v+' ')))
      out.push(issue('O1','error',1,2,`Outcome ${lo.id}: "${first}" is not observable. Use a verb such as identify, explain, complete, write.`));
    else if(!OBSERVABLE_VERBS.includes(first))out.push(issue('O1','warn',1,2,`Outcome ${lo.id}: "${first}" is not on the observable-verb list; check it.`));
    if(!hasText(lo.criteria))out.push(issue('O2','error',1,2,`Outcome ${lo.id}: no success criteria (how will you see it is achieved?).`));
    if(!OUTCOME_DOMAINS.includes(lo.domain))out.push(issue('O3','error',1,2,`Outcome ${lo.id}: domain must be K, S or A.`));
  });
  OUTCOME_DOMAINS.filter(k=>!los.some(l=>l.domain===k)).forEach(k=>out.push(issue('O3','error',1,2,`Outcomes: no ${k} outcome (Knowledge, Skills, Attitude).`)));
  return out;
}
/* Stage 3 ------------------------------------------------------------------ */
export function checkMethods(d){
  const out=[],ms=Array.isArray(d.methods)?d.methods:[];
  if(!ms.length)return [issue('M0','error',1,3,'Methodology: no method chosen.')];
  ms.forEach(m=>{
    ['content','method','organisation'].filter(k=>!hasText(m[k])).forEach(k=>out.push(issue('M1','error',1,3,`Methodology: "${m.content||'?'}" lacks ${k}.`)));
    if(!hasText(m.reason))out.push(issue('M2','error',1,3,`Methodology: "${m.content||'?'}" has no reason for the choice.`));
  });
  return out;
}
/* Stage 4 ------------------------------------------------------------------ */
export function checkMasterPlan(d){
  const out=[],as=acts(d),inv=d.analysis&&d.analysis.inventory||[];
  const cfg=d.config,target=num(cfg&&cfg.totalMinutes);
  if(!cfg||!(target>0))out.push(issue('P7','error',1,3,'Design config: set the lesson length (config.totalMinutes) from the lesson plan.'));
  if(!as.length)return [...out,issue('P0','error',2,4,'Master Plan: no activities.')];
  as.forEach(a=>{
    const miss=ACTIVITY_PARTS.filter(k=>k==='minutes'?!(num(a.minutes)>0):!hasText(a[k]));
    if(miss.length)out.push(issue('P1','error',2,4,`Activity ${label(a)} lacks ${miss.join(', ')}.`));
  });
  const total=as.reduce((s,a)=>s+num(a.minutes),0),dev=target>0?Math.abs(total-target)/target:0;
  if(target>0&&dev>0.10)out.push(issue('P2','error',2,4,`Master Plan: activities total ${total} min, target ${target} min (off by ${Math.round(dev*100)}%).`));
  else if(target>0&&dev>0.05)out.push(issue('P2','warn',2,4,`Master Plan: activities total ${total} min, target ${target} min.`));
  const covered=new Set();as.forEach(a=>(a.bookRefs||[]).forEach(r=>covered.add(r)));
  inv.filter(e=>!e.skipReason&&!covered.has(e.id)).forEach(e=>out.push(issue('P3','error',2,4,`Exercise ${e.id} is not assigned to any activity (or give it a skipReason).`)));
  as.filter(a=>a.addition).forEach(a=>out.push(issue('P3','warn',2,4,`Activity ${label(a)} is an addition beyond the book; confirm it.`)));
  (d.outcomes||[]).forEach(lo=>{
    const mine=as.filter(a=>(a.outcomes||[]).includes(lo.id));
    if(!mine.length)out.push(issue('P4','error',2,4,`Outcome ${lo.id} has no activity.`));
    else if(!mine.some(a=>hasText(a.assessment)))out.push(issue('P4','error',2,4,`Outcome ${lo.id} has no assessment.`));
  });
  const skills=new Set(main(d).map(a=>a.skill));
  BIG_FOUR.filter(s=>skills.has(s)).forEach(s=>{
    const ph=new Set(main(d).filter(a=>a.skill===s).map(a=>a.phase));
    ['pre','while','post'].filter(p=>!ph.has(p)).forEach(p=>out.push(issue('P5','error',2,4,`Skill ${s}: missing ${p}- stage.`)));
  });
  const pp=cfg&&cfg.prePost||{};
  if(pp.required===true){
    const pre=as.find(a=>a.kind==='pretest'),post=as.find(a=>a.kind==='posttest');
    if(!pre)out.push(issue('P6','error',2,4,'Master Plan: this lesson requires a Pre-test (config.prePost) but has none.'));
    else if(pp.preMinutes&&num(pre.minutes)!==num(pp.preMinutes))out.push(issue('P6','warn',2,4,`Pre-test is ${pre.minutes} min; the lesson config says ${pp.preMinutes}.`));
    if(!post)out.push(issue('P6','error',2,4,'Master Plan: this lesson requires a Post-test (config.prePost) but has none.'));
    else if(pp.postMinutes&&num(post.minutes)!==num(pp.postMinutes))out.push(issue('P6','warn',2,4,`Post-test is ${post.minutes} min; the lesson config says ${pp.postMinutes}.`));
    if(pp.source==='research'&&!hasText(pp.approvedDesignRef))out.push(issue('P6','error',2,4,'Pre/post-test comes from a research design: record its approval reference (config.prePost.approvedDesignRef).'));
  }
  (cfg&&cfg.requiredKinds||[]).filter(k=>!as.some(a=>a.kind===k)).forEach(k=>out.push(issue('P6','error',2,4,`Master Plan: no ${k} activity (required by the lesson config).`)));
  return out;
}
/* Stage 5: language guidance, model answers, keys, instructions ---------------- */
export function checkContent(d,opts={}){
  const out=[],wordList=opts.knownWords?new Set(opts.knownWords.map(lc)):null;
  main(d).forEach(a=>{
    const x=a.detail||{},g=x.languageGuidance||{},pats=g.patterns||[],vocab=g.vocab||[],id=label(a);
    if(!(pats.length||vocab.length))out.push(issue('C1','error',2,5,`Activity ${id}: no language guidance (sentence patterns / vocabulary).`));
    if(!hasText(x.modelAnswer))out.push(issue('C2','error',2,5,`Activity ${id}: no model answer.`));
    else{
      const items=[...pats,...vocab].map(s=>lc(s).replace(/\.\.\.|…|[_]{2,}|\[[^\]]*\]|\([^)]*\)/g,' ').trim()).filter(Boolean);
      const model=lc(x.modelAnswer),hit=items.filter(s=>s.split(/\s+/).filter(w=>w.length>2).some(w=>model.includes(w))&&
        (s.split(/\s+/).length<=2?model.includes(s):s.split(/\s+/).filter(w=>w.length>2&&model.includes(w)).length>=Math.min(2,s.split(/\s+/).length))).length;
      if(items.length&&hit<Math.min(2,items.length))out.push(issue('C2','warn',2,5,`Activity ${id}: the model answer uses ${hit} of the supplied patterns/words (aim for 2+).`));
    }
    const ins=String(x.instruction||'').trim(),n=words(ins).length,v=lc(words(ins)[0]||'').replace(/[^a-z-]/g,'');
    if(!ins)out.push(issue('C6','error',2,5,`Activity ${id}: no student instruction.`));
    else{
      if(n>35)out.push(issue('C6','warn',2,5,`Activity ${id}: instruction is ${n} words; keep it to 1-2 short sentences.`));
      if(!INSTRUCTION_VERBS.includes(v))out.push(issue('C6','warn',2,5,`Activity ${id}: instruction should start with an action verb (e.g. Work, Match, Complete).`));
    }
    (x.keys||[]).forEach((k,i)=>{
      if(!hasText(k.source))out.push(issue('C3','error',3,5,`Activity ${id} key ${k.item??i+1}: no source for the answer.`));
      else if(/pending|chờ|chua|unconfirmed|inferred|suy/i.test(k.source))out.push(issue('C3','error',3,5,`Activity ${id} key ${k.item??i+1}: answer not confirmed by the teacher yet (${k.source}).`));
      if(k.evidence&&hasText(opts.sourceText&&opts.sourceText[a.id])&&!lc(opts.sourceText[a.id]).includes(lc(k.evidence)))
        out.push(issue('C4','error',2,5,`Activity ${id} key ${k.item??i+1}: the evidence is not found in the source text.`));
    });
    if(a.skill==='grammar'&&!(x.ccq||[]).length)out.push(issue('C5','error',2,5,`Activity ${id}: grammar needs concept-checking questions (CCQ).`));
    if(wordList)(g.vocab||[]).forEach(w=>{const t=tokens(w);if(t.length&&!t.every(k=>wordList.has(k)))out.push(issue('C7','warn',2,5,`Activity ${id}: "${w}" is not in this or the previous units' word lists.`));});
  });
  return out;
}
/* Stage 6 ------------------------------------------------------------------ */
export function checkMaterials(d){
  const out=[],ws=(d.materials&&d.materials.worksheets)||[],bad=/\b(answer|key|evidence|why|đáp án)\s*[:=]/i;
  ws.forEach(w=>{if(bad.test(String(w.text||'')))out.push(issue('L1','error',2,6,`Worksheet for ${w.activityId||'?'} contains an answer, evidence or explanation.`));});
  const A=d.assessment||{},pre=A.pre||{},post=A.post||{};
  const same=(a,b)=>JSON.stringify([...(a||[])].sort())===JSON.stringify([...(b||[])].sort());
  if(d.config&&d.config.prePost&&d.config.prePost.required===true&&(!same(pre.skills,post.skills)||num(pre.items)!==num(post.items)))out.push(issue('L2','warn',2,6,'Pre-test and Post-test differ in skills or item count; they should be equivalent.'));
  const rub=new Set((A.rubrics||[]).map(r=>r.activityId));
  acts(d).filter(a=>['speaking','writing'].includes(a.skill)&&a.phase==='post'&&!rub.has(a.id)).forEach(a=>out.push(issue('L3','error',2,6,`Activity ${label(a)}: speaking/writing task has no rubric.`)));
  return out;
}
/* Stage 7 ------------------------------------------------------------------ */
export function checkReview(d){
  const ans=(d.review&&d.review.answers)||{},out=[];
  REVIEW_QUESTIONS.filter(q=>!ans[q]||typeof ans[q].ok!=='boolean').forEach(q=>out.push(issue('R2','error',2,7,`Review: question ${q.slice(1)} is not answered.`)));
  REVIEW_QUESTIONS.filter(q=>ans[q]&&ans[q].ok===false).forEach(q=>out.push(issue('R1','error',2,7,`Review: question ${q.slice(1)} is marked "not yet": ${ans[q].note||'no note'}.`)));
  return out;
}
/* Stages 8-10 ---------------------------------------------------------------- */
export function checkStoryboard(d){
  const out=[],sb=Array.isArray(d.storyboard)?d.storyboard:[];
  if(shortened(d,8))return out;
  acts(d).forEach(a=>{if(!sb.some(s=>s.activityId===a.id))out.push(issue('S1','error',3,8,`Storyboard: activity ${label(a)} has no slide.`));});
  sb.forEach(s=>{
    (s.visuals||[]).filter(v=>!hasText(v.source)||!hasText(v.licence)).forEach(v=>out.push(issue('S2','error',3,8,`Storyboard ${s.id||s.activityId}: image "${v.name||'?'}" lacks source or licence.`)));
    if(!(s.reveal||[]).length&&s.interactive)out.push(issue('S3','error',3,8,`Storyboard ${s.id||s.activityId}: interactive slide has no reveal sequence.`));
  });
  return out;
}
export function checkQa(d){
  const q=(d.qa&&d.qa.checks)||[],out=[];
  ['buttons','speaker-notes','dry-run'].filter(k=>!q.some(c=>c.id===k&&c.ok===true)).forEach(k=>out.push(issue('Q1','error',3,10,`QA: "${k}" not recorded as passed.`)));
  return out;
}
export function designIssues(d,opts={}){
  return [...checkAnalysis(d),...checkOutcomes(d),...checkMethods(d),...checkMasterPlan(d),...checkContent(d,opts),...checkMaterials(d),
    ...checkReview(d),...checkStoryboard(d),...checkQa(d)];
}
