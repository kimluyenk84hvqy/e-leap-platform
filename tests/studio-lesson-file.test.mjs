import test from 'node:test';import assert from 'node:assert/strict';
import {validateStudioLessonFile as v} from '../assets/js/authoring/studio-lesson-file.js';
const target={courseProfileId:'life',lessonNumber:'U3.1',courseLessonKey:'life:U3.1'};
const ok={courseProfileId:'life',lessonNumber:'U3.1',courseLessonKey:'life:U3.1',screens:[{blocks:[]}]};
test('same destination is accepted',()=>assert.equal(v(ok,target).ok,true));
test('other course, other lesson, other key are refused',()=>{
 assert.equal(v({...ok,courseProfileId:'objective-first-b2'},target).ok,false);
 assert.equal(v({...ok,lessonNumber:'U4.1'},target).ok,false);
 assert.equal(v({...ok,courseLessonKey:'life:U4.1'},target).ok,false);
});
test('empty, oversized or malformed slide lists are refused',()=>{
 assert.equal(v({...ok,screens:[]},target).ok,false);
 assert.equal(v({...ok,screens:[{}]},target).ok,false);
 assert.equal(v(null,target).ok,false);
});
