/* Teacher review checklist for one lesson draft: what a person must verify before publishing,
 * slide by slide. It never marks anything verified on its own: an item is 'recorded' only when
 * the draft carries the evidence (a recorded review with its signature), otherwise 'to check'.
 * Also explains each Quality Gate message: what triggers it, whether it blocks, how to resolve.
 */
import {lessonGateIssues} from './publish-readiness.js';
import {openResponseGraded} from './quality-gate.js';
import {isObjectiveActivity} from '../activities/activity-registry.js';
import {evaluateCertifiedGates,certifiedGroupStatus} from '../authoring/certification-gates.js';

const visible=b=>!['teacher','internal'].includes(b?.audience);
const text=v=>typeof v==='string'?v.trim():'';
const short=(v,n=90)=>{const s=text(v).replace(/\s+/g,' ');return s.length>n?s.slice(0,n-1)+'…':s;};

/* Message -> [trigger, how to resolve]. Order matters: first match wins. */
const EXPLAIN=[
  [/Manual acceptance required/,'Always shown for every lesson (reminder, never blocks)','Do the acceptance pass: all reveal states at 1920×1080, roles, photos, Evidence & Why'],
  [/Delivery policy is not explicit/,'Lesson has no explicit delivery policy','Optional: choose Practice / Assessment in Lesson properties'],
  [/specialised renderer requires its own projection review/,'Certified/special slide (reminder)','Covered by the slide\'s Template QA projection review'],
  [/Certified template awaiting full visual, runtime and source QA/,'Certified template slide whose Template QA is not PASSED (a row is fail or pending)','Open the slide → Template QA: fix failed rows; "Approve source mapping" if shown; then "Record projection review" after checking 1920×1080 and 1366×768'],
  [/is required\.$/,'Certified template slot empty','Fill the slot from the original lesson'],
  [/start with an observable action verb/,'Aims slot does not begin with an accepted Bloom verb','Rephrase starting with an observable verb (identify, describe, use, scan, match, respect…)'],
  [/specify the concrete learning content/,'Aims slot is vague ("describe the topic")','Name the concrete content or performance'],
  [/All six aims must be distinct/,'Two Aims slots are identical','Make each outcome distinct'],
  [/source needs review|Review original activities/i,'Slide was converted to a certified template from existing content; mapping not approved yet','Compare slots with the original blocks, then "Approve source mapping"'],
  [/16:9 overflow check/,'Layout check not run or failed for the current design/content','Open the slide in the canvas; shorten text or choose another design if it overflows'],
  [/Image has not been loaded and verified/,'Template image not loaded in Studio Preview since its last change','Open the slide so the image loads; fix the path if it fails'],
  [/Slide 1 must use the official Lesson Cover/,'First slide is not the Lesson Cover template','Use the Lesson Cover template on slide 1'],
  [/VMMU institution line|Faculty of Foreign Languages line/,'Cover is missing the institution/faculty line','Restore the line on the cover'],
  [/correct answer missing/,'Objective activity without an answer key','Set the answer key from the original source'],
  [/points must be greater than 0/,'Objective activity has 0 points','Set points ≥ 1'],
  [/activity prompt missing/,'Activity without a prompt','Write the learner prompt'],
  [/incomplete or placeholder content/,'Learner-visible block still has placeholder text or missing fields','Complete or remove the block'],
  [/source missing/,'Media block without file','Attach the media asset or remove the block'],
  [/no learner-facing content/,'Slide shows nothing to learners','Add content or mark the slide as teacher-only'],
  [/empty learner step/,'A combo step has no learner block','Assign a block to the step or remove the step'],
  [/missing title/,'Slide without title','Add a slide title'],
  [/duplicate id/,'Two items share an id (often after copy/paste)','Duplicate the block again or re-create it'],
  [/Custom visual layout requires interactive projection QA/,'Slide uses custom layout regions','Reset to a standard layout'],
  [/teacher review|teacher approval/i,'AI-assisted/AI-generated draft without the recorded teacher review','Complete the AI review panel and approve'],
  [/rubric\/criteria/,'Marked open response (writing/speaking, or discussion set to graded/with points) without criteria','Add criteria, or set Assessment to "Not graded" if it is not marked'],
  [/Evidence & Why|quotation not found|per-question Evidence/,'Reading item without matching Evidence & Why in the same step','Check quote and reason against the passage'],
  [/image missing alt text/,'Image without description','Add alt text'],
  [/confirm actual photo, intact crop, source rights/,'Every learner image','Verify the photo, crop, source and right to use'],
  [/confirm learner-facing instructions/,'Activity slide without an instruction line','Add who / does what / produces what'],
  [/Course label|Course Library|Course Profile|course/i,'Course identity of the draft does not match its destination','Open the draft from its Courses lesson'],
];
export function explainIssue(severity,message){
  const hit=EXPLAIN.find(([re])=>re.test(message));
  return {blocks:severity==='error',trigger:hit?.[1]||'See message',resolve:hit?.[2]||'Fix as described in the message'};
}
const slideOf=message=>{const m=/Slide (\d+)/.exec(message);return m?Number(m[1]):null;};

