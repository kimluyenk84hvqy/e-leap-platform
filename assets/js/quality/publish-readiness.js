/* One publish gate for Studio Quality Check and the server.
 * lessonGateIssues(lesson) -> [[severity, message]] where 'error' blocks publication and
 * 'warn' / 'info' are review items for the person approving the lesson. The server uses the
 * same list (errors only) in publicationBlockers, so Studio never shows a block the server
 * would not apply, nor hides one it would.
 */
import {auditLesson} from './quality-gate.js';
import {auditAuditorium} from '../authoring/auditorium-quality.js';
import {designGateIssues} from '../authoring/design/design-gates.js';

export const ASSISTED_REVIEW='Original source, answers and media require teacher review.';
export const PDF_AI_REVIEW='AI-generated lesson requires source verification and teacher approval before publishing.';

export function lessonGateIssues(lesson={}){
  const issues=[...auditLesson(lesson),...auditAuditorium(lesson),...designGateIssues(lesson)];
  // AI-assisted or AI-generated drafts need the recorded teacher review; a lesson authored
  // directly by the teacher does not.
  const assisted=lesson.assistedAuthoring;
  if(assisted&&(assisted.teacherApproved!==true||assisted.sourceVerified!==true))issues.push(['error',ASSISTED_REVIEW]);
  if(lesson.pdfAiReview&&lesson.pdfAiReview.teacherApproved!==true)issues.push(['error',PDF_AI_REVIEW]);
  return issues;
}
export const blockingMessages=issues=>issues.filter(([severity])=>severity==='error').map(([,message])=>message);
