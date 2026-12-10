import {TYPE_SCALE} from './type-scale.js';
/* E-LEAP Studio certified template foundation v1.
 * Slots, fixed design, interaction rules, answer policies and quality contract.
 * No textbook content is silently invented. Variants retain the same data.
 */
const field=(label,kind='text',limit=200)=>({label,kind,limit});
export const CERTIFIED_TEMPLATES={
 cover:{
  label:'Institutional Cover',templateId:'lesson-cover',
  variants:[
   {id:'auditorium-split',label:'Auditorium Split',description:'Deep-green identity panel (left) and framed photograph with caption (right); the U4.1 / U4.2 Auditorium reference'},
   {id:'photo-hero',label:'Photo Hero',description:'Full-bleed real photograph with dark-green title overlay'},
   {id:'split-editorial',label:'Split Editorial',description:'Left identity panel, right large licensed photograph'},
   {id:'framed-gallery',label:'Framed Gallery',description:'Deep-green institutional header and framed real photograph'}
  ],
  slots:{
   institution:field('Institution', 'text',100),faculty:field('Faculty','text',100),
   unit:field('Unit number','text',65),topic:field('Official unit / lesson title','text',120),
   course:field('Course / level','text',100),lecturer:field('Lecturer (optional)','text',100),caption:field('Photo caption (optional)','text',120),imageSrc:field('Real photograph URL / licensed path','asset',800),imageAlt:field('Image description for accessibility','text',180)
  },
  required:['institution','faculty','unit','topic','imageSrc'],
  behaviors:['No invented activity title','Preserve official topic wording','Image is sourced separately, never a textbook page scan']
 },
 aims:{
  label:'Learning Aims · Bloom',templateId:'lesson-aims',
  variants:[
   {id:'three-cards',label:'Three Cards',description:'Knowledge · Skills · Attitudes in three fixed boxes'},
   {id:'three-pillars',label:'Three Pillars',description:'Three tall columns with numbered measurable outcomes'},
   {id:'three-horizontal',label:'Three Horizontal Bands',description:'Knowledge · Skills · Attitudes in three full-width horizontal boxes'}
  ],
  slots:{
   knowledge1:field('Knowledge 1 · Bloom verb','textarea',200),knowledge2:field('Knowledge 2 · Bloom verb','textarea',200),
   skills1:field('Skills 1 · observable performance','textarea',200),skills2:field('Skills 2 · observable performance','textarea',200),
   attitudes1:field('Attitudes 1 · observable disposition','textarea',200),attitudes2:field('Attitudes 2 · observable disposition','textarea',200)
  },
  required:['knowledge1','knowledge2','skills1','skills2','attitudes1','attitudes2'],
  behaviors:['Exactly two outcomes per domain','All outcomes begin with an observable Bloom-style action verb']
 },
 opener:{
  label:'Opener · Elicitation',templateId:'lead-in',
  variants:[
   {id:'picture-elicitation',label:'Picture Elicitation',description:'Large real-world photo → staged guiding questions → answer reveal'},
   {id:'mystery-reveal',label:'Mystery Reveal',description:'Photo with four reveal panels → prediction → target concept'},
   {id:'hot-seat',label:'Hot Seat',description:'One learner guesses from classmates’ clues, with target word reveal'}
  ],
  slots:{
   activityNumber:field('Textbook activity no.','text',30),
   instruction:field('Learner instruction (not a question)','textarea',220),
   imageSrc:field('Real photo URL / path','asset',800),imageAlt:field('Image description for accessibility','text',180),
   q1:field('Guiding question 1','textarea',220),a1:field('Answer 1','textarea',220),
   q2:field('Guiding question 2','textarea',220),a2:field('Answer 2','textarea',220),
   q3:field('Guiding question 3','textarea',220),a3:field('Answer 3','textarea',220),
   target:field('Key word / concept','text',75),
   concept:field('Short learner-friendly explanation','textarea',320)
  },
  required:['activityNumber','instruction','imageSrc','q1','a1','q2','a2','q3','a3','target','concept'],
  behaviors:['Instructions and questions have distinct fixed zones','Show answer available to Teacher/Admin/Presentation only','Target concept revealed after scaffolding questions']
 }
};
export const TEMPLATE_TOKENS=Object.freeze({
 font:"Poppins, Arial, sans-serif",green:"#154B36",greenDeep:"#0B3328",paper:"#F7FBF8",
 ink:"#142F27",lime:"#C8ED79",danger:"#C63D36",
 titlePx:52,instructionPx:TYPE_SCALE.roles.instruction.px,questionPx:TYPE_SCALE.roles.question.px,bodyPx:TYPE_SCALE.roles.passage.px,answerPx:TYPE_SCALE.roles.key.px,
 coverIdentityPx:26,coverFacultyPx:24,coverUnitPx:29,coverTopicPx:66,coverCoursePx:27,
 aimsTitlePx:48,aimsCategoryPx:32,aimsBodyPx:27,
 openerTaskPx:23,openerQuestionPx:TYPE_SCALE.roles.question.px,openerTargetPx:32
});
const clone=x=>JSON.parse(JSON.stringify(x));
const isReal=s=>typeof s==='string'&&!!s.trim();
const srcBad=/\b(?:textbook|life_page|book_page|page_scan)[_-]?\d{1,4}\.(?:png|jpe?g|webp)(?:$|[?#])/i;
const instructionQuestion=/\?/;

const MEDIA_SOURCE=/^(?:https:\/\/[^\s"'<>]+|\.\.?\/[^\s"'<>]+|\/(?!\/)[^\s"'<>]+)$/i;
const STUDIO_PRIVATE_IMAGE=/^\/api\/studio-media\?document=1&open=[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ASSET_IMAGE_EXT=/\.(?:png|jpe?g|webp|avif)(?:[?#].*)?$/i;
const VAGUE_GOAL=/^(?:identify|describe|explain|apply|use|interpret|demonstrate|collaborate|discuss|reflect|evaluate|analyse|analyze)\s+(?:something|anything|the lesson|the topic|the material|things|it)\b/i;
const placeholder=/\b(?:lorem ipsum|your text here|insert|add an image|test image|example\.com|example\.org|placeholder)\b/i;
export const isSupportedImageSource=src=>MEDIA_SOURCE.test(String(src||'').trim())&&!srcBad.test(src)&&!placeholder.test(src);

// Bloom verbs plus observable language-skill performances used in ELT outcomes
// (scan, skim, match, complete, order, paraphrase, pronounce, write, speak…).
const bloom=/^(define|identify|describe|explain|compare|classify|recognize|recognise|apply|use|interpret|analyse|analyze|evaluate|construct|formulate|demonstrate|produce|present|collaborate|participate|justify|support|share|reflect|respond|respect|contribute|show|select|distinguish|summarize|summarise|organize|organise|discuss|list|name|recall|state|form|scan|skim|match|complete|order|sequence|categorise|categorize|paraphrase|predict|infer|locate|find|read|listen|write|speak|say|ask|answer|give|talk|pronounce|spell|transform|rewrite|correct|express|exchange|negotiate|role-play|value|appreciate|cooperate|work)\b/i;
export function makeCertifiedTemplate(family){
 const spec=CERTIFIED_TEMPLATES[family];if(!spec)return null;
 const values=Object.fromEntries(Object.keys(spec.slots).map(k=>[k,'']));
 if(family==='cover'){values.institution='VIETNAM MILITARY MEDICAL UNIVERSITY';values.faculty='FACULTY OF FOREIGN LANGUAGES';}
 return {family,variant:spec.variants[0].id,values,mediaCheck:null};
}
export function certifiedVariantOptions(family){return CERTIFIED_TEMPLATES[family]?.variants||[];}
export function changeCertifiedVariant(data,nextVariant){
 const s=CERTIFIED_TEMPLATES[data?.family];if(!s||!s.variants.some(v=>v.id===nextVariant))return null;
 return {...clone(data),variant:nextVariant};
}
export const certifiedLayoutSignature=data=>JSON.stringify({family:data?.family,variant:data?.variant,values:data?.values});
export const certifiedSourceSignature=blocks=>JSON.stringify(blocks||[]);
export function validateCertifiedTemplate(data,{draft=false,sourceBlocks=null}={}){
 const spec=CERTIFIED_TEMPLATES[data?.family];if(!spec)return ['Unsupported certified template family.'];
 const v=data.values||{},issues=[];
 if(!spec.variants.some(x=>x.id===data.variant))issues.push('Unknown design variant.');
 for(const [key,slot] of Object.entries(spec.slots)){
  const value=String(v[key]??'');
  if(!draft&&spec.required.includes(key)&&!isReal(value))issues.push(slot.label+' is required.');
  if(value.length>slot.limit)issues.push(slot.label+' exceeds '+slot.limit+' characters.');
 }
 if(isReal(v.imageSrc)&&!isSupportedImageSource(v.imageSrc))issues.push('Image source must be an approved HTTPS URL or a relative image path; full-page scans and placeholders are blocked.');
 if(isReal(v.imageSrc)&&!/^https:\/\//i.test(v.imageSrc)&&!STUDIO_PRIVATE_IMAGE.test(v.imageSrc)&&ASSET_IMAGE_EXT.test(v.imageSrc)===false)issues.push('Local image path must end in PNG, JPEG, WebP, or AVIF.');
 if(isReal(v.imageSrc)&&!isReal(v.imageAlt))issues.push('Image alt description is required.');
 if(isReal(v.imageSrc)&&(!data.mediaCheck||data.mediaCheck.src!==v.imageSrc||data.mediaCheck.loaded!==true))issues.push('Image has not been loaded and verified in Studio Preview.');
 if(data.family==='aims')for(const key of Object.keys(spec.slots)){
  if(isReal(v[key])&&!bloom.test(v[key].trim()))issues.push(key+': start with an observable action verb (Bloom).');
  if(isReal(v[key])&&VAGUE_GOAL.test(v[key].trim()))issues.push(key+': specify the concrete learning content or performance.');
 }
 if(!draft&&(!data.layoutReview||data.layoutReview.signature!==certifiedLayoutSignature(data)||data.layoutReview.passed!==true))issues.push('Slide layout has not passed 16:9 overflow check for the selected design and current content.');
 if(data.sourceReview?.required===true&&(!data.sourceReview.approved||data.sourceReview.contentSignature!==JSON.stringify(v)||!data.sourceReview.sourceSignature||(sourceBlocks!==null&&data.sourceReview.sourceSignature!==certifiedSourceSignature(sourceBlocks))))issues.push('Converted source changed or needs review and sign-off after mapping to certified slots.');
 if(data.family==='aims'){
  const complete=Object.values(spec.slots).length===6&&Object.keys(spec.slots).every(k=>isReal(v[k]));
  if(complete&&new Set(Object.keys(spec.slots).map(k=>String(v[k]).trim().toLowerCase())).size<6)issues.push('All six aims must be distinct and specific.');
 }
 if(data.family==='opener'){
  if(instructionQuestion.test(v.instruction||''))issues.push('Separate the instruction from questions; use dedicated question slots.');
  for(const i of [1,2,3])if(isReal(v['q'+i])&&!v['q'+i].trim().endsWith('?'))issues.push('Question '+i+' needs a question mark.');
 }
 return issues;
}
export function getCertifiedTemplate(screen){return screen?.certifiedTemplate||null;}
export function applyCertifiedTemplate(screen,data){
 if(!data||!CERTIFIED_TEMPLATES[data.family])return {ok:false,error:'Unknown template.'};
 const next=clone(screen);
 next.certifiedTemplate=clone(data);
 if(screen.certifiedTemplate?.family===data.family){
  next.templateId=CERTIFIED_TEMPLATES[data.family].templateId;
  next.layout=data.family==='cover'?'hero':data.family==='aims'?'three-cards':'media-left';
  return {ok:true,screen:next};
 }
 const hasSource=(next.blocks||[]).some(b=>String(b.content?.text||b.content?.src||b.activity?.prompt||'').trim());
 next.certifiedTemplate.sourceReview=hasSource?{required:true,approved:false,contentSignature:''}:{required:false,approved:true,contentSignature:''};
 next.templateId=CERTIFIED_TEMPLATES[data.family].templateId;
 next.layout=data.family==='cover'?'hero':data.family==='aims'?'three-cards':'media-left';
 // Legacy blocks remain in the editor as preserved source; certified projection
 // uses only the designated slots to prevent doubled learner content.
 return {ok:true,screen:next};
}
export function draftSourceFromScreen(screen,family){
 const data=makeCertifiedTemplate(family);if(!data)return null;
 const blocks=screen?.blocks||[];
 const role=r=>blocks.find(b=>b.type==='text'&&b.content?.role===r)?.content?.text||'';
 const image=blocks.find(b=>b.type==='image')?.content?.src||'';
 if(family==='cover'){
  data.values.unit=role('eyebrow')||screen?.stage||'';
  data.values.topic=role('display')||screen?.title||'';
  data.values.course=screen?.courseLabel||'';
  data.values.imageSrc=image;
 }
 if(family==='opener'){
  data.values.instruction=screen?.instruction||'';
  data.values.imageSrc=image;
  data.values.activityNumber=screen?.activityNumber||'';
 }
 if(family==='aims'){
  // Only explicitly tagged outcome slots can be transferred without guessing
  // whether a sentence belongs to Knowledge, Skills, or Attitudes.
  for(const key of ['knowledge1','knowledge2','skills1','skills2','attitudes1','attitudes2']){
   const found=blocks.find(b=>b.content?.aimSlot===key);
   if(found)data.values[key]=found.content?.text||'';
  }
  // Slides written as labelled sections ("Knowledge" / "Skills" / "Attitude(s)" headings or
  // "Knowledge: …" lines) map deterministically. A domain is filled only when it has exactly
  // two outcomes; otherwise its slots stay empty with a note, so nothing is guessed or dropped.
  const untagged=!blocks.some(b=>b.content?.aimSlot);
  if(untagged){
   const parsed=parseAimsSections(blocks);
   data.mappingNotes=parsed.notes;
   for(const domain of ['knowledge','skills','attitudes']){
    const items=parsed.domains[domain];
    if(items.length===2){data.values[domain+'1']=items[0];data.values[domain+'2']=items[1];}
   }
  }
 }
 return data;
}

// A heading on its own line, or followed by ':' '·' '-' — never a sentence such as 'Knowledge of …'.
const DOMAIN=/^\s*(?:\d+[.)]\s*)?(knowledge|skills?|attitudes?)\s*(?:$|[:·\-–—]\s*(.*)$)/i;
const domainKey=word=>/^k/i.test(word)?'knowledge':/^s/i.test(word)?'skills':'attitudes';
const BULLET=/^\s*(?:[•\-–—*▪◦]|\d+[.)])\s*/;
/* Reads Knowledge · Skills · Attitude sections from a slide's text blocks, in order. */
export function parseAimsSections(blocks=[]){
 const domains={knowledge:[],skills:[],attitudes:[]},notes=[];let current=null,lead=0;
 const lines=(blocks||[]).filter(b=>b?.type==='text'&&b.audience!=='teacher'&&b.audience!=='internal')
  .flatMap(b=>String(b.content?.text||'').split(/\n+/));
 for(const raw of lines){
  const line=raw.replace(/\s+/g,' ').trim();if(!line)continue;
  const m=DOMAIN.exec(line);
  if(m){current=domainKey(m[1]);const rest=String(m[2]||'').replace(BULLET,'').trim();if(rest)domains[current].push(rest);continue;}
  if(!current){lead++;continue;} // title / "By the end of the lesson…" lines before the first domain
  domains[current].push(line.replace(BULLET,'').trim());
 }
 for(const [domain,items] of Object.entries(domains)){
  if(items.length!==2)notes.push(domain+': found '+items.length+' outcome'+(items.length===1?'':'s')+' (template needs exactly 2) — fill or edit these two slots by hand.');
 }
 if(!Object.values(domains).some(x=>x.length))notes.splice(0,notes.length,'No Knowledge / Skills / Attitude headings found; fill the six slots from the original aims.');
 return {domains,notes,leadLines:lead};
}
