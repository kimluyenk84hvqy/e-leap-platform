# Studio course destination (B2 U4.1 acceptance branch)

A Studio draft is bound to a destination = **(Course Profile ID, S1 lesson key)**,
for example `objective-first-b2:U4.1` or `life:U4.1`. The lesson number alone
("U4.1") never identifies a destination.

## Flow

| Step | Where | Rule |
|---|---|---|
| Open from Courses | `app.js` → *Author in Studio* on a lesson shell (`<course>-uNN-lMM`) → `studio/?lessonShell=<id>` | Teacher/Admin only; Studio still requires `studio:edit`. |
| Resolve destination | `assets/js/authoring/course-destination.js` | Shell root → Course Profile (`shellId` or `id`), lesson must exist in `data/course-intelligence-v2.json`. Planned/reserved courses are refused. |
| Reopen or create | `openLessonShellDestination()` in Studio | Reopens the teacher's server draft for the same (course, key); otherwise creates a new draft with `courseLessonKey`. Lesson number becomes read-only. |
| Save | `server/authoring/lessons.js` | `courseLessonKey` must equal `<course>:<lessonNumber>`. An existing draft cannot change course or lesson (`409 DESTINATION_CHANGED`). Draft list returns lesson number and key. |
| Draft menu | Studio top bar | Lists only drafts of the open course. |
| AI request / package import | `native-authoring-request.js`, `native-blueprint.js` | Request carries `courseLessonKey`; import rejects other course or other lesson key. |
| Publish | `server/authoring/course-publication.js` | Unit 4 slots accept only `objective-first-b2:U4.1/U4.2`. |

## Course configuration still missing (to fill from course documents)

Measured in `data/course-intelligence-v2.json` on this branch:

- **All three coursebooks**: `publicationAllowed` is false for every lesson
  (B2 48, PET 60, LIFE 36) and `sourceTaskStatus` is
  `verify-exact-items-before-compose`. Exact task items per lesson must be
  verified against the Student's Book before AI composition is trusted.
- **Objective First B2**: 32 of 48 lessons are `unit-map-only`.
- **Objective PET B1**: workspace `unmapped`, profile `shellId: null`, although
  Courses has `objective-pet-b1` shells. Map the profile to the shell before
  publication. 40 of 60 lessons are `unit-map-only`.
- **LIFE**: workspace and profile `planned`; publication stays blocked.
  `topicStatus` missing for all 36 lessons.
- **ESP (Y = `medical-english` / `esp-medicine`, DC = `english-for-pharmacy` /
  `esp-pharmacy`)**: reserved; no units in S1 and Courses shells are `planned`.
  Studio refuses these destinations until units and lessons are defined.
- **Publication slots** are only B2 U4.1/U4.2 (code and the
  `studio_course_publications_v1` CHECK constraint). Other lessons need a
  migration that widens the constraint.
