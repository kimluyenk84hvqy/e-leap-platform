import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveCourseSlot} from '../server/authoring/course-slots.js';
import {publicationBlockers} from '../server/authoring/course-publication.js';
import {studioPermissions} from '../server/authoring/studio-entitlement.js';
import {teacherOwnsCourse} from '../server/authoring/publish-course.js';
import {COURSE_PROFILES,courseProfileById,createCourseDraft,validateCourseIdentity,lessonHasSkill} from '../assets/js/authoring/course-profile-registry.js';
import {mergeShells,buildSkillDestinationShells,createDestinationCatalog} from '../assets/js/authoring/destination-catalog.js';
import {destinationFromLessonShell,sameDestination} from '../assets/js/authoring/course-destination.js';
import {createLesson} from '../assets/js/authoring/lesson-model.js';

const json=f=>JSON.parse(readFileSync(new URL('../data/'+f,import.meta.url),'utf8'));
const base=json('shells.json').shells,overlay=json('course-shells.json').shells,acceptance=json('acceptance/esp-test-shells.json').shells;
const all=mergeShells(base,overlay,acceptance),catalog=createDestinationCatalog(all);
const byId=new Map(all.map(s=>[s.id,s]));
const skillProfiles=COURSE_PROFILES.filter(p=>p.kind==='skill-area');

test('Courses names: B2, PET, LIFE and an ESP group with two separate courses (IDs kept)',()=>{
  assert.deepEqual(['objective-first-b2','objective-pet-b1','life-intermediate','esp-courses','medical-english','english-for-pharmacy'].map(id=>byId.get(id)?.name),
    ['Objective First B2','Objective PET B1','LIFE (Life Intermediate)','ESP','English for Medicine (Y)','English for Pharmacy (Dược)']);
  assert.equal(byId.get('medical-english').parentId,'esp-courses');
  assert.equal(byId.get('english-for-pharmacy').parentId,'esp-courses');
});

test('ESP Y and Dược each have their own test tree, served only on the verified Preview',()=>{
  assert.equal(overlay.some(s=>s.testContent),false,'no TEST content in the static Courses catalog');
  for(const root of ['medical-english','english-for-pharmacy']){
    const lessons=acceptance.filter(s=>s.type==='lesson'&&s.id.startsWith(root+'-u'));
    assert.equal(lessons.length,4,root);
    assert.ok(lessons.every(s=>s.testContent===true&&s.status==='published'));
  }
  assert.equal(resolveCourseSlot('medical-english-u01-l02'),null,'outside the verified Preview');
  const y=resolveCourseSlot('medical-english-u01-l02',[],true),dc=resolveCourseSlot('english-for-pharmacy-u01-l02',[],true);
  assert.deepEqual([y.courseProfileId,y.courseId,y.lessonKey,y.openLibrary],['esp-medicine','esp-medicine','esp-medicine:U1.2',false]);
  assert.deepEqual([dc.courseProfileId,dc.courseId,dc.lessonKey],['esp-pharmacy','esp-pharmacy','esp-pharmacy:U1.2']);
});

test('skill slots are generated from the current tree and committed (run the build script after edits)',()=>{
  const committed=overlay.filter(s=>s.studioDestination);
  const fresh=buildSkillDestinationShells(mergeShells(base,overlay.filter(s=>!s.studioDestination)));
  assert.deepEqual(committed,fresh);
  for(const p of skillProfiles)assert.ok(committed.some(s=>s.studioDestination===p.id),p.id+' has at least one destination');
  // Existing topic IDs are untouched: every slot hangs under an existing published topic.
  for(const s of committed)assert.ok(['teaching-topic','practice-topic'].includes(byId.get(s.parentId)?.type),s.id);
});

test('Advanced Skills (lecture) and Skills Lab (practice) resolve to their own area and skill',()=>{
  for(const skill of ['listening','speaking','reading','writing']){
    const first=id=>overlay.find(s=>s.studioDestination===id).id; // e.g. Writing Foundations has no topic, so Writing starts at u02
    const adv=resolveCourseSlot(first(`adv-${skill}`)),lab=resolveCourseSlot(first(`lab-${skill}`));
    assert.deepEqual([adv.courseProfileId,adv.courseId,adv.openLibrary],[`adv-${skill}`,'advanced-skills',true]);
    assert.deepEqual([lab.courseProfileId,lab.courseId],[`lab-${skill}`,'skills-lab']);
    assert.equal(courseProfileById(adv.courseProfileId).mode,'lecture');
    assert.equal(courseProfileById(lab.courseProfileId).mode,'practice');
  }
  const w=resolveCourseSlot('adv-writing-u02-l02');
  assert.deepEqual([w.unitTitle,w.lessonTitle],['Paragraph Writing','Topic Sentence']);
});

