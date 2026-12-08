/* Courses Lesson shell -> Studio destination.
 * The destination is the pair (Course Profile ID, S1 lesson key). Unit and lesson
 * numbers alone never identify a destination: LIFE U4.1 and B2 U4.1 share "U4.1".
 */
import {COURSE_PROFILES} from './course-profile-registry.js';

const SHELL=/^([a-z0-9]+(?:-[a-z0-9]+)*)-u(\d{2})-l(\d{2})$/;

export function profileForCourseShell(root){
  return COURSE_PROFILES.find(p=>p.shellId===root)||COURSE_PROFILES.find(p=>p.id===root)||null;
}

/* index: course workspace index (createWorkspaceIndex) used to confirm the lesson
 * exists in that course's official progression. */
export function destinationFromLessonShell(shellId,index){
  const m=SHELL.exec(String(shellId||''));
  if(!m)throw Error('Not a Courses lesson shell.');
  const profile=profileForCourseShell(m[1]);
  if(!profile||profile.kind!=='coursebook')throw Error('This course has no Studio profile.');
  if(profile.availability!=='active')throw Error(profile.label+' is not yet open for authoring.');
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
