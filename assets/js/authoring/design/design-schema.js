/* Lesson Design (framework v1): pedagogy first, slides after.
 * lesson.design is optional. Only lessons with lesson.framework===true are held to it, so every
 * lesson published before the framework keeps opening, editing and publishing as before.
 * Pure data helpers: no network, no AI, same result in Studio and on the server. */
export const DESIGN_SCHEMA='eleap-lesson-design-v1';
export const STAGES=[
  {n:1,id:'analysis',label:'Lesson Analysis'},{n:2,id:'outcomes',label:'Learning Outcomes'},
  {n:3,id:'methods',label:'Methodology'},{n:4,id:'masterPlan',label:'Pedagogical Master Plan'},
  {n:5,id:'content',label:'Detailed Content'},{n:6,id:'materials',label:'Materials & Assessment'},
  {n:7,id:'review',label:'Pedagogical Review'},{n:8,id:'storyboard',label:'Storyboard'},
  {n:9,id:'slides',label:'Slides'},{n:10,id:'qa',label:'Quality Assurance'}];
/* Gate k covers the stages up to and including GATE_STAGE[k]. */
export const GATE_STAGE={1:3,2:7,3:10};
export const GATE_IDS=[1,2,3];
export const ACTIVITY_PARTS=['objective','content','method','procedure','interaction','output','assessment','minutes'];
export const REVIEW_QUESTIONS=['q1','q2','q3','q4','q5','q6','q7','q8','q9'];
export const SKILLS=['reading','listening','speaking','writing','vocabulary','grammar','pronunciation','integrated'];
export const BIG_FOUR=['reading','listening','speaking','writing'];
export const OUTCOME_DOMAINS=['K','S','A'];
/* Lesson profiles give the DEFAULTS copied into design.config when a design is created. The lesson's own
 * design.config is what the checks read, so a 45-minute period, a 180-minute double period or a longer
 * lesson each carry their own time and pre/post-test setting. Pre/post-tests are required only when
 * the lesson (or its approved research design) says so. */
export const PROFILES={
  'bg-180':{label:'Double period (BG) 180 min',totalMinutes:180,prePost:{required:true,preMinutes:3,postMinutes:2,source:'lesson'},requiredKinds:['aims','homework']},
  'period-45':{label:'Single period 45 min',totalMinutes:45,prePost:{required:false,preMinutes:3,postMinutes:2,source:'lesson'},requiredKinds:[]},
  'period-90':{label:'Period 90 min',totalMinutes:90,prePost:{required:false,preMinutes:3,postMinutes:2,source:'lesson'},requiredKinds:[]},
  'custom':{label:'Custom',totalMinutes:0,prePost:{required:false,preMinutes:3,postMinutes:2,source:'lesson'},requiredKinds:[]}};
export const configFor=(profile,over={})=>{const p=PROFILES[profile]||PROFILES.custom;
  return {profile:PROFILES[profile]?profile:'custom',totalMinutes:p.totalMinutes,prePost:{...p.prePost},requiredKinds:[...p.requiredKinds],...over};};
export const FORBIDDEN_VERBS=['understand','learn','know','master','improve','appreciate','be aware of','be familiar with'];
/* Observable verbs (Bloom). Wording of an outcome must start with one of these. */
export const OBSERVABLE_VERBS=['identify','list','name','recall','recognise','recognize','match','select','label','define','state',
  'describe','explain','summarise','summarize','paraphrase','classify','compare','contrast','infer','predict','give','report',
  'use','apply','complete','ask','answer','write','say','pronounce','demonstrate','solve','role-play','produce','respond','take','make',
  'analyse','analyze','distinguish','organise','organize','examine','deduce','justify','evaluate','argue','choose','recommend','assess','decide',
  'design','create','compose','plan','present','propose','develop','tell','discuss','read','listen','locate','find','notice','reflect'];
export const INSTRUCTION_VERBS=['work','match','complete','listen','discuss','read','write','look','choose','circle','underline','tick','answer','ask',
  'tell','say','talk','compare','check','find','put','number','order','fill','decide','think','role-play','practise','practice','use','make','act',
  'share','report','agree','copy','repeat','study','mark','correct','rewrite','describe','explain','plan','prepare','present','try','spot','tap','click','drag','sort','group','predict','imagine','list'];
const clean=v=>typeof v==='string'?v.trim():'';
export const hasText=v=>clean(v).length>0;
export const words=v=>clean(v).split(/\s+/).filter(Boolean);
export const num=v=>Number.isFinite(Number(v))?Number(v):0;
export function newDesign(course='',profile='bg-180',over={}){
  return {schema:DESIGN_SCHEMA,course,config:configFor(profile,over),
    analysis:{inventory:[],vocabulary:[],structures:[],difficulties:[],notes:''},
    outcomes:[],methods:[],activities:[],
    materials:{worksheets:[],languageBank:[],answerBank:true},
    assessment:{pre:{skills:[],items:0},post:{skills:[],items:0},rubrics:[]},
    review:{answers:{}},storyboard:[],qa:{checks:[]},
    gates:{},shortened:{}};
}
/* Lessons are held to the framework only when marked as new. */
export const usesFramework=lesson=>!!lesson&&lesson.framework===true;
export const designOf=lesson=>lesson&&lesson.design&&typeof lesson.design==='object'?lesson.design:null;
