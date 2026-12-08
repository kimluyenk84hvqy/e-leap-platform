# B2 U4.1 · Endangered: gỡ chặn xuất bản và bàn giao cho Teacher

Commit cơ sở: `d7e3ca2` (Preview P2). Nháp: `lesson-mwxnq8d5-4iia7`. Đích: `objective-first-b2-u04-l01`.

## 1. Vì sao Studio báo "Publish blocked"

Các điều kiện tìm thấy trong mã, áp cho mọi bài:

| # | Nơi | Thông báo | Điều kiện kích hoạt | Chặn? | Xử lý trong patch |
|---|---|---|---|---|---|
| 1 | Chỉ Studio | "Three-AI authoring, server Publish and live-device QA have not passed. Publishing is disabled." | Ghi cứng; luôn xuất hiện | Có (chỉ Studio) | **Bỏ.** Studio và server dùng chung một cổng: `publish-readiness.js` |
| 2 | Chỉ Studio | "AI-generated lesson requires source verification…" | `pdfAiReview?.teacherApproved !== true`, nên cũng hiện với bài **không** dùng AI | Có (chỉ Studio) | **Sửa:** chỉ áp khi bài thật sự có `pdfAiReview` |
| 3 | Studio + server | "Slide N: Certified template awaiting full visual, runtime and source QA…" | Slide mẫu chứng nhận chưa PASSED. Hai hàng "projection" và "publish" **luôn ở trạng thái chờ**, nên không bao giờ PASSED được | Có | Hàng "publish" không còn chặn (server tự kiểm khi xuất bản). Hàng "projection" đạt khi giáo viên **ghi nhận rà trình chiếu** |
| 4 | Studio + server | "Knowledge 1 · Bloom verb is required" (6 ô) | Khi chuyển sang mẫu Aims, chỉ chép được khối có thẻ `aimSlot`, mà không công cụ nào tạo thẻ đó, nên cả 6 ô rỗng | Có | **Sửa:** tự ánh xạ các mục có nhãn Knowledge · Skills · Attitude. Chỉ điền khi mỗi nhóm có **đúng 2** ý; nếu không, để trống kèm ghi chú |
| 5 | Studio + server | "skills1: start with an observable action verb (Bloom)" | Danh sách động từ thiếu các động từ kỹ năng ngôn ngữ: scan, skim, match, complete, read, write, speak… | Có | **Bổ sung** các động từ hành vi quan sát được trong giảng dạy tiếng Anh |
| 6 | Studio + server | "Slide 2: too many blocks for Cover template (n/5)" | Slide Aims thường (chưa chuyển mẫu) chỉ cho tối đa 5 khối, lại bị gắn nhãn nhầm là "Cover" | Có | **Sửa:** cho tối đa 9 khối (3 nhóm × tiêu đề + 2 ý), nhãn "Aims" |
| 7 | Studio + server | "rubric/criteria missing" | Mọi hoạt động thảo luận, viết, nói, kể cả thảo luận không chấm | Không (cảnh báo) | **Sửa:** chỉ cảnh báo khi hoạt động **có chấm điểm**: viết và nói mặc định có chấm; thảo luận chỉ khi đặt "Graded" hoặc có điểm. Thêm trường "Assessment" trong Studio |
| 8 | Studio + server | "Auditorium: … confirm actual photo, intact crop, source rights" | Có ảnh hiển thị cho học viên | Không (thông tin) | Đưa vào danh sách giáo viên duyệt |
| 9 | Studio + server | "Evidence & Why needs review / quotation not found" | Hoạt động đọc thiếu trích dẫn khớp với bài đọc | Không (cảnh báo) | Đưa vào danh sách giáo viên duyệt |

So sánh trước và sau, trên một nháp mô phỏng đúng dạng U4.1 (bìa, slide Aims có Knowledge · Skills · Attitude, một hoạt động thảo luận):

