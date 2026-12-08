# Ca nghiệm thu Preview: phiên bản bài, mã nghiên cứu và đồng thuận (patch P2)

Chạy **sau** `ACCEPTANCE-RUN-P0-P2.md` (patch P1). Patch P2 dựa trên `c0942e1`.

## 0. Chuẩn bị

1. Áp patch P2 và đưa lên Preview. Ghi commit và URL bản triển khai.
2. Áp `docs/migrations/20261209_course_publication_versions.sql` trên Neon Preview (host `ep-square-term-b35ucjfc`).
3. `GET /api/research/bootstrap`. Kỳ vọng: `contentStorage.tables` có `studio_course_publication_versions_v1`.
4. Preview cần `RESEARCH_PSEUDONYM_KEY` (hoặc `E_LEAP_SESSION_SECRET`). Không có khóa này thì không cấp được biên nhận và không xuất CSV được.

Vai trò như ca P1: Teacher B2 (lớp thử), Student A, Student B (cùng lớp, không phải TEST001), Teacher của lớp khác.

## 1. Đổi phiên bản trong lúc Student đang làm

| # | Vai trò | Thao tác | Kỳ vọng / bằng chứng |
|---|---|---|---|
| 1 | Teacher B2 | Xuất bản U4.1 (`objective-first-b2-u04-l01`); ghi revision **R1** | Phản hồi publish có `versionRecorded: true` |
| 2 | Teacher B2 | Tạo Assignment cho lớp thử: `resource_id = objective-first-b2-u04-l01`, `activity_id` = id một hoạt động trắc nghiệm có trong cả R1 và R2 | Có Assignment active |
| 3 | Student A | Mở U4.1 trong Courses, **chưa** nộp | `<article class="lesson-canvas" data-lesson-revision="R1">` |
| 4 | Teacher B2 | Sửa **đáp án đúng** của hoạt động đó → Save → Publish candidate; ghi revision **R2** | Xuất bản thành công |
| 5 | Student A | Không tải lại trang. Làm hoạt động theo đáp án của **R1** → Check | Đúng (chấm theo R1) |
| 6 | Student A | Tick đồng thuận → Submit | "Submitted · Attempt 1" |
| 7 | Student B | Mở U4.1 (nhận R2) → làm → **không** tick → Submit | "Submitted · Attempt 1" |
| 8 | Teacher B2 | Responses của Assignment | Thấy **cả hai** bài. A: "Lesson revision R1 (published now: R2) · Research consent". B: "Lesson revision R2" |
| 9 | Student A | Gửi lại Submit bằng biên nhận đã sửa (qua DevTools) | 409 `LESSON_VERSION_INVALID` |

## 2. CSV nghiên cứu từ chính lượt trên

| # | Vai trò | Thao tác | Kỳ vọng |
|---|---|---|---|
| 1 | Teacher B2 | `GET /api/research/export?kind=submissions&classId=<lớp thử>&format=csv` | Chỉ có **một** dòng, của Student A, với `lesson_revision = R1`, `lesson_current_at_submit = false`, `lesson_current_revision_at_submit = R2`. Không có Student B. |
| 2 | Teacher B2 | `…kind=events…&format=csv` | Có dòng `source=submission`, `event_type=assignment.submitted`, cùng `submission_id` và cùng `research_participant_id` với dòng ở bước 1. Không có dòng của B. |
| 3 | (tùy chọn) | Student A vào một phiên lớp trực tiếp của lớp thử **trước** khi nộp, làm một hoạt động; rồi xuất lại events | Có dòng `source=live-session` cùng `research_participant_id`, với `occurred_before_first_consent = true` |
| 4 | Admin | Xuất không có `classId` | Như trên, với mọi lớp |
| 5 | Teacher lớp khác | `classId` của lớp thử | 403 |
| 6 | Teacher B2 | `GET /api/authoring/publish-course?shellId=objective-first-b2-u04-l01&draftId=<lesson_draft_id>&revision=R1` | Trả đúng bài R1, gồm đáp án cũ; `version.current = false` |

Ghi bằng chứng gồm commit, URL, vai trò, kết quả và CSV đã giả danh. Không ghi mật khẩu, cookie hay token, và không lưu biên nhận vào tài liệu.
