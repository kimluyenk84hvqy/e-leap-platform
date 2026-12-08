// Regenerates the Advanced Skills / Skills Lab Studio lesson slots in data/course-shells.json.
// Deterministic: run after editing skill modules/topics, then commit the JSON.
import {readFileSync,writeFileSync} from 'node:fs';
import {mergeShells,buildSkillDestinationShells} from '../assets/js/authoring/destination-catalog.js';
// One shell per line keeps future diffs reviewable.
const format=d=>'{"schemaVersion":'+JSON.stringify(d.schemaVersion)+',"shells":[\n'+d.shells.map(x=>JSON.stringify(x)).join(',\n')+'\n]}\n';
const read=f=>JSON.parse(readFileSync(new URL('../data/'+f,import.meta.url),'utf8'));
const base=read('shells.json'),ext=read('course-shells.json');
const kept=ext.shells.filter(s=>!s.studioDestination);
const slots=buildSkillDestinationShells(mergeShells(base.shells,kept));
ext.shells=[...kept,...slots];
if(process.argv.includes('--check')){
  const now=readFileSync(new URL('../data/course-shells.json',import.meta.url),'utf8');
  if(now!==format(ext)){console.error('course-shells.json is out of date; run scripts/build-skill-destinations.mjs');process.exit(1);}
}else writeFileSync(new URL('../data/course-shells.json',import.meta.url),format(ext));
console.log(slots.length+' skill destination slots');