| Trường hợp | Trước (`d7e3ca2`) | Sau |
|---|---|---|
| Slide 2 dạng thường | Studio chặn 3 mục (#1, #2, #6); server chặn 1 (#6) | Studio và server: không chặn |
| Slide 2 đã chuyển sang mẫu Aims, đã duyệt ánh xạ | Studio chặn 9 (#1, #2, #3, 6 ô #4); server chặn 7 | Còn 1 mục (#3) cho đến khi ghi nhận rà trình chiếu → PASSED → không chặn |

**Danh sách chính xác cho nháp thật** (Codex chạy, chỉ đọc). Đăng nhập Admin trên Preview, mở `GET /api/authoring/lessons?id=lesson-mwxnq8d5-4iia7`, lưu thành `u41.json`, rồi:
```
node scripts/qa/lesson-review-report.mjs u41.json --slot objective-first-b2-u04-l01
```
Script in ra ba phần: bảng **chặn xuất bản**, bảng **mục duyệt** (ghi cả điều kiện kích hoạt và cách xử lý), và **danh sách giáo viên duyệt**. Phần cuối trả lời đúng như server sẽ trả cho ô bài U4.1.

## 2. Slide 2 · Aims: quy trình duyệt trong Studio

1. Mở slide 2 → Properties → **Convert slide to certified aims template**, hoặc mở mẫu đã chuyển sẵn.
2. Đối chiếu 6 ô với bản gốc (mục "Review original source blocks"). Nếu có ghi chú "found N outcomes", điền tay 2 ô của nhóm đó. Giữ đủ 3 nhóm Knowledge · Skills · Attitude.
3. Bấm **Approve source mapping**. Template QA chuyển sang AWAITING QA.
4. Xem slide ở 1920×1080 và 1366×768: chữ đọc được, không bị cắt. Bấm **Record projection review**. Template QA chuyển sang **PASSED**.
5. Save. Mọi chỉnh sửa sau đó tự xóa cả hai bản ghi duyệt, và phải duyệt lại.

## 3. Rubric

- **Không cần rubric:** trắc nghiệm, nối, sắp xếp, phân loại, điền từ (đã có đáp án và điểm); thảo luận và bình chọn không chấm; reveal, flashcards.
- **Cần rubric:** viết, ghi âm nói, và thảo luận có chấm điểm.

Tiêu chí đề xuất cho hoạt động có chấm của U4.1, bám mục tiêu bài (từ vựng về động vật nguy cấp, cấu tạo từ, đọc nối đoạn). Giáo viên duyệt trước khi dùng:

| Tiêu chí | 2 điểm | 1 điểm | 0 điểm |
|---|---|---|---|
| Hoàn thành yêu cầu | Trả lời đủ ý, đúng chủ đề động vật nguy cấp | Thiếu một phần | Lạc đề |
| Từ vựng của bài | Dùng đúng ≥ 3 từ về động vật hoặc bảo tồn | Dùng 1–2 từ | Không dùng |
| Cấu tạo từ | Dùng đúng ≥ 2 từ có hậu tố danh từ/tính từ | Dùng 1 từ | Không dùng hoặc sai |
| Lập luận và dẫn chứng | Nêu ý kiến kèm lý do hoặc ví dụ | Có ý kiến, thiếu lý do | Không có |
| Độ chính xác ngôn ngữ | Lỗi nhỏ, không cản hiểu | Lỗi gây khó hiểu đôi chỗ | Khó hiểu |

## 4. Danh sách giáo viên duyệt

Không mục nào được đánh dấu "đã xác minh" nếu không có bằng chứng. Các loại mục:
- **image**: ảnh thật, nguồn ảnh, quyền sử dụng, cách cắt ảnh, mô tả ảnh.
- **answer**: đáp án khớp nguồn gốc.
- **evidence**: trích dẫn có trong bài đọc, lý do hợp lý.
- **interaction**: Student trả lời → Check → điểm; Reset; Submit vào Responses.
- **rubric**: tiêu chí phù hợp, hoặc xác nhận hoạt động không chấm.
- **template**: ánh xạ và rà trình chiếu của slide mẫu chứng nhận.

Danh sách đầy đủ theo từng slide là phần cuối của báo cáo ở mục 1.

## 5. Quyền Teacher và bàn giao nháp

- **Phiên hiện tại là Admin.** Nhãn "Teacher" trong Studio là chế độ xem trước, không phải tài khoản. Muốn kiểm Teacher thật, phải **đăng nhập bằng tài khoản Teacher**.
- **Điều kiện để Teacher xuất bản được vào U4.1:**
  - tài khoản Teacher đang active;
  - email nằm trong `STUDIO_EDITOR_EMAILS`, và trong `STUDIO_PUBLISHER_EMAILS` hoặc `STUDIO_B2_PUBLISHER_EMAILS`;
  - là giáo viên của một lớp active có `course_id = objective-first-b2` (lớp thử B2);
  - mở **nháp của chính mình**.
- **Nháp `lesson-mwxnq8d5-4iia7` thuộc Admin, nên Teacher không mở được.** Cách bàn giao: Admin mở nháp trong Studio → **Copy to Teacher…** → nhập email Teacher.
  - Server tạo nháp mới thuộc Teacher (revision 1), ghi `copiedFrom = {draftId, revision, by, at}`.
  - Nháp gốc và lịch sử giữ nguyên.
  - `copiedFrom` chỉ server đặt được; lưu nháp không thêm hay đổi được trường này.
- **Nếu Admin đã xuất bản U4.1 trước đó:** bản sao của Teacher được thay vào ô bài **một lần**, nhờ luật dòng dõi `copiedFrom`. Lịch sử phiên bản giữ cả hai nháp; nháp gốc không giành lại được ô bài.
- **Tài khoản cần đăng nhập** (không gửi mật khẩu qua chat):
  - Admin: để sao chép bàn giao;
  - Teacher B2 của lớp thử: để mở bản sao, duyệt và xuất bản;
  - hai Student của lớp thử: cho ca R1/R2.

## 6. Thứ tự trên Preview

1. Triển khai patch này.
2. Admin: chạy báo cáo ở mục 1 cho nháp thật → sửa các mục **chặn**, nếu còn.
3. Admin: **Copy to Teacher…** → Teacher B2 của lớp thử.
4. Teacher: mở bản sao (`/studio/?serverDraft=<id mới>&lessonShell=objective-first-b2-u04-l01`) → duyệt slide 2 theo mục 2 → xử lý rubric và danh sách duyệt → Quality Check không còn mục chặn → **Publish candidate**.
   Bằng chứng: phản hồi `ok: true`, `revision`, `versionRecorded: true`, và ảnh Courses → Unit 4 → U4.1.
5. Tiếp tục `docs/qa/ACCEPTANCE-RUN-P2-VERSIONS.md` phần B (R1 → R2, hai Student, Responses, CSV).
