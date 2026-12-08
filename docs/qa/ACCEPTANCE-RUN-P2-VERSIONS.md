# Ca nghiệm thu P2: phiên bản bài, mã nghiên cứu, đồng thuận (Postgres thật và Preview)

Thứ tự: P1 (`c0942e1`) lên Preview và chạy xong `ACCEPTANCE-RUN-P0-P2.md` → **A** (nhánh Neon thử) → **B** (Preview).
Patch P2 gồm hai commit nối tiếp trên `c0942e1`: `9b973b6` và bản sửa (commit mới nhất).
Ghi bằng chứng: commit, URL, vai trò, kết quả, CSV đã giả danh. **Không** ghi chuỗi kết nối, mật khẩu, cookie, token hay biên nhận.

## A. Postgres thật trên một nhánh Neon thử (không đụng Preview)

1. Trong Neon (dự án `jolly-water-29205068`), tạo **một nhánh mới** từ nhánh Preview `br-holy-surf-b3fhwfih`. Gói miễn phí cho phép tạo nhánh. Ghi lại **endpoint id** của nhánh mới (dạng `ep-…`, xem trong Neon console) và lấy chuỗi kết nối của chính nhánh đó.
2. **Xác nhận đúng nhánh thử**, trước mọi thao tác ghi:
   - endpoint id **khác** `ep-square-term-b35ucjfc` (Preview);
   - tên nhánh là nhánh vừa tạo, không phải `br-holy-surf-b3fhwfih`;
   - chuỗi kết nối chứa đúng endpoint id đó.
3. Trên nhánh thử, chạy `docs/migrations/20261209_course_publication_versions.sql`. Ghi số dòng đã chép (backfill).
4. Ở thư mục repo đã áp P1 và P2, chạy `npm install` rồi:
   ```
   ELEAP_QA_BRANCH_DATABASE_URL=<chuỗi của nhánh thử> ELEAP_QA_EXPECT_ENDPOINT=<endpoint id ở bước 1> \
   RESEARCH_PSEUDONYM_KEY=<giá trị thử bất kỳ> \
   node --experimental-vm-modules scripts/qa/p2-postgres-check.mjs --confirm-throwaway-branch
   ```
   Script dừng ngay (mã 2) nếu:
   - thiếu `ELEAP_QA_EXPECT_ENDPOINT`;
   - endpoint là Preview;
   - chuỗi kết nối thuộc endpoint khác với endpoint đã khai;
   - host không phải Neon.

   Trước khi ghi, script in ra endpoint, database và role đang kết nối; Codex đối chiếu dòng này với bước 2.
   Ca 9 đổi tên bảng lịch sử **bên trong một giao dịch luôn được hoàn tác** (ROLLBACK). Nếu script dừng giữa chừng hay mất kết nối, Postgres cũng tự hoàn tác, nên bảng không bao giờ bị kẹt ở tên tạm. Phiên khác không bao giờ thấy bảng biến mất. `lock_timeout = 5s` chỉ giới hạn thời gian **script chờ lấy khóa**. Khi script đã giữ khóa, các phiên khác đụng vào bảng này phải chờ đến lúc `ROLLBACK`; bình thường việc này chưa tới một giây.
   Script chỉ tạo dòng QA và tự xóa khi xong; thêm `--keep` nếu muốn giữ lại để soi.
5. Kỳ vọng **22/22 PASS**: các mục 1–7, 8a, 8b, 9–21, đúng theo tên in ra của script.

