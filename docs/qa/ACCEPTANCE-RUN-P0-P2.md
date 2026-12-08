# Ca nghiệm thu P0 và P2 trên Preview (bàn giao cho Codex)

Mục đích: chứng minh một lượt thật **Teacher lưu và xuất bản → Student mở, Check, Submit → Teacher thấy trong Responses/Progress**, rồi xuất CSV nghiên cứu từ **chính lượt đó**, có và không có đồng thuận.
Ghi cho từng bước: commit, URL, vai trò, kết quả (Đạt / Chưa đạt / Bị chặn), bằng chứng (ảnh hoặc JSON rút gọn, không chứa mật khẩu, cookie, token hay chuỗi kết nối).

## 0. Chuẩn bị

| Mục | Giá trị |
|---|---|
| Nhánh / commit | `fix/b2-u4-course-studio`, commit tạo từ patch `eleap-master-pass-p1.patch.txt` trên `0eb7507` |
| Preview | `https://e-leap-platform-git-fix-b2-u4-course-studio-kimluyenk84hvqy.vercel.app`. Ghi lại URL bản triển khai cụ thể (`…-<hash>-kimluyenk84hvqy.vercel.app`). |
| Database | Neon Preview, host `ep-square-term-b35ucjfc` |
| Biến môi trường Preview | `STUDIO_EDITOR_EMAILS` và `STUDIO_PUBLISHER_EMAILS` có email Teacher thử; tùy chọn `STUDIO_SKILLS_PUBLISHER_EMAILS` |

Tài khoản theo vai trò: chủ dự án cấp và tự đăng nhập khi hệ thống yêu cầu. Không ghi mật khẩu vào tài liệu.

| Vai trò | Điều kiện |
|---|---|
| Admin | Tài khoản Admin Preview |
| Teacher B2 | Trong `STUDIO_EDITOR_EMAILS` và `STUDIO_PUBLISHER_EMAILS`; dạy một lớp active `objective-first-b2` (lớp thử) |
| Student A | Thành viên active của lớp thử B2. **Không** dùng TEST001, vì TEST001 bỏ qua kiểm tra lớp |
| Student B | Như A; nộp **không** tick đồng thuận |
| Student C | Không thuộc lớp B2 (để thử từ chối) |
| Teacher ESP Y, Teacher ESP Dược | Mỗi người dạy một lớp active `esp-medicine` hoặc `esp-pharmacy` |

## 1. Kiểm môi trường (Admin)

1. `GET /api/research/bootstrap`. Kỳ vọng: `previewDatabaseBindingVerified: true` và `contentStorage.publicationsSlotCheck = "any-slot (20261208 applied)"`. Ghi `publicationsSlotCheckDefinition`, `tables` và `overlayEntries`.
2. `GET /api/research/content`. Kỳ vọng: `acceptance: true`, `storage: true`, và có 12 mục `testContent`.

## 2. P0: U4.1 chạy thật

| # | Vai trò | Thao tác | Kỳ vọng |
|---|---|---|---|
| 1 | Teacher B2 | Courses → Objective First B2 → Unit 4 → U4.1 → **Author in Studio** (`/studio/?lessonShell=objective-first-b2-u04-l01`) | Studio mở, không có lỗi; trạng thái "Saved on Preview server · revision n" |
| 2 | Teacher B2 | Sửa một chữ → Save → tải lại trang | Revision tăng; nội dung vẫn còn |
| 3 | Teacher B2 | Publish candidate → xác nhận | "Objective First B2 publication saved." |
| 4 | Teacher B2 hoặc Admin | Assignments → tạo Assignment cho lớp thử: `resource_id = objective-first-b2-u04-l01`, `activity_id` = id của block hoạt động trong bài đã xuất bản | Có Assignment active; Student thấy nút Submit ở đúng hoạt động đó |
| 5 | Student A | Courses → B2 → Unit 4 → U4.1 → làm một hoạt động → **Check** | Hiện "Score x/y" |
| 6 | Student A | Tick ô đồng thuận → **Submit** | "Submitted · Attempt 1" |
| 7 | Student B | Làm bài, **không** tick → Submit | "Submitted · Attempt 1" |
| 8 | Student C | Mở cùng URL bài | 403: cần membership B2 |
| 9 | Teacher B2 | Submissions/Responses và Progress của lớp thử | Thấy hai bài nộp của A và B, đúng U4.1; chấm và gửi feedback được |
| 10 | Teacher B2 | Publish lại bằng revision cũ hơn (mở bản nháp cũ ở tab khác) | Bị từ chối (409); bài đã xuất bản không đổi |
| 11 | Teacher ESP Y | Thử xuất bản một nháp vào `objective-first-b2-u04-l01` | 403: không dạy lớp B2 |

