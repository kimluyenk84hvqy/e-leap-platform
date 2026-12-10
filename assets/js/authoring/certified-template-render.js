/* Fixed HTML renderers for certified template families.
 * Data is always escaped. Student mode never exposes keys.
 */
import {CERTIFIED_TEMPLATES,TEMPLATE_TOKENS,validateCertifiedTemplate} from './certified-templates.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeMedia=s=>/^https:\/\/[^\s"'<>]+$/i.test(String(s||''))||/^(?:\/(?!\/)|\.\.?\/)[^\s"'<>]+$/.test(String(s||''))?String(s):'';
const photo=(src,alt,editor)=>{
 const url=safeMedia(src);
 return url?'<img class="cert-photo" loading="lazy" src="'+esc(url)+'" alt="'+esc(alt)+'">':
   '<div class="cert-photo-missing">'+(editor?'<button type="button" class="cert-photo-choose" data-certified-image-jump title="Locate the image source field">+ Add a real photo</button>':'')+'</div>';
};
const blank=x=>esc(x||'');
export function renderCertifiedVisual(s,role,qIndex=0,revealed=false,response=''){
 const data=s.certifiedTemplate||{},v=data.values||{},family=data.family,editor=['teacher','admin'].includes(role),canReveal=['teacher','admin','presentation'].includes(role);
 let inner='';
 if(family==='cover'){
  inner='<div class="cert-cover-layout"><div class="cert-cover-identity">'+
   '<div class="cert-institution">'+blank(v.institution)+'</div>'+
   '<div class="cert-faculty">'+blank(v.faculty)+'</div>'+
   '<div class="cert-cover-content"><div class="cert-unit">'+blank(v.unit)+'</div><h1>'+blank(v.topic)+'</h1><p>'+blank(v.course)+'</p>'+'</div>'+(v.lecturer?'<div class="cert-lecturer">'+blank(v.lecturer)+'</div>':'')+'</div>'+
   '<div class="cert-cover-photo">'+photo(v.imageSrc,v.imageAlt||v.topic,editor)+(v.caption?'<span class="cert-cover-caption">'+blank(v.caption)+'</span>':'')+'</div></div>';
 }else if(family==='aims'){
  const group=(label,key,n)=>'<section class="cert-aim-card"><span class="cert-aim-number">'+n+'</span><h2>'+label+'</h2><ol><li>'+blank(v[key+'1'])+'</li><li>'+blank(v[key+'2'])+'</li></ol></section>';
  inner='<div class="cert-aims-head">Aims of the lesson</div><div class="cert-aims-grid">'+
   group('KNOWLEDGE','knowledge','01')+group('SKILLS','skills','02')+group('ATTITUDES','attitudes','03')+'</div>';
 }else if(family==='opener'){
  const i=Math.max(0,Math.min(2,Number(qIndex)||0)),show=revealed&&canReveal;
  const cover=data.variant==='mystery-reveal'?'<div class="cert-mystery-tiles stage-'+i+'"><span></span><span></span><span></span><span></span></div>':data.variant==='hot-seat'&&!show&&i<2?'<div class="cert-hotseat-cover">Describe it without naming it!</div>':'';
  const image='<div class="cert-opener-photo">'+photo(v.imageSrc,v.imageAlt||v.target,editor)+cover+'</div>';
  const task='<div class="cert-opener-task"><div class="cert-task-label">ACTIVITY '+blank(v.activityNumber)+'</div>'+
   '<p class="cert-instruction">'+blank(v.instruction)+'</p>'+
   '<div class="cert-question-counter">QUESTION '+(i+1)+' / 3</div>'+
   '<div class="cert-question">'+blank(v['q'+(i+1)])+'</div>'+
   '<label class="cert-answer-label">Your answer <textarea data-certified-response rows="2" placeholder="Type or discuss your answer...">'+blank(response)+'</textarea></label>'+
   (show?'<div class="cert-revealed-key">'+blank(v['a'+(i+1)])+'</div>':'')+
   '<div class="cert-opener-actions"><div class="cert-step-buttons">'+[0,1,2].map(x=>
      '<button type="button" data-certified-question="'+x+'" class="'+(x===i?'active':'')+'">'+(x+1)+'</button>').join('')+'</div>'+
    '<button type="button" data-certified-reset>Reset</button>'+ (canReveal?'<button type="button" data-certified-reveal>'+(show?'Hide answer':'Show answer')+'</button>':'')+'</div>'+
   (show&&i===2?'<div class="cert-target"><strong>'+blank(v.target)+'</strong><span>'+blank(v.concept)+'</span></div>':'')+'</div>';
  inner='<div class="cert-opener-grid">'+(data.variant==='hot-seat'?task+image:image+task)+'</div>';
 }
 const issues=validateCertifiedTemplate(data);
 const typography={
  '--cert-identity':TEMPLATE_TOKENS.coverIdentityPx+'px','--cert-faculty':TEMPLATE_TOKENS.coverFacultyPx+'px',
  '--cert-cover-unit':TEMPLATE_TOKENS.coverUnitPx+'px','--cert-cover-topic':TEMPLATE_TOKENS.coverTopicPx+'px',
  '--cert-cover-course':TEMPLATE_TOKENS.coverCoursePx+'px','--cert-aims-title':TEMPLATE_TOKENS.aimsTitlePx+'px',
  '--cert-aims-category':TEMPLATE_TOKENS.aimsCategoryPx+'px','--cert-aims-body':TEMPLATE_TOKENS.aimsBodyPx+'px',
  '--cert-opener-task':TEMPLATE_TOKENS.openerTaskPx+'px','--cert-opener-instruction':TEMPLATE_TOKENS.instructionPx+'px',
  '--cert-opener-question':TEMPLATE_TOKENS.openerQuestionPx+'px','--cert-opener-target':TEMPLATE_TOKENS.openerTargetPx+'px'
 };
 const typeStyle=Object.entries(typography).map(([name,value])=>name+':'+value).join(';');
 return '<div class="canvas-wrap certified-wrap"><section class="lesson-canvas certified-canvas certified-'+esc(family)+' design-'+esc(data.variant)+'" style="'+esc(typeStyle)+'">'+inner+'</section>'+
  (editor&&issues.length?'<div class="cert-editor-warning">'+issues.length+' slot checks incomplete. Finish Template Slots before Publish.</div>':'')+'</div>';
}
export function renderCertifiedEditor(s){
 const data=s.certifiedTemplate;
 if(!data)return '';
 const spec=CERTIFIED_TEMPLATES[data.family];if(!spec)return '';
 const options=spec.variants.map(v=>'<button class="cert-variant-choice '+(data.variant===v.id?'active':'')+
  '" type="button" data-certified-variant="'+esc(v.id)+'"><b>'+esc(v.label)+'</b><small>'+esc(v.description)+'</small></button>').join('');
 const fields=Object.entries(spec.slots).map(([key,def])=>{
  const value=blank(data.values?.[key]);
  return '<div class="studio-field"><label>'+esc(def.label)+(spec.required.includes(key)?' *':'')+'</label>'+
   (def.kind==='textarea'?'<textarea data-certified-slot="'+key+'" maxlength="'+def.limit+'">'+value+'</textarea>':
    '<input type="text" data-certified-slot="'+key+'" maxlength="'+def.limit+'" value="'+value+'">')+'</div>';
 }).join('');
 const issues=validateCertifiedTemplate(data);
 const originalSource=(s.blocks||[]).map((b,i)=>{
  const details=String(b.content?.text||b.activity?.prompt||b.content?.src||'').trim();
  return details?'<p><strong>'+esc(b.type||'block')+' '+(i+1)+'</strong>: '+esc(details.slice(0,500))+'</p>':'';
 }).filter(Boolean).join('');
 const sourcePanel=data.sourceReview?.required?'<details class="cert-original-source"><summary>Review original source blocks before approval</summary>'+originalSource+'</details>':'';
 return '<section class="property-section certified-props"><h3>'+esc(spec.label)+'</h3>'+
  '<p class="helper">Design preview only. Verify the source text and images; activity submissions are not connected to Live Class yet.</p>'+
  '<div class="cert-variant-picker">'+options+'</div>'+(data.mappingNotes?.length?'<div class="helper cert-mapping-notes" data-cert-mapping-notes><b>Mapped from the original slide.</b> Check each slot against the original aims below.<ul>'+data.mappingNotes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul></div>':'')+'<h4>Template Slots</h4>'+fields+
  sourcePanel+
  (data.sourceReview?.required?'<button type="button" class="studio-btn" data-certify-review-source>Confirm source activity mapping</button><p class="helper">Check original textbook content and all learner-facing slots before confirming.</p>':'')+
  '<p class="helper">'+(issues.length?esc(issues.join(' · ')):'Certified slot checks passed.')+'</p></section>';
}

/* Imported lessons keep a plain "lesson-cover" screen made of text and image blocks. This builds
 * certified cover data from those blocks (nothing is invented) so the cover is drawn with the
 * Auditorium Split design. Returns null when the screen is not such a cover. */
export const COVER_STYLES=[
 {id:'auditorium-split',label:'Two columns',hint:'Dark-green panel with text, photo on the right'},
 {id:'photo-hero',label:'Text on photo',hint:'Photo fills the slide, title over a dark-green overlay'},
 {id:'framed-gallery',label:'Framed photo',hint:'Green header and a framed photograph'},
 {id:'split-editorial',label:'Editorial split',hint:'Left identity panel, large photograph on the right'}
];
export const PART_COVER_STYLES=[
 {id:'photo-left',label:'Text on photo',hint:'Photo fills the slide, text on the left'},
 {id:'photo-bottom',label:'Text at the bottom',hint:'Photo fills the slide, text along the bottom'},
 {id:'split',label:'Photo right',hint:'Green panel with text, photo on the right'}
];
export function coverDataFromBlocks(screen,lesson={}){
 if(!screen||screen.templateId!=='lesson-cover'||screen.certifiedTemplate)return null;
 const blocks=screen.blocks||[];
 const text=role=>blocks.find(b=>b.type==='text'&&b.content?.role===role)?.content?.text||'';
 const img=blocks.find(b=>b.type==='image');
 const topic=text('display')||screen.title||'';
 if(!topic)return null;
 return {family:'cover',variant:COVER_STYLES.some(x=>x.id===screen.coverStyle)?screen.coverStyle:'auditorium-split',values:{
  institution:text('institution'),faculty:text('faculty'),unit:text('eyebrow'),topic,
  course:text('course')||lesson.courseLabel||'',lecturer:text('lecturer')||lesson.lecturer||'',
  caption:text('body'),imageSrc:img?.content?.src||'',imageAlt:img?.content?.alt||topic}};
}

/* Part cover (3a, 3b, 2C ...): full-bleed bright photo, green label chip, big white bold title, short subtitle.
 * Built from the plain "section-divider" screen blocks; returns null when the screen is not one. */
export function renderPartCover(screen,role='presentation'){
 if(!screen||screen.templateId!=='section-divider')return null;
 const blocks=screen.blocks||[];
 const text=r=>blocks.find(b=>b.type==='text'&&b.content?.role===r)?.content?.text||'';
 const img=blocks.find(b=>b.type==='image');
 const title=text('display')||screen.title||'';
 if(!title)return null;
 const url=safeMedia(img?.content?.src);
 const editor=['teacher','admin'].includes(role);
 return '<div class="canvas-wrap certified-wrap"><section class="lesson-canvas certified-canvas part-cover part-cover--'+(PART_COVER_STYLES.some(x=>x.id===screen.coverStyle)?screen.coverStyle:'photo-left')+'">'+
  (url?'<img class="part-cover-photo" src="'+esc(url)+'" alt="'+esc(img?.content?.alt||title)+'">':'<div class="part-cover-photo part-cover-missing">'+(editor?'Add a bright, licensed photo':'')+'</div>')+
  '<div class="part-cover-shade"></div><div class="part-cover-text">'+
  (text('eyebrow')?'<span class="part-cover-chip">'+blank(text('eyebrow'))+'</span>':'')+
  '<h1>'+blank(title)+'</h1>'+(text('body')?'<p>'+blank(text('body'))+'</p>':'')+'</div></section></div>';
}
