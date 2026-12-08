/* Shared Courses lesson-slot resolver.
 * One rule for every Course: a slot id is `<course shell root>-uNN-lNN` and is
 * valid only when (1) the Course Profile registry says the course is an active
 * coursebook with a verified, published Platform shell, and (2) the lesson exists
 * in the course's official progression (data/course-intelligence-v2.json) and
 * (3) the Courses page really has that lesson shell (data/course-shells.json).
 * Nothing here names a course, a unit or a lesson.
 */
import {COURSE_PROFILES} from '../../assets/js/authoring/course-profile-registry.js';
import intelligence from '../../data/course-intelligence-v2.json' with {type:'json'};
import courseShells from '../../data/course-shells.json' with {type:'json'};

const publishedLessonShells=new Set(courseShells.shells.filter(s=>s.type==='lesson'&&s.status==='published').map(s=>s.id));

const SLOT=/^([a-z0-9]+(?:-[a-z0-9]+)*)-u(\d{2})-l(\d{2})$/;

export function resolveCourseSlot(shellId){
  const m=SLOT.exec(String(shellId||''));
  if(!m)return null;
  const profile=COURSE_PROFILES.find(p=>p.shellId===m[1]);
  if(!profile||profile.kind!=='coursebook'||profile.availability!=='active'||
     profile.shellStatus!=='published')return null;
  const lessonNumber=`U${Number(m[2])}.${Number(m[3])}`;
  const course=intelligence.courses.find(c=>c.id===profile.id);
  const found=course?.units.some(u=>u.lessons.some(l=>l.key===`${profile.id}:${lessonNumber}`));
  if(!found||!publishedLessonShells.has(shellId))return null;
  return Object.freeze({
    shellId,courseProfileId:profile.id,courseId:profile.id,courseLabel:profile.label,
    lessonNumber,lessonKey:`${profile.id}:${lessonNumber}`
  });
}
