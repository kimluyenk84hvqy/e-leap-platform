/* Shell-tree destinations: courses whose lesson list is the Courses tree itself
 * (ESP Medicine / Pharmacy, Advanced Skills, Skills Lab), not a textbook progression.
 * One slot grammar for every destination: `<profile shell root>-uNN-lNN`.
 * A slot is valid only if that lesson shell exists, is published, and every
 * ancestor up to the profile root is published. Used by Studio and the server.
 */
import {COURSE_PROFILES} from './course-profile-registry.js';

export const SLOT=/^([a-z0-9]+(?:-[a-z0-9]+)*)-u(\d{2})-l(\d{2})$/;
const MODULE_TYPES=new Set(['core-module','practice-module']);
const TOPIC_TYPES=new Set(['teaching-topic','practice-topic']);
const pad=n=>String(n).padStart(2,'0');
const byOrder=(a,b)=>(a.order||0)-(b.order||0)||a.id.localeCompare(b.id);

/* Later lists override earlier ones by id (same rule as the Courses page overlay). */
export function mergeShells(...lists){
  const byId=new Map();
  for(const list of lists)for(const shell of list||[])byId.set(shell.id,shell);
  return [...byId.values()];
}
/* Stored overlay entries may be partial ({id,name}); they update fields of the same id. */
export function applyShellOverlay(shells,overlay){
  const byId=new Map(shells.map(s=>[s.id,{...s}]));
  for(const x of overlay||[])if(x?.id)byId.set(x.id,{...(byId.get(x.id)||{}),...x});
  return [...byId.values()];
}

export function shellTreeProfiles(profiles=COURSE_PROFILES){
  return profiles.filter(p=>p.progression==='shell-tree'&&p.availability==='active'&&p.shellStatus==='published');
}

/* One Studio lesson slot per published topic of each skill-area branch:
 * uNN = module position, lNN = topic position. Existing topic IDs are untouched. */
export function buildSkillDestinationShells(shells,profiles=COURSE_PROFILES){
  const kids=parent=>shells.filter(s=>s.parentId===parent&&s.status==='published').sort(byOrder);
  const out=[];
  for(const profile of shellTreeProfiles(profiles).filter(p=>p.kind==='skill-area')){
    kids(profile.shellId).filter(s=>MODULE_TYPES.has(s.type)).forEach((module,mi)=>{
      kids(module.id).filter(s=>TOPIC_TYPES.has(s.type)).forEach((topic,ti)=>{
        out.push({id:`${profile.shellId}-u${pad(mi+1)}-l${pad(ti+1)}`,parentId:topic.id,
          name:(profile.mode==='lecture'?'Lecture · ':'Practice · ')+topic.name,
          type:'lesson',order:0,status:'published',studioDestination:profile.id});
      });
    });
  }
  return out;
}

/* allowDraft: Studio may author for a teacher's not-yet-published lesson; publishing still
 * requires the whole chain to be published (server default). */
export function createDestinationCatalog(shells,profiles=COURSE_PROFILES,{allowDraft=false}={}){
  const open=status=>status==='published'||(allowDraft&&status==='draft');
  const byId=new Map(shells.map(s=>[s.id,s]));
  const roots=new Map(shellTreeProfiles(profiles).map(p=>[p.shellId,p]));
  function resolve(shellId){
    const m=SLOT.exec(String(shellId||''));
    if(!m)return null;
    const profile=roots.get(m[1]);
    const shell=byId.get(shellId);
    if(!profile||!shell||shell.type!=='lesson'||!open(shell.status))return null;
    const chain=[];
    for(let cur=byId.get(shell.parentId),guard=0;cur&&guard<8;cur=byId.get(cur.parentId),guard++){
      if(!open(cur.status))return null;
      if(cur.id===profile.shellId){
        const lessonNumber=`U${Number(m[2])}.${Number(m[3])}`;
        const [first,second]=chain; // nearest ancestor first
        return Object.freeze({
          shellId,courseProfileId:profile.id,courseLabel:profile.label,
          courseId:profile.kind==='skill-area'?profile.area:profile.id,
          openLibrary:profile.kind==='skill-area',
          lessonNumber,lessonKey:`${profile.id}:${lessonNumber}`,
          // ESP: unit > lesson; skills: module > topic > lesson.
          unitTitle:(second||first)?.name||'',lessonTitle:profile.kind==='skill-area'?(first?.name||shell.name):shell.name
        });
      }
      chain.push(cur);
    }
    return null;
  }
  return Object.freeze({resolve});
}
