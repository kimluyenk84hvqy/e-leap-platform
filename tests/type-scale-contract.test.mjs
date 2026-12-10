import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {TYPE_SCALE,typeScaleValue,typeScalePx} from '../assets/js/authoring/type-scale.js';
import {AUDITORIUM} from '../assets/js/authoring/auditorium-quality.js';
import {COMBO_TYPOGRAPHY} from '../assets/js/authoring/combo-typography.js';
import {TEMPLATE_TOKENS} from '../assets/js/authoring/certified-templates.js';
import {renderInteractivePreview} from '../assets/js/authoring/interactive-preview.js';

const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const ROLES=['instruction','question','passage','option','key','evidence'];

test('Approved projection sizes are the reference and scale with slide width',()=>{
  assert.deepEqual(ROLES.map(r=>TYPE_SCALE.roles[r].px),[40,40,40,40,40,36]); // LIFE standard (chị chốt 09/12): learning text >=30, main content 38-46
  assert.equal(TYPE_SCALE.referenceSlideWidth,1896);
  assert.equal(typeScalePx('instruction',1896),40);
  assert.equal(Math.round(typeScalePx('passage',1342)*10)/10,28.3);
  assert.equal(typeScalePx('question',500),TYPE_SCALE.minPx,'floor on very small canvases');
});

test('The stylesheet implements exactly the shared scale',async()=>{
  const css=await read('assets/css/eleap-type-scale.css');
  for(const role of ROLES){
    const m=css.match(new RegExp(`--eleap-type-${role}:([^;]+);`));
    assert.ok(m,role);
    assert.equal(m[1].trim(),typeScaleValue(role),role);
    assert.match(css,new RegExp(`--eleap-lh-${role}:${TYPE_SCALE.roles[role].lineHeight};`),role+' line height');
  }
  assert.match(css,/\.lesson-canvas\{\s*container-type:inline-size;/);
});

test('Studio, Presentation and Courses load the scale after every template stylesheet',async()=>{
  const html=await read('studio/index.html');
  const sheets=[...html.matchAll(/href="\.\.\/assets\/css\/([^"?]+)/g)].map(m=>m[1]);
  assert.equal(sheets.at(-1),'eleap-type-scale.css');
});

test('Every content-role rule in the template stylesheets uses the shared tokens',async()=>{
  const files=['studio.css','studio-template-contracts.css','studio-certified-templates.css','studio-template-gallery.css','studio-resource-assembly.css'];
  const role=/(canvas-instruction|cert-instruction|rs-phase-instruction|method-slot\[data-method-slot="instruction"\]|activity-prompt|cert-question(?!-counter)|rs-question-text|rs-prompt-list p|data-slot="passage"\] \.studio-text-role|aud-reading-source|aud-language-card \.studio-text-role|template-reading-task \.studio-text-role\.role-body|role-answer|cert-revealed-key|local-preview-key|rs-answer|data-method-slot="answerKey"|studio-evidence-note|local-preview-evidence|local-preview-why|rs-why|rs-evidence-label|data-method-slot="evidence"|rs-cross-choices button)/;
  const offenders=[];
  for(const f of files){
    const css=(await read('assets/css/'+f)).replace(/\/\*[\s\S]*?\*\//g,'');
    for(const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
      const sel=m[1].trim(),size=m[2].match(/font-size\s*:\s*([^;}]+)/)?.[1];
      if(!size||!role.test(sel))continue;
      if(/option-demo|role-body/.test(sel)&&/role-answer|cert-revealed-key/.test(sel)===false&&/,/.test(sel))continue; // mixed rules, overridden in eleap-type-scale.css
      if(/cert-target strong/.test(sel))continue; // target word, not a key
      if(!/var\(--eleap-type-/.test(size))offenders.push(f+': '+sel.slice(0,90)+' → '+size);
    }
  }
  assert.deepEqual(offenders,[]);
});

test('Older type tables read role sizes from the shared scale',()=>{
  assert.deepEqual([AUDITORIUM.instruction,AUDITORIUM.body,AUDITORIUM.reading,AUDITORIUM.key,AUDITORIUM.why],[40,40,40,40,36]);
  const z=COMBO_TYPOGRAPHY.zones;
  assert.deepEqual([z.instruction.px,z.question.px,z.passage.px,z.option.px,z.key.px,z.evidence.px,z.why.px],[40,40,40,40,40,36,36]);
  assert.deepEqual([TEMPLATE_TOKENS.instructionPx,TEMPLATE_TOKENS.questionPx,TEMPLATE_TOKENS.bodyPx,TEMPLATE_TOKENS.answerPx,TEMPLATE_TOKENS.openerQuestionPx],[40,40,40,40,40]);
});

