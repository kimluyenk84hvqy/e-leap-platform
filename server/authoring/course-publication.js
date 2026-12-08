import {auditLesson} from '../../assets/js/quality/quality-gate.js';
import {auditAuditorium} from '../../assets/js/authoring/auditorium-quality.js';
import {validateServerLesson} from './lessons.js';

import {resolveCourseSlot} from './course-slots.js';

export function publicationBlockers(shellId, lesson, slot = resolveCourseSlot(shellId)) {
  const problems = validateServerLesson(lesson);
  if (problems.length) return problems;

  const mismatch = 'The draft does not match the selected Course ' +
    (slot?.courseProfileId === 'objective-first-b2' ? 'B2' : slot?.courseLabel) + ' lesson.';
  if (!slot || lesson.courseProfileId !== slot.courseProfileId ||
      String(lesson.lessonNumber || '').toLowerCase() !== slot.lessonNumber.toLowerCase()) {
    return [slot ? mismatch : 'The selected course lesson slot is not available for publication.'];
  }
  if (lesson.courseLessonKey && lesson.courseLessonKey.toLowerCase() !== slot.lessonKey.toLowerCase()) {
    return [mismatch];
  }

  // Same rule as the Studio Quality Gate: AI-assisted drafts need the recorded
  // teacher review; a lesson authored directly by the teacher does not.
  const review = lesson.assistedAuthoring;
  if (review && (review.teacherApproved !== true || review.sourceVerified !== true)) {
    problems.push('Original source, answers and media require teacher review.');
  }

  for (const [severity, message] of [...auditLesson(lesson), ...auditAuditorium(lesson)]) {
    if (severity === 'error') problems.push(message);
  }
  return problems;
}

export async function recordCoursePublication(sql, {ownerId, draftId, revision, shellId, slot}) {
  const [draft] = await sql`
    SELECT lesson FROM studio_lesson_drafts_v1
    WHERE lesson_id = ${draftId} AND owner_user_id = ${ownerId} AND revision = ${revision}
  `;
  if (!draft) return {ok: false, code: 'VERSION_CONFLICT'};

  const blockers = publicationBlockers(shellId, draft.lesson, slot === undefined ? resolveCourseSlot(shellId) : slot);
  if (blockers.length) return {ok: false, code: 'QUALITY_GATE', blockers};

  const [saved] = await sql`
    INSERT INTO studio_course_publications_v1
      (shell_id, draft_id, draft_revision, published_by, lesson)
    SELECT ${shellId}, lesson_id, revision, owner_user_id, lesson
    FROM studio_lesson_drafts_v1
    WHERE lesson_id = ${draftId} AND owner_user_id = ${ownerId} AND revision = ${revision}
    ON CONFLICT (shell_id) DO UPDATE SET
      draft_revision = EXCLUDED.draft_revision, lesson = EXCLUDED.lesson, published_at = now()
    WHERE studio_course_publications_v1.draft_id = EXCLUDED.draft_id
      AND studio_course_publications_v1.published_by = EXCLUDED.published_by
      AND studio_course_publications_v1.draft_revision < EXCLUDED.draft_revision
    RETURNING shell_id
  `;
  if (saved) return {ok: true, shellId};

  const [existing] = await sql`
    SELECT shell_id FROM studio_course_publications_v1
    WHERE shell_id = ${shellId} AND draft_id = ${draftId}
      AND draft_revision = ${revision} AND published_by = ${ownerId}
  `;
  return existing ? {ok: true, shellId} : {ok: false, code: 'VERSION_OR_SLOT_CONFLICT'};
}
