/* Quality report for one saved draft, using the same gate as Studio and the server.
 *
 *   node scripts/qa/lesson-review-report.mjs <draft.json> [--slot objective-first-b2-u04-l01]
 *
 * <draft.json>: Studio "Export JSON", or the body of GET /api/authoring/lessons?id=<draftId>
 * ({draft: …} is accepted). Prints Markdown: blocking items, review items, the teacher review
 * checklist, and what the server would answer for the slot. Reads only the file you give it.
 */
import {readFileSync} from 'node:fs';
import {gateTable,lessonReviewChecklist} from '../../assets/js/quality/review-checklist.js';
import {publicationBlockers} from '../../server/authoring/course-publication.js';
import {resolveCourseSlot} from '../../server/authoring/course-slots.js';

const [file]=process.argv.slice(2).filter(a=>!a.startsWith('--'));
if(!file){console.error('Usage: node scripts/qa/lesson-review-report.mjs <draft.json> [--slot <shellId>]');process.exit(2);}
const raw=JSON.parse(readFileSync(file,'utf8'));
const lesson=raw.draft||raw.lesson||raw;
const slotArg=process.argv.indexOf('--slot');
const shellId=slotArg>0?process.argv[slotArg+1]:null;
const cell=v=>String(v??'').replace(/\|/g,'\\|').replace(/\n/g,' ');
const table=(head,rows)=>['| '+head.join(' | ')+' |','|'+head.map(()=>'---').join('|')+'|',...rows.map(r=>'| '+r.map(cell).join(' | ')+' |')].join('\n');

const gate=gateTable(lesson);
const blocking=gate.filter(r=>r.blocks),review=gate.filter(r=>!r.blocks);
console.log(`# Quality report · ${lesson.courseLabel||''} ${lesson.lessonNumber||''} · ${lesson.title||''}\n`);
console.log(`Draft ${lesson.id} · ${(lesson.screens||[]).length} slides · ${blocking.length} blocking · ${review.length} review items\n`);
console.log('## Blocks publication\n');
console.log(blocking.length?table(['Slide','Message','Trigger','How to resolve'],blocking.map(r=>[r.slide??'lesson',r.message,r.trigger,r.resolve])):'None.');
console.log('\n## Review items (do not block; the approver checks them)\n');
console.log(review.length?table(['Slide','Level','Message','Trigger','How to resolve'],review.map(r=>[r.slide??'lesson',r.severity,r.message,r.trigger,r.resolve])):'None.');
console.log('\n## Teacher review checklist\n');
const list=lessonReviewChecklist(lesson);
console.log(table(['Slide','Kind','Item','Check','Status'],list.map(r=>[r.slide,r.kind,r.item,r.check,r.status+(r.evidence?' · '+r.evidence:'')])));
if(shellId){
  const slot=resolveCourseSlot(shellId);
  const server=publicationBlockers(shellId,lesson,slot);
  console.log(`\n## Server answer for ${shellId}\n`);
  console.log(server.length?server.map(m=>'- '+m).join('\n'):'Would publish (no blocking item).');
}
