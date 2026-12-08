/* E-LEAP content management policy — one source for the server API and the Courses UI.
 * The server enforces it; the UI only uses it to hide actions that would be refused.
 *
 * Who may do what:
 *  - Admin: every action on every non-protected shell and every resource.
 *  - Teacher (Studio editor grant): only inside an area they teach
 *      textbook / ESP course -> an active class of that course;
 *      Advanced Skills / Skills Lab (open libraries) -> any active class.
 *    Add under a shell in scope. Rename, Move, Reorder, Hide, Archive, Publish and
 *    resource status changes only on what the same teacher created.
 *    Publishing a shell also needs a publish grant (same grants as lesson publishing).
 *  - Student / Guest: read only.
 */
import {COURSE_PROFILES} from '../authoring/course-profile-registry.js';
import {SLOT} from '../authoring/destination-catalog.js';

export const PROTECTED_IDS=new Set(['e-leap-root','courses','coursebooks','esp-courses','skills-lab','assignments','mock-tests','progress','advanced-skills']);
export const OPEN_LIBRARIES=new Set(['advanced-skills','skills-lab']);
export const SHELL_STATUSES=new Set(['draft','published','hidden','archived']);
export const RESOURCE_STATUSES=new Set(['draft','published','hidden','archived']);

/* Allowed child types (mirror of the governance child map, restricted to teaching content). */
export const CHILD_TYPES=Object.freeze({
  course:['unit'],unit:['lesson'],lesson:['module'],module:['module','lesson'],
  skill:['core-module','practice-module'],'core-module':['teaching-topic'],'practice-module':['practice-topic'],
  'teaching-topic':['lesson'],'practice-topic':['lesson']
});

const profileRoots=new Map(COURSE_PROFILES.filter(p=>p.shellId&&p.availability==='active').map(p=>[p.shellId,p]));

export function indexShells(shells){return new Map(shells.map(s=>[s.id,s]));}

/* The teaching area a shell belongs to: nearest ancestor (or self) that is a Course Profile root. */
export function areaOf(byId,id){
  for(let cur=byId.get(id),guard=0;cur&&guard<12;cur=byId.get(cur.parentId),guard++){
    const profile=profileRoots.get(cur.id);
    if(profile){
      const courseId=profile.kind==='skill-area'?profile.area:profile.id;
      return {root:cur.id,profile,courseId,open:OPEN_LIBRARIES.has(courseId)};
    }
  }
  return null;
}

export function isSlotLesson(shell){return shell?.type==='lesson'&&SLOT.test(String(shell.id||''));}

function grants(actor){return new Set(actor?.permissions||[]);}
export function canPublishArea(actor,area){
  if(actor?.role==='admin')return true;
  const g=grants(actor);
  return actor?.role==='teacher'&&area&&(g.has('studio:publish:all')||(area.open&&g.has('studio:publish:skills'))||
    (area.courseId==='objective-first-b2'&&g.has('studio:publish:b2')));
}
/* actor: {role,userId,permissions[],classCourses[],hasActiveClass} */
export function teachesArea(actor,area){
  if(actor?.role==='admin')return true;
  if(actor?.role!=='teacher'||!area||!grants(actor).has('studio:edit'))return false;
  return area.open?actor.hasActiveClass===true:(actor.classCourses||[]).includes(area.courseId);
}
const deny=(code,error)=>({ok:false,code,error});
const OK={ok:true};

/* op: add | rename | move | reorder | status | resource-add | resource-status */
export function decide(actor,op,{byId,shell=null,parent=null,target=null,type=null,status=null,resource=null}={}){
  if(!['admin','teacher'].includes(actor?.role))return deny('FORBIDDEN','Teacher or Admin sign-in is required.');
  const admin=actor.role==='admin';
  const own=x=>admin||(x?.custom===true&&String(x?.ownerUserId||'')===String(actor.userId));
  if(op==='add'){
    if(!parent||parent.status==='archived')return deny('NOT_FOUND','Parent shell not found.');
    const allowed=CHILD_TYPES[parent.type];
    if(!allowed||!allowed.includes(type))return deny('BAD_TYPE','This item cannot be added here.');
    if(!admin&&isSlotLesson(parent))return deny('BAD_TYPE','Sub-shells inside a Studio lesson are Admin-only.');
    const area=areaOf(byId,parent.id);
    if(!area)return deny(admin?'NO_AREA':'WRONG_AREA','This part of E-LEAP is not a teaching area.');
    if(!teachesArea(actor,area))return deny('WRONG_CLASS','You need an active class in '+area.profile.label+' to edit it.');
    if(area.profile.progression!=='shell-tree'&&['unit','lesson'].includes(type))
      return deny('BAD_TYPE','Textbook units and lessons follow the official progression.');
    return OK;
  }
  if(op==='resource-add'||op==='resource-status'){
    const holder=op==='resource-add'?shell:byId.get(resource?.shellId);
    if(!holder||holder.status==='archived')return deny('NOT_FOUND','Shell not found.');
    const area=areaOf(byId,holder.id);
    if(!area)return deny('WRONG_AREA','Resources can only be attached inside a teaching area.');
    if(!teachesArea(actor,area))return deny('WRONG_CLASS','You need an active class in '+area.profile.label+' to edit it.');
    if(op==='resource-status'){
      if(!RESOURCE_STATUSES.has(status))return deny('BAD_STATUS','Unknown status.');
      if(!admin&&String(resource.ownerUserId)!==String(actor.userId))return deny('NOT_OWNER','Only the teacher who added this resource (or an Admin) can change it.');
      if(status==='published'&&!canPublishArea(actor,area))return deny('NO_PUBLISH','A publish grant is required.');
    }
    return OK;
  }
  if(!shell)return deny('NOT_FOUND','Shell not found.');
  if(PROTECTED_IDS.has(shell.id)||profileRoots.has(shell.id)&&!admin)return deny('PROTECTED','This system shell is protected.');
  if(shell.locked===true&&!admin)return deny('LOCKED','This shell is locked.');
  const area=areaOf(byId,shell.id);
  if(!admin){
    if(!area)return deny('WRONG_AREA','This part of E-LEAP is not a teaching area.');
    if(!teachesArea(actor,area))return deny('WRONG_CLASS','You need an active class in '+area.profile.label+' to edit it.');
    if(!own(shell))return deny('NOT_OWNER','Only the teacher who created this item (or an Admin) can change it.');
  }
  if(op==='rename')return OK;
  if(op==='reorder')return OK;
  if(op==='status'){
    if(!SHELL_STATUSES.has(status))return deny('BAD_STATUS','Unknown status.');
    if(status==='published'&&!canPublishArea(actor,area))return deny('NO_PUBLISH','A publish grant is required to publish.');
    return OK;
  }
  if(op==='move'){
    if(!target||target.status==='archived')return deny('NOT_FOUND','Destination not found.');
    if(isSlotLesson(shell))return deny('SLOT_FIXED','A Studio lesson keeps its place. Create a new lesson at the other destination.');
    for(let p=target,guard=0;p&&guard<12;p=byId.get(p.parentId),guard++)if(p.id===shell.id)return deny('BAD_MOVE','Cannot move an item inside itself.');
    if(!(CHILD_TYPES[target.type]||[]).includes(shell.type))return deny('BAD_TYPE','This item cannot be placed there.');
    const to=areaOf(byId,target.id);
    if(!to||to.root!==area?.root)return deny('WRONG_AREA','Items can only move within the same course or skill area.');
    return OK;
  }
  return deny('BAD_ACTION','Unknown action.');
}