test('every destination slot fits the publications CHECK already applied (no new migration)',()=>{
  const check=/^[a-z0-9]+(-[a-z0-9]+)*-u[0-9]{2}-l[0-9]{2}$/;
  for(const s of [...overlay,...acceptance].filter(s=>s.type==='lesson'&&resolveCourseSlot(s.id,[],true)))assert.match(s.id,check);
});

test('an unpublished or archived ancestor closes the destination',()=>{
  const hidden=mergeShells(all,[{...byId.get('adv-writing-paragraph-writing'),status:'hidden'},{...byId.get('english-for-pharmacy-u02'),status:'archived'}]);
  const c=createDestinationCatalog(hidden);
  assert.equal(c.resolve('adv-writing-u02-l02'),null);
  assert.equal(c.resolve('english-for-pharmacy-u02-l01'),null);
  assert.ok(c.resolve('english-for-pharmacy-u01-l01'));
});

test('Studio destinations: same lesson number in another course or area is a different destination',()=>{
  const index={lesson(){throw Error('textbook index not used');}};
  const y=destinationFromLessonShell('medical-english-u01-l01',index,catalog);
  const dc=destinationFromLessonShell('english-for-pharmacy-u01-l01',index,catalog);
  const adv=destinationFromLessonShell('adv-listening-u01-l01',index,catalog);
  const lab=destinationFromLessonShell('lab-listening-u01-l01',index,catalog);
  assert.deepEqual([y.lessonKey,dc.lessonKey,adv.lessonKey,lab.lessonKey],['esp-medicine:U1.1','esp-pharmacy:U1.1','adv-listening:U1.1','lab-listening:U1.1']);
  const yDraft={courseProfileId:'esp-medicine',lessonNumber:'U1.1',courseLessonKey:'esp-medicine:U1.1'};
  assert.equal(sameDestination(yDraft,y),true);
  assert.equal(sameDestination(yDraft,dc),false);
  assert.equal(sameDestination({courseProfileId:'adv-listening',lessonNumber:'U1.1',courseLessonKey:'adv-listening:U1.1'},lab),false);
  assert.throws(()=>destinationFromLessonShell('lab-listening-u09-l01',index,catalog),/not published/);
});

const draftFor=(profileId,lessonNumber,extra={})=>{
  const d=createCourseDraft(profileId,createLesson);
  return {...d,lessonNumber,courseLessonKey:`${profileId}:${lessonNumber}`,...extra};
};
test('publication gate: the draft must belong to the chosen course or area',()=>{
  const mismatch=m=>m.some(x=>x.includes('does not match'));
  const y=resolveCourseSlot('medical-english-u01-l01',[],true);
  assert.equal(mismatch(publicationBlockers('medical-english-u01-l01',draftFor('esp-medicine','U1.1'),y)),false);
  assert.equal(mismatch(publicationBlockers('medical-english-u01-l01',draftFor('esp-pharmacy','U1.1'),y)),true,'Dược draft cannot go to Y');
  assert.equal(mismatch(publicationBlockers('lab-reading-u01-l01',draftFor('adv-reading','U1.1'))),true,'lecture cannot go to practice');
  assert.equal(mismatch(publicationBlockers('adv-reading-u01-l01',draftFor('adv-reading','U1.1'))),false);
  // Skill tags are filters only; they never move the destination.
  const tagged=draftFor('adv-reading','U1.1',{skillTags:{primary:'vocabulary',secondary:['writing']}});
  assert.deepEqual(validateCourseIdentity(tagged),[]);
  assert.equal(lessonHasSkill(tagged,'writing'),true);
  assert.equal(lessonHasSkill(tagged,'listening'),false);
  assert.ok(validateCourseIdentity({...tagged,courseLibraryShellId:'lab-reading'}).length,'area cannot be swapped');
});

test('publish permission: skills grant covers open libraries only; ESP needs a taught ESP class',async()=>{
  const env={STUDIO_EDITOR_EMAILS:'s@x.test,g@x.test',STUDIO_SKILLS_PUBLISHER_EMAILS:'s@x.test',STUDIO_PUBLISHER_EMAILS:'g@x.test'};
  assert.deepEqual(studioPermissions({role:'teacher',email:'s@x.test'},env),['studio:edit','studio:publish:skills']);
  Object.assign(process.env,env);
  const seen=[];
  const sql=async(strings,...values)=>{seen.push(values);return [{}];};
  const s={role:'teacher',email:'s@x.test',user_id:'u'},g={role:'teacher',email:'g@x.test',user_id:'u'};
  assert.equal(await teacherOwnsCourse(sql,s,'advanced-skills'),true);
  assert.equal(seen.at(-1).includes(true),true,'open library: any active class of the teacher');
  assert.equal(await teacherOwnsCourse(sql,s,'esp-medicine'),false);
  assert.equal(await teacherOwnsCourse(sql,g,'esp-medicine'),true);
  assert.deepEqual(seen.at(-1).slice(-2),[false,'esp-medicine'],'ESP: class must be for that course');
  assert.equal(await teacherOwnsCourse(async()=>[],g,'skills-lab'),false,'no active class, no publish');
});