test('Single-answer choices are visible on the slide; sorting tasks keep one selector per row',()=>{
  const mcq={id:'b1',type:'mcq',activity:{prompt:'Pick one',options:[{id:'A',label:'Alpha'},{id:'B',label:'Beta'}],answerKey:['A']}};
  const html=renderInteractivePreview(mcq,'presentation');
  assert.equal((html.match(/type="radio"/g)||[]).length,2);
  assert.match(html,/class="local-preview-option"/);
  assert.doesNotMatch(html,/<select/);
  const sort={id:'b2',type:'categorising',activity:{prompt:'Sort',categories:['A','B'],items:[{id:'1',text:'x',category:'A'}]}};
  assert.match(renderInteractivePreview(sort,'presentation'),/<select/);
});

test('Courses learner view marks each content role and shows choices',async()=>{
  const js=await read('assets/js/authoring/course-learner-view.js');
  for(const c of ['eleap-role-instruction','eleap-role-question','eleap-role-passage','eleap-role-option','course-learner-canvas'])assert.ok(js.includes(c),c);
  assert.ok(js.includes("input.type='radio'"));
  assert.ok(js.includes("row.display!=='choices'"),'sorting tasks keep a selector');
});

test('Courses projection marks which rows show choices, by activity type',async()=>{
  const {projectCourseLesson}=await import('../server/authoring/course-learner.js');
  const act=(type,activity)=>({id:type,type,activity:{prompt:'P',...activity}});
  const lesson={title:'T',lessonNumber:'U1.1',screens:[{title:'S',instruction:'',blocks:[
    act('mcq',{options:[{id:'A',label:'a'},{id:'B',label:'b'}],answerKey:['A']}),
    act('true-false',{options:[{id:'T',label:'True'},{id:'F',label:'False'}],answerKey:['T']}),
    act('multi-select',{options:[{id:'A',label:'a'},{id:'B',label:'b'}],answerKey:['A']}),
    act('matching',{pairs:[{id:'1',left:'x',right:'y'},{id:'2',left:'p',right:'q'}]}),
    act('ordering',{items:[{id:'a',text:'A'},{id:'b',text:'B'}],answerKey:['a','b']}),
    act('categorising',{categories:['A','B'],items:[{id:'1',text:'x',category:'A'}]})]}]};
  const rows=Object.fromEntries(projectCourseLesson(lesson,'objective-first-b2-u01-l01').screens[0].blocks
    .filter(b=>b.type==='activity').map(b=>[b.id,b.rows.map(r=>r.display??(r.multi?'checkboxes':'text'))]));
  assert.deepEqual(rows,{mcq:['choices'],'true-false':['choices'],'multi-select':['checkboxes'],
    matching:['select','select'],ordering:['select','select'],categorising:['select']});
});

test('Studio editor keeps a readable hierarchy on narrow slides',async()=>{
  const css=await read('assets/css/eleap-type-scale.css');
  const block=css.match(/\.studio-shell:not\(\.studio-presentation\) \.lesson-canvas:not\(\.course-learner-canvas\)\{([^}]+)\}/)[1];
  const floor=r=>+block.match(new RegExp(`--eleap-type-${r}:clamp\\((\\d+)px`))[1];
  assert.ok(floor('instruction')>floor('question')&&floor('question')>floor('passage'));
  assert.ok(floor('passage')>=13);
});

test('B2 U4.1 uses the shared scale: no lesson-wide or window-based text size',async()=>{
  const js=await read('assets/js/authoring-studio.js');
  assert.ok(!js.includes('--b2-reading-size'));
  const b2=[...js.matchAll(/\.b2-u41-polish[^{\n]*\{[^}\n]*font-size:([^;}]+)/g)].map(m=>m[0]);
  assert.ok(b2.every(r=>!/vw/.test(r)),b2.join('\n'));
  assert.ok(b2.some(r=>r.includes('b2-focus-source')&&r.includes('--eleap-type-passage')));
});