export function gateTable(lesson){
  return lessonGateIssues(lesson).map(([severity,message])=>({
    slide:slideOf(message),severity,message,...explainIssue(severity,message)}));
}

export function lessonReviewChecklist(lesson={}){
  const rows=[];
  const add=(slide,kind,item,check,recorded=null)=>rows.push({slide,kind,item,check,status:recorded?'recorded':'to check',evidence:recorded||''});
  (lesson.screens||[]).forEach((s,i)=>{
    const n=i+1,data=s.certifiedTemplate;
    if(data){
      const gates=evaluateCertifiedGates(s);
      const src=gates.find(g=>g.id==='source'),proj=gates.find(g=>g.id==='projection');
      if(data.sourceReview?.required)add(n,'template','Certified '+data.family+' slots vs original blocks','Every original aim/item represented, wording faithful',src?.status==='pass'?'Source mapping approved (signature matches)':null);
      add(n,'template','Certified '+data.family+' at projector size','1920×1080 and 1366×768: readable, nothing clipped',proj?.status==='pass'?proj.note:null);
      if(data.values?.imageSrc)add(n,'image',short(data.values.imageAlt||data.values.imageSrc),'Real photo, source and right to use, crop',data.rightsReview?.approved===true?'Rights recorded: '+short(data.rightsReview.source,60):null);
      add(n,'template','Template QA status','Must read PASSED before publish',certifiedGroupStatus(s)==='PASSED'?'PASSED':null);
    }
    for(const b of (s.blocks||[]).filter(visible)){
      if(data)break; // certified slides project only their slots
      const c=b.content||{},a=b.activity||{};
      if(b.type==='image')add(n,'image',short(c.alt||c.assetId||c.src),'Real photo, source and right to use, crop, alt text',c.rightsReview?.approved===true?'Rights recorded: '+short(c.rightsReview.source,60):null);
      if(['audio','video'].includes(b.type))add(n,'media',short(c.caption||c.assetId||c.src),'Source and right to use; transcript/caption',null);
      if(!b.activity)continue;
      const label=b.type+' · '+short(a.prompt,70);
      if(isObjectiveActivity(b.type)&&b.type!=='poll'){
        add(n,'answer',label,'Answer key matches the original source',null);
        const items=Object.keys(a.evidenceByItem||{});
        if(items.length)add(n,'evidence',label,'Evidence quote is in the passage and Why explains it ('+items.length+' item'+(items.length>1?'s':'')+')',null);
        add(n,'interaction',label,'Student: answer → Check → score; Reset; Submit reaches Responses',null);
      }else if(['writing','discussion','speaking-record'].includes(b.type)){
        add(n,'rubric',label,openResponseGraded(b)?(text(a.rubric)?'Criteria fit the aims and the task':'Add criteria (marked response)'):'Not graded: no rubric needed; confirm this is intended',null);
        add(n,'interaction',label,'Student: write/record → Submit reaches Responses',null);
      }else add(n,'interaction',label,'Works for Student and in Presentation',null);
    }
  });
  return rows;
}
