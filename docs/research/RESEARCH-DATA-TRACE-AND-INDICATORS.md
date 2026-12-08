# Dữ liệu nghiên cứu: phiên bản bài, mã nghiên cứu, đồng thuận và chỉ báo

Patch P2, dựa trên commit P1 `c0942e1`. Migration: `docs/migrations/20261209_course_publication_versions.sql`.

## 1. Phiên bản bài Student đã làm

| Bước | Hệ thống làm gì |
|---|---|
| Teacher xuất bản | `studio_course_publications_v1` giữ bản đang xuất bản. Mỗi lần xuất bản, một bản sao được ghi vào `studio_course_publication_versions_v1` (khóa: shell, draft, revision). |
| Student mở bài | Server trả bài kèm `version {draftId, revision, publishedAt}` và một **biên nhận có chữ ký** (HMAC, khóa suy từ `RESEARCH_PSEUDONYM_KEY`). Biên nhận gắn với Student, bài và revision, có hạn 14 ngày. |
| Student bấm Check | Gửi lại biên nhận. Server chấm theo **đúng revision đã mở**, lấy từ lịch sử, kể cả khi Teacher đã xuất bản bản mới. Không có lịch sử (chưa áp migration) thì trả 409 "Reload the lesson", không chấm sai. |
| Student Submit | Hoạt động thuộc bài Studio thì bắt buộc có biên nhận hợp lệ. Thiếu, sửa, dùng biên nhận của người khác hoặc của bài khác đều bị từ chối 409. Bài nộp lưu `metadata.lessonVersion = {shellId, draftId, revision, openedAt, currentAtSubmit, currentRevisionAtSubmit}`. |
| Teacher Responses | Mỗi bài nộp hiện "Lesson revision n" và "(published now: m)" nếu bản đang xuất bản đã khác. |
| CSV bài nộp | Cột `lesson_shell_id, lesson_draft_id, lesson_revision, lesson_opened_at, lesson_current_at_submit, lesson_current_revision_at_submit`. |
| Mở lại đúng bản | Teacher hoặc Admin gọi `GET /api/authoring/publish-course?shellId=<lesson_shell_id>&draftId=<lesson_draft_id>&revision=<lesson_revision>`. Student không chọn được bản cũ. |

Bài tĩnh cũ (engine lesson-host) có mã tài nguyên giống ô bài nhưng hoạt động không thuộc bài Studio, nên vẫn nộp theo đường cũ, không có `lessonVersion`.

## 2. Mã nghiên cứu (research_participant_id)

- Mã = `P-` + HMAC-SHA256(`RESEARCH_PSEUDONYM_KEY`, Student ID viết thường)[:20].
- Student ID lấy từ tài khoản đăng nhập (`auth_users.student_id`), **dùng chung cho CSV bài nộp và CSV sự kiện**.
  - Bài nộp: `submissions.student_user_id` → `auth_users`.
  - Sự kiện lớp trực tiếp: `participants.student_user_id` → `users.external_auth_id` → `auth_users`.
  - Dữ liệu cũ không nối được thì dùng mã đã lưu (`student_code` hoặc `participant_code`).
- **Lỗi đã sửa:** trước đây CSV sự kiện so `submissions.student_user_id` (mã tài khoản `auth_users`) với `participants.student_user_id` (mã bảng `users`). Hai mã này khác nhau với Student đăng nhập, nên CSV sự kiện gần như luôn rỗng dù Student đã đồng thuận.

## 3. Điều kiện vào CSV (quy tắc hiện tại, chờ nhóm nghiên cứu xác nhận)

| Dữ liệu | Vào CSV khi | Ghi chú |
|---|---|---|
| Bài nộp | Chính bài nộp đó có `researchConsent = true` | Bài nộp không tick vẫn lưu và Teacher vẫn chấm, nhưng không vào CSV |
| Sự kiện Submit trong Courses (`source=submission`) | Bài nộp tương ứng có đồng thuận | Mỗi sự kiện theo đồng thuận của chính bài nộp đó |
| Sự kiện lớp trực tiếp (`source=live-session`) | Student có **ít nhất một** bài nộp đồng thuận trong lớp đó | **Kể cả sự kiện xảy ra trước lần đồng thuận đầu tiên.** Cột `occurred_before_first_consent` và `first_consent_at` đánh dấu các sự kiện này |

Câu hỏi để nhóm nghiên cứu quyết định:
1. Có giữ sự kiện trước thời điểm đồng thuận không? Nếu không, chỉ cần lọc `occurred_before_first_consent = false` khi phân tích, hoặc đổi điều kiện trong `server/research/export.js`.
2. Nếu Student tick ở bài đầu rồi bỏ tick ở bài sau, thì xem là rút đồng thuận, hay chỉ áp cho từng bài nộp? Mã hiện tại áp theo từng bài nộp, còn sự kiện lớp trực tiếp chỉ cần một lần đồng thuận.
3. Đồng thuận hiện được hỏi ở mỗi lần nộp. Có cần một bản ghi đồng thuận riêng cho mỗi người tham gia (thời điểm, phiên bản câu chữ) không?

