/* Shared Courses lesson-slot resolver.
 * One rule for every destination: a slot id is `<course shell root>-uNN-lNN`.
 * Textbooks (B2, PET, LIFE): the Course Profile must be an active coursebook with a
 * published shell, the lesson must exist in the official progression
 * (data/course-intelligence-v2.json) and the Courses page must have that lesson shell.
 * Shell-tree destinations (ESP Medicine/Pharmacy, Advanced Skills, Skills Lab): the
 * lesson shell and every ancestor up to the profile root must be published, in the
 * static catalog plus what Teachers/Admins added (overlay). ESP test lessons exist only
 * on the verified Preview. Nothing here names a course, a unit or a lesson.
 */
import {COURSE_PROFILES} from '../../assets/js/authoring/course-profile-registry.js';
import {SLOT,createDestinationCatalog} from '../../assets/js/authoring/destination-catalog.js';
import {fullCatalog,acceptanceEnabled} from '../content/catalog.js';
import intelligence from '../../data/course-intelligence-v2.json' with {type:'json'};
import courseShells from '../../data/course-shells.json' with {type:'json'};

const publishedLessonShells=new Set(courseShells.shells.filter(s=>s.type==='lesson'&&s.status==='published').map(s=>s.id));

/* overlay: stored shells from platform_shell_state (optional). */
export function resolveCourseSlot(shellId,overlay=[],acceptance=acceptanceEnabled()){
  const m=SLOT.exec(String(shellId||''));
  if(!m)return null;
  const profile=COURSE_PROFILES.find(p=>p.shellId===m[1]);
  if(!profile||profile.availability!=='active'||profile.shellStatus!=='published')return null;
  if(profile.progression==='shell-tree')return createDestinationCatalog(fullCatalog(overlay,acceptance)).resolve(shellId);
  if(profile.kind!=='coursebook')return null;
  const lessonNumber=`U${Number(m[2])}.${Number(m[3])}`;
  const course=intelligence.courses.find(c=>c.id===profile.id);
  const found=course?.units.some(u=>u.lessons.some(l=>l.key===`${profile.id}:${lessonNumber}`));
  if(!found||!publishedLessonShells.has(shellId))return null;
  return Object.freeze({
    shellId,courseProfileId:profile.id,courseId:profile.id,courseLabel:profile.label,
    openLibrary:false,lessonNumber,lessonKey:`${profile.id}:${lessonNumber}`
  });
}
