import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCourseSlot} from '../server/authoring/course-slots.js';
import {publicationBlockers,recordCoursePublication} from '../server/authoring/course-publication.js';
import {studioPermissions} from '../server/authoring/studio-entitlement.js';
import {teacherOwnsCourse} from '../server/authoring/publish-course.js';

test('slots come from the registry for every published coursebook, not from a fixed list',()=>{
  assert.equal(resolveCourseSlot('objective-first-b2-u04-l01').lessonKey,'objective-first-b2:U4.1');
  assert.equal(resolveCourseSlot('objective-first-b2-u11-l02').lessonNumber,'U11.2'); // outside Unit 4
});
test('PET B1 and LIFE resolve to their own course ids and lesson keys',()=>{
  const pet=resolveCourseSlot('objective-pet-b1-u04-l01'),life=resolveCourseSlot('life-intermediate-u04-l03');
  assert.deepEqual([pet.courseId,pet.lessonKey],['objective-pet-b1','objective-pet-b1:U4.1']);
  assert.deepEqual([life.courseId,life.lessonKey],['life','life:U4.3']); // LIFE has 3 lessons per unit
});
test('unknown, unpublished, no-shell or out-of-progression slots are refused',()=>{
  for(const id of ['objective-first-b2-u04-l09','objective-first-b2-u99-l01','objective-first-b2-u13-l01', // in progression, no Courses shell
    'objective-pet-b1-u20-l01','life-intermediate-u04-l04','advanced-skills-u01-l01','medical-english-u03-l01','adv-listening-u09-l01','lab-writing-u01-l99','x','','../u04-l01',null])
    assert.equal(resolveCourseSlot(id),null,String(id));
});
const lesson=(extra={})=>({id:'qa-slot-1',title:'T',status:'draft',courseProfileId:'objective-first-b2',
  courseLabel:'Objective First B2',courseLibraryShellId:'objective-first-b2',lessonNumber:'U7.1',
  screens:[{id:'s1',title:'Cover',blocks:[]}],...extra});
test('draft must match the slot course and lesson',()=>{
  const wrong=['The draft does not match the selected Course B2 lesson.'];
  assert.deepEqual(publicationBlockers('objective-first-b2-u07-l02',lesson()),wrong);
  assert.ok(!publicationBlockers('objective-first-b2-u07-l01',lesson()).some(m=>m.includes('does not match')));
  assert.deepEqual(publicationBlockers('objective-pet-b1-u20-l01',lesson()),
    ['The selected course lesson slot is not available for publication.']);
  assert.deepEqual(publicationBlockers('objective-pet-b1-u04-l01',lesson()),
    ['The draft does not match the selected Course Objective PET B1 lesson.']);
});
test('publisher grants: B2 grant stays B2-only; the generic grant is course-agnostic',async()=>{
  const env={STUDIO_EDITOR_EMAILS:'a@x.test,b@x.test',STUDIO_B2_PUBLISHER_EMAILS:'a@x.test',STUDIO_PUBLISHER_EMAILS:'b@x.test'};
  assert.deepEqual(studioPermissions({role:'teacher',email:'a@x.test'},env),['studio:edit','studio:publish:b2']);
  assert.deepEqual(studioPermissions({role:'teacher',email:'b@x.test'},env),['studio:edit','studio:publish:all']);
  Object.assign(process.env,env);
  const sql=async()=>[{}];
  assert.equal(await teacherOwnsCourse(sql,{role:'teacher',email:'a@x.test',user_id:'u'},'objective-first-b2'),true);
  assert.equal(await teacherOwnsCourse(sql,{role:'teacher',email:'a@x.test',user_id:'u'},'life'),false);
  assert.equal(await teacherOwnsCourse(sql,{role:'teacher',email:'b@x.test',user_id:'u'},'life'),true);
});
test('republish SQL only replaces the same draft, same publisher, newer revision',async()=>{
  // Static contract on the statement: a unit lesson that fails the Quality Gate never reaches SQL.
  const {readFile}=await import('node:fs/promises');
  const src=await readFile(new URL('../server/authoring/course-publication.js',import.meta.url),'utf8');
  assert.match(src,/ON CONFLICT \(shell_id\) DO UPDATE SET/);
  for(const guard of ['draft_id = EXCLUDED.draft_id','published_by = EXCLUDED.published_by','draft_revision < EXCLUDED.draft_revision'])
    assert.ok(src.includes('studio_course_publications_v1.'+guard.replace(' = EXCLUDED',' = EXCLUDED').replace(/^/,'')) || src.includes(guard),guard);
  const sql=async parts=>{if(parts.join('?').includes('SELECT lesson FROM studio_lesson_drafts_v1'))return [{lesson:lesson()}];throw Error('must not write');};
  const r=await recordCoursePublication(sql,{ownerId:'o',draftId:'qa-slot-1',revision:3,shellId:'objective-first-b2-u07-l01'});
  assert.equal(r.code,'QUALITY_GATE'); // blocked before any write
});
