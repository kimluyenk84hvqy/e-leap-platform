# Dữ liệu nghiên cứu: phiên bản bài, mã nghiên cứu, đồng thuận và chỉ báo

Patch P2: commit `9b973b6` và bản sửa nối tiếp, dựa trên P1 `c0942e1`. Migration `docs/migrations/20261209_course_publication_versions.sql` **phải được áp trước khi triển khai P2**; nếu chưa áp, mọi lần xuất bản sẽ bị từ chối và không có gì được xuất bản.

## 1. Phiên bản bài Student đã làm

| Bước | Hệ thống làm gì |
|---|---|
| Teacher xuất bản | Bản công bố (`studio_course_publications_v1`) và bản lưu lịch sử (`studio_course_publication_versions_v1`, khóa `shell_id + draft_id + revision`, kèm nội dung) được ghi **trong cùng một câu lệnh SQL**, tức một giao dịch. Chỉ báo thành công khi cả hai đã lưu. Ghi lịch sử lỗi thì không có gì được xuất bản, và API trả 503 `HISTORY_UNAVAILABLE`. Hai lần xuất bản sát nhau được khóa dòng xếp thứ tự; bản cũ hơn không ghi đè được bản mới. |
| Student mở bài | Server trả bài kèm `version {draftId, revision, publishedAt}` và một **biên nhận có chữ ký** (HMAC, khóa suy từ `RESEARCH_PSEUDONYM_KEY`). Biên nhận gắn với Student, bài và revision, có hạn 14 ngày. |
| Student bấm Check | Gửi lại biên nhận. Server chấm theo **đúng revision đã mở**, lấy từ lịch sử, kể cả khi Teacher đã xuất bản bản mới. Không có lịch sử (chưa áp migration) thì trả 409 "Reload the lesson", không chấm sai. |
| Student Submit | Hoạt động thuộc bài Studio thì bắt buộc có biên nhận hợp lệ. Server kiểm thêm hai điều: phiên bản đó **còn truy xuất được** (nếu không: `LESSON_VERSION_UNAVAILABLE`), và **có đúng hoạt động được giao**, hiển thị và tương tác được (nếu không: `ACTIVITY_NOT_IN_VERSION`). Bài nộp lưu `metadata.lessonVersion = {shellId, draftId, revision, openedAt, currentAtSubmit, currentRevisionAtSubmit}`. |
| Ảnh trong bài | URL ảnh ghi rõ phiên bản (`draftId`, `revision`). Teacher thay hoặc bỏ ảnh ở R2 thì Student đang làm R1 vẫn thấy ảnh R1, kể cả khi ảnh đó đã được lưu trữ (archive) trong thư viện. |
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

## 3. Điều kiện vào CSV (mặc định tạm thời, đã áp dụng)

| Dữ liệu | Vào CSV khi |
|---|---|
| Bài nộp Courses | Chính bài nộp đó có `researchConsent = true`. Xét riêng cho từng bài nộp |
| Sự kiện Submit trong Courses (`source=submission`) | Bài nộp tương ứng có đồng thuận |
| Sự kiện Live Class (`source=live-session`) | Student đã có bài nộp đồng thuận **trong cùng lớp**, và sự kiện xảy ra **từ thời điểm đồng thuận hợp lệ đầu tiên trở đi**. Sự kiện trước thời điểm đó không bao giờ được xuất. |

- Cột `consent_since` ghi mốc đồng thuận dùng để xét. Với Live Class, đó là bài nộp đồng thuận đầu tiên trong lớp; với sự kiện Submit, đó là thời điểm nộp chính bài đó.
- Bài nộp không tick vẫn lưu, Teacher vẫn thấy trong Responses và chấm được, nhưng không vào CSV.
- Câu chữ đồng thuận hiện dùng là **dữ liệu thử**: "I agree that my de-identified learning data may be used for research."

### Đề xuất để nhóm nghiên cứu chốt

1. **Một bản ghi đồng thuận riêng** cho mỗi người tham gia trong từng nghiên cứu. Bản ghi có: mã nghiên cứu, mã người tham gia, thời điểm, phạm vi (lớp, khóa, loại dữ liệu) và phiên bản câu chữ. Khi đó, mọi điều kiện xuất CSV xét theo bản ghi này, thay cho ô tick ở từng bài nộp.
2. **Ô bỏ chọn ở một bài nộp** chỉ có nghĩa là bài đó chưa được đồng ý đưa vào nghiên cứu. Nó không rút đồng thuận chung.
3. **Rút đồng thuận toàn nghiên cứu** là một thao tác riêng, có thời điểm, kèm quy tắc rõ ràng cho dữ liệu đã xuất trước đó: giữ, đánh dấu, hay xóa ở lần xuất sau.
4. Sau khi chốt: thêm bảng đồng thuận (migration mới), màn hình đồng thuận và rút đồng thuận, và chuyển các điều kiện CSV sang bảng này.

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
- `consent_since`

Không bao giờ xuất: họ tên, Student ID, email, nội dung trả lời, metadata thô.

## 6. Đối chiếu phiên bản bài với CSV

1. Trong CSV bài nộp, lấy `lesson_shell_id`, `lesson_draft_id` và `lesson_revision` của dòng cần kiểm.
2. Mở `GET /api/authoring/publish-course?shellId=…&draftId=…&revision=…` (Teacher hoặc Admin) để lấy đúng nội dung bài, gồm câu hỏi và đáp án của phiên bản đó.
3. `lesson_current_at_submit = false` nghĩa là lúc nộp, bài đã có bản mới hơn (`lesson_current_revision_at_submit`). Bài vẫn được ghi theo bản Student đã mở.
4. `submission_id` có ở cả hai CSV (sự kiện `source=submission`), nên ghép được bài nộp với sự kiện nộp.