| # | Kiểm |
|---|---|
| 1 | Xuất bản R1: bản công bố và lịch sử cùng lưu, cùng nội dung |
| 2 | Hai lần xuất bản **đồng thời** lần đầu cho R1 (ô bài QA thứ hai): **cả hai** đều thành công cho revision 1, và bảng lịch sử có **đúng một** dòng cho revision đó |
| 3 | R2 xuất bản; R1 vẫn lấy được từ lịch sử |
| 4 | Bản cũ hơn không ghi đè bản mới (bản công bố vẫn là R2) |
| 5 | A mở R1, Teacher xuất bản R2, A nộp q1: lưu đúng R1, ghi rõ không còn là bản đang xuất bản |
| 6 | A nộp q3 (đã bỏ ở R2) bằng biên nhận R1: được nhận |
| 7 | B nộp q3 bằng biên nhận R2: bị từ chối (`ACTIVITY_NOT_IN_VERSION`) |
| 8a | Hoạt động Studio nộp không có biên nhận: bị từ chối (`LESSON_VERSION_REQUIRED`) |
| 8b | B nộp q1 trên R2, không đồng thuận: được nhận |
| 9 | Bảng lịch sử tạm vắng (trong giao dịch hoàn tác) → xuất bản thất bại, **không** đổi bản công bố, tên bảng được khôi phục |
| 10 | Bảng có lại → xuất bản R3 thành công |
| 11 | JSON bài nộp: chỉ hai bài của A, đều R1 |
| 12 | JSON sự kiện: sự kiện Live Class của A **sau** đồng thuận và hai sự kiện nộp bài của A. Không có sự kiện trước đồng thuận, không có gì của B |
| 13 | JSON: A có một mã nghiên cứu duy nhất |
| 14 | JSON không chứa Student ID hay họ tên |
| 15 | Teacher lớp khác bị từ chối xuất CSV lớp này (403) |
| 16 | Responses của Teacher thấy cả A và B |
| 17 | **File CSV bài nộp** (`format=csv`): kiểu `text/csv`; header đủ cột, gồm `lesson_revision` và các cột phiên bản; đúng 2 dòng (chỉ A); `lesson_revision = 1`; `lesson_current_at_submit = false`; `lesson_current_revision_at_submit = 2` |
| 18 | **File CSV sự kiện**: header đủ cột (`source`, `submission_id`, `lesson_revision`, `consent_since`…); chỉ có sự kiện Live Class sau đồng thuận và hai sự kiện nộp bài của A; **không** có sự kiện trước đồng thuận, **không** có gì của B |
| 19 | Mã nghiên cứu trong hai file CSV là một, trùng với bản JSON. Mỗi dòng bài nộp ghép được với sự kiện nộp bài qua `submission_id` |
| 20 | Hai file CSV không chứa Student ID, họ tên hay bất kỳ dữ liệu nào của B |
| 21 | Bàn giao: Admin sao chép nháp đã xuất bản cho Teacher; bản sao của Teacher xuất bản thay vào ô bài (luật dòng dõi `copiedFrom`, chạy bằng SQL thật); lịch sử giữ cả hai nháp; nháp gốc không giành lại được ô bài |

6. Dán phần in ra của script vào báo cáo; phần này không chứa bí mật. Xong thì xóa nhánh thử.

## B. Preview (sau khi A đạt)

1. Áp `20261209_course_publication_versions.sql` trên Preview (host `ep-square-term-b35ucjfc`), **trước** khi triển khai P2.
2. Triển khai P2. Gọi `GET /api/research/bootstrap` và kiểm `contentStorage.tables` có `studio_course_publication_versions_v1`.
3. Chạy luồng thật:

| # | Vai trò | Thao tác | Kỳ vọng |
|---|---|---|---|
| 1 | Teacher B2 | Xuất bản U4.1 (R1). Bài có một ảnh và ít nhất hai hoạt động trắc nghiệm X, Y | Phản hồi có `versionRecorded: true` |
| 2 | Teacher B2 | Giao hai Assignment cho lớp thử: hoạt động X và hoạt động Y | Có 2 Assignment active |
| 3 | Student A | Mở U4.1, chưa nộp | `data-lesson-revision="R1"`; ảnh hiện |
| 4 | Teacher B2 | Thay ảnh, đổi đáp án X, **bỏ** Y → Xuất bản (R2) | Thành công |
| 5 | Student A | Không tải lại trang. Chuyển slide | Ảnh **R1** vẫn hiện |
| 6 | Student A | Làm X theo đáp án R1 → Check | Đúng |
| 7 | Student A | Tick đồng thuận → Submit X; Submit Y | Cả hai được nhận |
| 8 | Student B | Mở bài (R2) → Submit X, **không** tick | Được nhận |
| 9 | Teacher B2 | Responses | Thấy A (revision R1, "published now: R2", Research consent) và B (R2) |
| 10 | Teacher B2 | CSV `kind=submissions&classId=…` | Chỉ hai dòng của A, `lesson_revision = R1` |
| 11 | Teacher B2 | CSV `kind=events&classId=…` | Hai dòng `source=submission` của A, cùng mã nghiên cứu với CSV bài nộp |
| 12 | Teacher B2 | `GET /api/authoring/publish-course?shellId=objective-first-b2-u04-l01&draftId=<lesson_draft_id>&revision=R1` | Trả đúng nội dung R1 |
| 13 | Teacher lớp khác | CSV với `classId` của lớp thử | 403 |