Rà giao diện ở 1366×768 và 1920×1080, trong Studio, Presentation và Courses:
- 13 slide của U4.1: bìa ghi TS. Nguyễn Thị Kim Luyến & TS. Nguyễn Thị Tuyết Mai; Aims gồm Knowledge · Skills · Attitude; dùng thang chữ chung; Evidence & Why; các dạng MCQ, true/false, multi, matching, ordering, categorising.
- Một bài PET B1 và một bài LIFE.

## 3. P1 trên Preview (quản lý nội dung)

| # | Vai trò | Thao tác | Kỳ vọng |
|---|---|---|---|
| 1 | Teacher ESP Y | Courses → ESP → English for Medicine (Y) → + Add Unit → + Add Lesson → + Add Resource (file PDF) | Mã `medical-english-u03` và `-u03-l01`; tài nguyên ở Draft |
| 2 | Teacher ESP Y | Mở bằng trình duyệt hoặc phiên khác | Vẫn thấy Unit, Lesson và tài nguyên |
| 3 | Teacher ESP Y | Manage → Publish (Lesson, rồi Unit) → Publish tài nguyên → Author in Studio → Save → Publish candidate | Xuất bản vào `medical-english-u03-l01` |
| 4 | Teacher ESP Dược | Mở khóa English for Medicine (Y) | Không có nút Add, Manage hay Add Resource |
| 5 | Teacher ESP Dược | Làm như bước 1 trong English for Pharmacy (Dược) | Xuất bản vào `english-for-pharmacy-uNN-lNN` |
| 6 | Teacher kỹ năng | Advanced Skills → Writing → Paragraph Writing → + Add Topic; và Skills Lab → Listening → Core → + Add Practice Topic | Mỗi Topic có ô bài `adv-writing-u02-lNN` / `lab-listening-u01-lNN` và Author in Studio đúng nhánh |
| 7 | Teacher khác | Đổi trạng thái tài nguyên của Teacher ESP Y bằng API | 403 `NOT_OWNER` |

## 4. P2: dữ liệu nghiên cứu từ chính lượt ở mục 2

1. Teacher B2: `GET /api/research/export?kind=submissions&classId=<lớp thử>&format=csv`. Kỳ vọng: có dòng của Student A (mã giả danh `P-…`), **không** có Student B, không có họ tên hay mã sinh viên.
2. Admin: chạy cùng lệnh không có `classId`. Kỳ vọng như trên với mọi lớp.
3. `kind=events`: chỉ có sự kiện của người đã đồng thuận.
4. Teacher của lớp khác chạy với `classId` của lớp thử. Kỳ vọng: 403.
5. Lưu CSV (đã giả danh) làm bằng chứng. Đối chiếu `submission_id`, `assignment_id` và `submitted_at` với bước 6 ở mục 2.

Giới hạn đã biết, cần ghi vào báo cáo:
- Bài nộp chưa lưu revision của bài đã xuất bản.
- Courses chưa ghi sự kiện mở bài (lesson.opened) hay attempt.checked.
- Câu đồng thuận đang dùng lại câu của nền tảng, chờ nhóm nghiên cứu duyệt.
