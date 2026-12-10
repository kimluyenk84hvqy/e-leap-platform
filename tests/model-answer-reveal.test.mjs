import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {wireModelAnswers} from '../assets/js/authoring/model-answer-reveal.js';
const studio=fs.readFileSync('assets/js/authoring-studio.js','utf8');
const css=fs.readFileSync('assets/css/eleap-type-scale.css','utf8');
test('model answers start hidden and toggle on click',()=>{
 const cls=new Set();const listeners={};
 const el={dataset:{},classList:{add:c=>cls.add(c),toggle:c=>{cls.has(c)?cls.delete(c):cls.add(c);return cls.has(c)}},setAttribute(){},addEventListener:(t,f)=>{listeners[t]=f}};
 const root={querySelectorAll:()=>[el]};
 assert.equal(wireModelAnswers(root),1);assert.ok(cls.has('is-hidden-model'));
 listeners.click();assert.ok(!cls.has('is-hidden-model'));listeners.click();assert.ok(cls.has('is-hidden-model'));
 assert.equal(wireModelAnswers(root),0);
});
test('studio wires model answers and CSS blurs hidden ones',()=>{
 assert.match(studio,/wireModelAnswers\(root\)/);assert.match(css,/is-hidden-model/);
});
