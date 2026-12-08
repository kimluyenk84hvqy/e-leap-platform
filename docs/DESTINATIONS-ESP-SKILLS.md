# Đích soạn, quản lý nội dung Courses và dữ liệu nghiệm thu

Nhánh: `fix/b2-u4-course-studio`, dựa trên `0eb7507`. Bản này thay patch `916a7e3`.

## 1. Đích soạn và đích xuất bản

Mọi đích dùng một dạng mã bài: `<gốc>-uNN-lNN`. Dạng này đã có trong CHECK của
`docs/migrations/20261208_course_publications_any_slot.sql`, nên bảng xuất bản không cần migration mới.

| Khu vực | Hồ sơ khóa (ID) | Gốc cây | Cách xác định bài |
|---|---|---|---|
| Objective First B2, Objective PET B1, LIFE | giữ nguyên | giữ nguyên | Tiến trình chính thức (`course-intelligence-v2.json`) |
| English for Medicine (Y) | `esp-medicine` | `medical-english` | Cây Courses: Unit → Lesson |
| English for Pharmacy (Dược) | `esp-pharmacy` | `english-for-pharmacy` | Cây Courses: Unit → Lesson |
| Advanced Skills (bài giảng) | `adv-listening/-speaking/-reading/-writing` | cùng tên | Mỗi chủ đề có ô bài: uNN = module, lNN = thứ tự |
| Skills Lab (luyện tập) | `lab-listening/-speaking/-reading/-writing` | cùng tên | Như trên |

- Bài chỉ xuất bản được khi ô bài và mọi cấp cha đến gốc đều ở trạng thái published. Studio vẫn cho soạn trước trên bài Draft của chính giáo viên.
- Nhãn Courses: Objective First B2, Objective PET B1, LIFE (Life Intermediate), nhóm ESP gồm English for Medicine (Y) và English for Pharmacy (Dược). Không đổi ID nào. Nhãn LIFE trong Studio giữ là "LIFE".
- Có 129 ô bài kỹ năng sinh sẵn từ cây hiện có. Sau khi sửa cây tĩnh, chạy `node scripts/build-skill-destinations.mjs`. Module chưa có chủ đề thì chưa có ô bài.
- Thẻ kỹ năng `skillTags = {primary, secondary[≤3]}` chỉ dùng để lọc, không đổi đích xuất bản.

## 2. Dữ liệu ESP "TEST" chỉ có trên môi trường nghiệm thu

- Hai khóa ESP có 2 Unit × 2 Lesson thử. Dữ liệu này nằm trong `data/acceptance/esp-test-shells.json`, không nằm trong cây tĩnh.
- Chỉ `/api/research/content` trả dữ liệu này, và chỉ khi `VERCEL_ENV=preview` **và** database đã xác minh là Neon Preview. Trên Production, người học không thấy, Studio không mở được và server không xuất bản vào các bài TEST.

## 3. Quản lý nội dung trên server (Courses)

API: `GET/POST /api/research/content`. Thay đổi được lưu thành overlay trong `platform_shell_state` (scope `global`). Tài nguyên lưu trong `platform_resources_v1`, nhật ký trong `platform_content_audit_v1`. Xem `docs/migrations/20261208_content_management.sql`.
Lệnh PUT toàn bộ danh mục (`/api/research/shells`) đã ngừng (trả 410), vì nó ghi đè thay đổi của Teacher.

| Thao tác | Admin | Teacher (có `STUDIO_EDITOR_EMAILS` và lớp active đúng khu vực) |
|---|---|---|
| Add | Mọi khu vực dạy học | ESP: thêm Unit và Lesson (tự cấp mã ô bài). Kỹ năng: thêm Module hoặc Topic; Topic tự có ô bài, thêm Lesson dưới Topic thì có ô bài mới. Giáo trình B2/PET/LIFE: không thêm Unit hoặc Lesson (theo tiến trình chính thức) |
| Rename, Move, Reorder, Hide, Archive | Mọi shell trừ shell hệ thống | Chỉ mục do chính mình tạo |
| Publish shell | Có | Mục của mình, khi có quyền xuất bản (`STUDIO_PUBLISHER_EMAILS`, hoặc `STUDIO_SKILLS_PUBLISHER_EMAILS` cho kỹ năng) |
| Move | Trong cùng khóa hoặc cùng nhánh kỹ năng | Như Admin. Ô bài Studio không di chuyển được (`SLOT_FIXED`) |
| Add Resource | Có | File thật trong thư viện riêng (PDF, PPTX, ảnh, âm thanh, video) hoặc link https; mặc định Draft |
| Đổi trạng thái tài nguyên | Có | Chỉ tài nguyên của mình (`NOT_OWNER`) |

- Lớp active được tính như sau. ESP và giáo trình: lớp của đúng khóa (`classes.course_id`). Advanced Skills và Skills Lab: bất kỳ lớp active nào.
- Học viên chỉ thấy mục và tài nguyên đã Publish, trong khóa thuộc lớp của mình.
- Nút Open mở file qua server (lưu riêng tư, `nosniff`) hoặc mở link https.

## 4. Đồng thuận nghiên cứu khi Submit trong Courses

Courses Submit có ô "I agree that my de-identified learning data may be used for research.". Ô này mặc định không tick, và giá trị gửi kèm mỗi lần nộp (`researchConsent`).
Câu chữ lấy lại từ câu đồng thuận đang có trên nền tảng. **Nhóm nghiên cứu cần duyệt câu chính thức.**

## 5. Sửa lỗi đi kèm

- Studio của Teacher bị dừng khi mở trang ("unit4CourseSlot is not defined"), từ commit 9b2131d. Đã sửa: nút Publish dùng `courseSlotForLesson()`.
- Học viên LIFE và ESP không thấy thẻ khóa trong My Courses, vì mã lớp (`life`, `esp-medicine`) khác mã thẻ (`life-intermediate`, `medical-english`, `esp-courses`). Đã ánh xạ qua Course Profile registry.

## 6. Bằng chứng trên Neon Preview (không cần SQL)

`GET /api/research/bootstrap` → `contentStorage`, chỉ có trên Preview và không trả giá trị dữ liệu:
- `publicationsSlotCheck`: phải là `any-slot (20261208 applied)`. Kèm định nghĩa CHECK thật.
- `tables`: các bảng đã có.
- `overlayEntries`: số mục overlay. Nếu con số lớn (hàng trăm), đó là bản chụp cũ của Admin; cần xem trước khi nghiệm thu vì nó có thể che nhãn mới.