/* Which shells and resources a viewer receives from the server overlay. */
export function visibleShell(actor,shell){
  if(actor?.role==='admin')return true;
  if(actor?.role==='teacher'&&shell.custom===true&&String(shell.ownerUserId||'')===String(actor.userId))return true;
  if(shell.custom!==true)return true; // overrides of system shells (renames, order)
  return ['published','hidden'].includes(shell.status)&&(actor?.role==='teacher'||shell.status==='published');
}
export function visibleResource(actor,resource){
  if(actor?.role==='admin')return true;
  if(String(resource.ownerUserId)===String(actor?.userId||''))return resource.status!=='archived';
  return resource.status==='published';
}

/* Server-side id allocation. ESP units/lessons and skill topics get Studio lesson slots. */
const pad=n=>String(n).padStart(2,'0');
export function allocateIds(byId,parent,type,slug,stamp){
  const area=areaOf(byId,parent.id);
  const ids=[...byId.keys()];
  const maxOf=(re)=>ids.reduce((m,id)=>{const x=re.exec(id);return x?Math.max(m,Number(x[1])):m;},0);
  const esc=s=>s.replace(/[-]/g,'\\-');
  if(area&&area.profile.kind==='coursebook'&&area.profile.progression==='shell-tree'){
    const root=area.root;
    if(type==='unit'&&parent.id===root)return {id:`${root}-u${pad(maxOf(new RegExp('^'+esc(root)+'-u(\\d{2})$'))+1)}`};
    const unit=new RegExp('^'+esc(root)+'-u(\\d{2})$').exec(parent.id);
    if(type==='lesson'&&unit)return {id:`${parent.id}-l${pad(maxOf(new RegExp('^'+esc(parent.id)+'-l(\\d{2})$'))+1)}`};
  }
  const custom=`custom-${slug}-${stamp}`;
  if(area&&area.profile.kind==='skill-area'){
    const root=area.root,slotRe=new RegExp('^'+esc(root)+'-u(\\d{2})-l(\\d{2})$');
    const slots=ids.map(id=>[id,slotRe.exec(id)]).filter(([,m])=>m);
    const modules=[...byId.values()].filter(s=>s.parentId===root&&['core-module','practice-module'].includes(s.type));
    if(['core-module','practice-module'].includes(type)){
      const used=Math.max(modules.length,...slots.map(([,m])=>Number(m[1])),...modules.map(m=>Number(m.slotUnit)||0));
      return {id:custom,slotUnit:used+1};
    }
    const moduleUnit=module=>{
      // Unit number of a module: stored, else from its existing slots, else its generator position.
      let u=Number(module.slotUnit)||0;
      if(!u)for(const [id,m] of slots){const topic=byId.get(byId.get(id)?.parentId);if(topic?.parentId===module.id){u=Number(m[1]);break;}}
      if(!u){
        const published=modules.filter(m=>m.status==='published').sort((a,b)=>(a.order||0)-(b.order||0)||a.id.localeCompare(b.id));
        u=published.findIndex(m=>m.id===module.id)+1||Math.max(modules.length,...slots.map(([,m])=>Number(m[1])))+1;
      }
      return u;
    };
    const nextSlot=u=>`${root}-u${pad(u)}-l${pad(slots.filter(([,m])=>Number(m[1])===u).reduce((n,[,m])=>Math.max(n,Number(m[2])),0)+1)}`;
    // New topic: the topic plus its first Studio lesson slot.
    if(['teaching-topic','practice-topic'].includes(type)&&parent.parentId===root)return {id:custom,slotLesson:nextSlot(moduleUnit(parent))};
    // Another lesson under an existing topic: a further slot in the same module.
    const module=byId.get(parent.parentId);
    if(type==='lesson'&&['teaching-topic','practice-topic'].includes(parent.type)&&module?.parentId===root)return {id:nextSlot(moduleUnit(module))};
  }
  return {id:custom};
}
