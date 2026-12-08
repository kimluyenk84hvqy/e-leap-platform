/* Courses Lesson shell -> Studio destination.
 * The destination is the pair (Course Profile ID, S1 lesson key). Unit and lesson
 * numbers alone never identify a destination: LIFE U4.1 and B2 U4.1 share "U4.1".
 */
import {COURSE_PROFILES} from './course-profile-registry.js';
import {mergeShells,applyShellOverlay,createDestinationCatalog} from './destination-catalog.js';

/* Studio side of the shell-tree destinations (ESP, Advanced Skills, Skills Lab). */
export async function loadDestinationCatalog(base='../data/'){
  const get=async f=>{const r=await fetch(base+f,{cache:'no-store'});if(!r.ok)throw Error(f+': '+r.status);return (await r.json()).shells||[];};
  // Server part: acceptance-only test lessons (Preview) and what Teachers/Admins added.
  let server=[];
  try{const r=await fetch('/api/research/content',{credentials:'same-origin',cache:'no-store'});if(r.ok)server=(await r.json()).shells||[];}catch{server=[];}
  return createDestinationCatalog(applyShellOverlay(mergeShells(await get('shells.json'),await get('course-shells.json')),server),undefined,{allowDraft:true});
}

const SHELL=/^([a-z0-9]+(?:-[a-z0-9]+)*)-u(\d{2})-l(\d{2})$/;

export function profileForCourseShell(root){
  return COURSE_PROFILES.find(p=>p.shellId===root)||COURSE_PROFILES.find(p=>p.id===root)||null;
}

/* index: course workspace index (createWorkspaceIndex) used to confirm the lesson
 * exists in that course's official progression. */
export function destinationFromLessonShell(shellId,index,catalog=null){
  const m=SHELL.exec(String(shellId||''));
  if(!m)throw Error('Not a Courses lesson shell.');
  const profile=profileForCourseShell(m[1]);
  if(!profile||!['coursebook','skill-area'].includes(profile.kind))throw Error('This course has no Studio profile.');
  if(profile.availability!=='active')throw Error(profile.label+' is not yet open for authoring.');
  if(profile.progression==='shell-tree'){
    const slot=catalog?.resolve(shellId);
    if(!slot)throw Error('This '+profile.label+' lesson is not published in Courses.');
    const lesson={id:slot.lessonNumber,key:slot.lessonKey,unitTitle:slot.lessonTitle||slot.unitTitle,unit:Number(m[2])};
    return {shellId,courseProfileId:profile.id,courseLabel:profile.label,lessonKey:slot.lessonKey,lessonNumber:slot.lessonNumber,unitTitle:slot.unitTitle,lessonTitle:slot.lessonTitle,lesson};
  }
  const lessonNumber=`U${Number(m[2])}.${Number(m[3])}`;
  const lessonKey=`${profile.id}:${lessonNumber}`;
  const lesson=index.lesson(profile.id,lessonKey); // throws for unknown or cross-course keys
  return {shellId,courseProfileId:profile.id,courseLabel:profile.label,lessonKey,lessonNumber,unitTitle:lesson.unitTitle,lesson};
}

/* Draft identity check used before reopening, importing or publishing. */
export function sameDestination(lesson,dest){
  if(!lesson||!dest)return false;
  if(lesson.courseProfileId!==dest.courseProfileId)return false;
  if(lesson.courseLessonKey)return lesson.courseLessonKey===dest.lessonKey;
  return String(lesson.lessonNumber||'').toLowerCase()===dest.lessonNumber.toLowerCase();
}
