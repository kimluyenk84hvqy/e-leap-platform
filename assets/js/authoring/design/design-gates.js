/* Gate records: {approved,signature,by:{role,userId},at}. Changing anything a gate covers changes the
 * signature, so the approval silently becomes "needs re-approval" (nothing is deleted). */
import {GATE_IDS,GATE_STAGE,STAGES,usesFramework,designOf} from './design-schema.js';
import {designIssues} from './design-checks.js';
const SECTIONS={1:['config','analysis','outcomes','methods'],2:['config','analysis','outcomes','methods','activities','materials','assessment','review'],
  3:['config','analysis','outcomes','methods','activities','materials','assessment','review','storyboard','qa']};
function stable(v){return Array.isArray(v)?`[${v.map(stable).join(',')}]`:v&&typeof v==='object'?`{${Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')}}`:JSON.stringify(v);}
export function hash(s){let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677);}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (4294967296*(2097151&h2)+(h1>>>0)).toString(16).padStart(14,'0');}
export const gateSignature=(d,gate)=>hash(stable(SECTIONS[gate].map(k=>d[k]??null)));
export function gateStatus(d,gate){
  const rec=d.gates&&d.gates[gate],issues=designIssues(d).filter(i=>i.severity==='error'&&i.gate<=gate);
  if(rec&&rec.approved===true){
    if(rec.signature!==gateSignature(d,gate))return {state:'needs-review',issues};
    return {state:'approved',issues};
  }
  return {state:issues.length?'blocked':'ready',issues};
}
/* Only Admin approves in the first phase; delegation to Teachers is configured later. */
export function approveGate(d,gate,actor,{allowedRoles=['admin'],now=()=>new Date().toISOString()}={}){
  if(!GATE_IDS.includes(gate))throw new Error('unknown gate');
  if(!actor||!allowedRoles.includes(actor.role))throw new Error('this role cannot approve this gate');
  for(let g=1;g<gate;g++)if(gateStatus(d,g).state!=='approved')throw new Error(`gate ${g} must be approved first`);
  const st=gateStatus(d,gate);
  if(st.state==='blocked')throw new Error(`gate ${gate} has ${st.issues.length} blocking issue(s)`);
  d.gates={...(d.gates||{}),[gate]:{approved:true,signature:gateSignature(d,gate),by:{role:actor.role,userId:actor.userId},at:now()}};
  return d.gates[gate];
}
export const stageStatuses=d=>STAGES.map(s=>({...s,errors:designIssues(d).filter(i=>i.stage===s.n&&i.severity==='error').length}));
/* Publish gate: framework lessons need design present, all three gates approved and current. */
export function designGateIssues(lesson){
  if(!usesFramework(lesson))return [];
  const d=designOf(lesson);
  if(!d)return [['error','Design: this lesson uses the design framework but has no design data.']];
  const out=[];
  designIssues(d).forEach(i=>out.push([i.severity,`Design ${i.code}: ${i.message}`]));
  GATE_IDS.forEach(g=>{const s=gateStatus(d,g).state;
    if(s==='needs-review')out.push(['error',`Design: gate ${g} (up to stage ${GATE_STAGE[g]}) changed after approval and needs re-approval.`]);
    else if(s!=='approved')out.push(['error',`Design: gate ${g} (up to stage ${GATE_STAGE[g]}) is not approved.`]);});
  return out;
}