Câu chữ hiện dùng: "I agree that my de-identified learning data may be used for research." Đây là **dữ liệu thử**, chờ duyệt câu chính thức.

## 4. Chỉ báo: hệ thống đang thu được gì

| Chỉ báo | Đang thu | Ở đâu | Còn thiếu |
|---|---|---|---|
| Pre-test | **Chưa** | Mock Tests chỉ có một đề QA (`golden-qa-mock-001`), lưu ở `mock_attempts`, không vào CSV nghiên cứu | Đề pre-test thật, gắn lớp và thời điểm, xuất CSV có giả danh và đồng thuận |
| Can thiệp: bài đã dạy | Có, một phần | Bài xuất bản (`studio_course_publications_v1`, lịch sử phiên bản), Assignment (`assignments`), phiên lớp trực tiếp (`sessions`) | Lịch dạy theo tuần, đánh dấu nhóm can thiệp/đối chứng, phương pháp áp dụng cho từng bài |
| Can thiệp: mức độ thực hiện | Có, một phần | Sự kiện lớp trực tiếp: `lesson.opened`, `activity.viewed`, `attempt.checked`, `response.submitted`, `teacher.follow` | Số tiết thực dạy; thời lượng |
| Post-test | **Chưa** | Như pre-test | Như pre-test |
| Kết quả học tập | Có | Bài nộp (`score/max_score`, `rubric_scores`, `graded_at`, `feedback_released_at`), kèm phiên bản bài | Điểm Check trong Courses chỉ trả về màn hình, chưa lưu |
| Tham gia: nộp bài | Có | `assignment.submitted` (CSV sự kiện, `source=submission`), số lần nộp (`attempt_no`) | — |
| Tham gia: lớp trực tiếp | Có | `participants` (`joined_at`, `left_at`), sự kiện theo phiên | — |
| **Tham gia: mở bài khi học độc lập trong Courses** | **Chưa** | Không ghi sự kiện. Chỉ có `lesson_opened_at` trong biên nhận khi Student có nộp bài | Sự kiện `lesson.opened` cho Courses, ngoài phiên lớp |
| **Tham gia: bấm Check khi học độc lập trong Courses** | **Chưa** | Server chấm và trả điểm, không lưu | Sự kiện `attempt.checked` cho Courses, có revision |
| Ý kiến người học (khả dụng, chấp nhận, chất lượng) | Có | `research_feedback` (`usability`, `acceptance`, `quality`, `open_feedback`), có cờ đồng thuận riêng; dùng trong báo cáo lớp | Chưa có trong `/api/research/export` |

Hai sự kiện học độc lập trong Courses (mở bài, Check) **chưa được thêm**, theo chỉ đạo: làm sau khi nhóm nghiên cứu chốt chỉ báo và phạm vi đồng thuận. Khi làm, sẽ dùng chung biên nhận phiên bản để mỗi sự kiện có revision.

## 5. Từ điển cột CSV

**`kind=submissions`:**
- `research_participant_id`, `submission_id`, `assignment_id`, `attempt_no`, `status`
- `submitted_at`, `graded_at`, `feedback_released_at`, `score`, `max_score`, `rubric_scores`
- `title`, `resource_id`, `activity_id`, `rubric_id`, `class_id`
- `lesson_shell_id`, `lesson_draft_id`, `lesson_revision`, `lesson_opened_at`, `lesson_current_at_submit`, `lesson_current_revision_at_submit`

**`kind=events`:**
- `research_participant_id`, `source` (`live-session` | `submission`), `session_id`, `class_id`, `lesson_id`, `activity_id`
- `event_type`, `is_correct`, `score`, `occurred_at`, `submission_id`, `lesson_revision`
- `first_consent_at`, `occurred_before_first_consent`

Không bao giờ xuất: họ tên, Student ID, email, nội dung trả lời, metadata thô.

## 6. Đối chiếu phiên bản bài với CSV

1. Trong CSV bài nộp, lấy `lesson_shell_id`, `lesson_draft_id` và `lesson_revision` của dòng cần kiểm.
2. Mở `GET /api/authoring/publish-course?shellId=…&draftId=…&revision=…` (Teacher hoặc Admin) để lấy đúng nội dung bài, gồm câu hỏi và đáp án của phiên bản đó.
3. `lesson_current_at_submit = false` nghĩa là lúc nộp, bài đã có bản mới hơn (`lesson_current_revision_at_submit`). Bài vẫn được ghi theo bản Student đã mở.
4. `submission_id` có ở cả hai CSV (sự kiện `source=submission`), nên ghép được bài nộp với sự kiện nộp.
