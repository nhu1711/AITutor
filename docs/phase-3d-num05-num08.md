# Phase 3D — NUM-05 đến NUM-08

> Cập nhật: NUM-05–08 đã có code tích hợp database và migration V16; xem [tài liệu tích hợp NUM-04–08](phase-num04-num08-database-integration.md). Các mô tả mock bên dưới là trạng thái Phase 3D trước tích hợp.

Catemy có topic `TOP-NUM20` với NUM-05–07; NUM-08 nằm trong topic `TOP-TENS-UNITS` (Chục và đơn vị – Làm quen với số có hai chữ số). NUM-06 có 10 câu đọc thành tiếng với thứ tự không có hai số liền kề; NUM-07 có 8 câu xen kẽ viết tay hai chữ số và nối hình với số. Các lesson còn lại có 8 câu Practice; mỗi lesson có học liệu văn bản/TTS, video `NONE`, bốn Hint tuần tự và hai bộ Assessment.

Các dạng mới `MATCHING` và `SORTING` là dữ liệu-driven; sorting chỉ nộp khi học sinh nhấn **Kiểm tra**. NUM-08 drag-to-zone xác nhận đúng mười que nằm trong vùng `1 chục`. Recognition và handwriting tái dùng adapter Phase 3B; số hai chữ số tiếp tục dùng hai canvas. Assessment không có Hint và vẫn lưu draft/snapshot qua MSW mock store.

## Cấu trúc và tiên quyết

| Skill | Lesson | Yêu cầu cần đạt | Tiên quyết |
| --- | --- | --- | --- |
| NUM-05 | Đếm đối tượng trong phạm vi 20 | M1-N01 | NUM-01 |
| NUM-06 | Đọc số trong phạm vi 20 | M1-N01 | NUM-02, NUM-05 |
| NUM-07 | Viết/chọn trong phạm vi 20 | M1-N01 | NUM-03, NUM-06 |
| NUM-08 | Một nhóm mười | M1-N02 | NUM-05 |

Tiên quyết là metadata khuyến nghị, không khóa bài học. NUM-05 có tám câu chọn đáp án hoặc kéo đồ vật; NUM-08 có tám câu xen kẽ gom que và phân loại một nhóm đủ/chưa đủ một chục. Các que phân loại không đánh số bên dưới để trẻ tự đếm.

Giao diện nối NUM-07 có hai cột, điểm nối, đường SVG, thao tác kéo và chạm chọn; các thẻ số hiển thị theo thứ tự đảo. Thay đổi cặp chỉ cập nhật câu trả lời, học sinh vẫn phải bấm nút lưu/kiểm tra. Các quy tắc rút kinh nghiệm về căn điểm nối, pointer capture và kiểm tra thực tế được ghi tại `.agent/rules/frontend.md`.

## Giới hạn cần lưu ý

- Mỗi skill có hai biến thể Assessment năm câu, xoay vòng theo session. Các câu hiện sao chép nội dung Practice với ID khác; **chưa phải bộ câu hỏi độc lập về nội dung**. Cần biên soạn câu khác trước khi coi đây là bằng chứng đánh giá độc lập.
- Mastery hiện dùng chung `evaluateAssessmentEvidence`, chưa có chính sách riêng hoàn chỉnh cho NUM-05–08. Nhánh nhận diện yêu cầu 11 câu cùng loại để xét ngưỡng hiện có, còn đề NUM-06/07 có năm câu. Logic bằng chứng đếm cũng cần rà soát cho câu trắc nghiệm và phân loại. Không coi chọn đúng là bằng chứng đã đọc thành tiếng, viết tay hoặc đếm từng vật.
- Bảng nhận diện hỗ trợ tên tiếng Việt và chữ số 0–20, gồm `mười lăm` và biến thể `mười năm`. Mic cần sự đồng ý theo session tab; lỗi hoặc kết quả không rõ cần thử lại. Mô hình chữ viết nhận diện từng chữ số riêng lẻ.
- Các ngưỡng và chất lượng nhận diện chưa được giáo viên hoặc thử nghiệm thực tế xác thực. Cần kiểm tra kéo nối bằng chuột, bàn phím, cảm ứng và trên nhiều kích thước màn hình; chưa khẳng định đã kiểm tra thiết bị thật.
- Lần kiểm tra gần nhất ghi nhận sáu kiểm thử tập trung về dữ liệu và nhận diện số chạy thành công. Typecheck, lint và build cần được xác nhận lại; không suy ra thành công từ việc lệnh được khởi chạy.

## Tệp liên quan

- `frontend/src/features/learning/data/withinTwentyData.ts`: lesson, học liệu, bài tập, bộ đề và gợi ý.
- `frontend/src/features/learning/components/CardInteractions.tsx`: giao diện nối và phân loại.
- `frontend/src/features/learning/components/ExerciseRenderer.tsx`: tích hợp tương tác và luồng nộp bài.
- `frontend/src/features/learning/recognition/` và `domain/vietnameseNumbers.ts`: nhận diện, TTS và chuẩn hóa số.
- `frontend/src/mocks/handlers.ts`, `learningStore.ts` và `domain/mastery.ts`: API mock, chấm điểm, session và mastery.

Phase này không thêm migration, lưu dữ liệu học vào PostgreSQL hay thay đổi authentication.

## Chuẩn bị tích hợp database

Bộ chấm backend nhận cả `matchingLeftCards` / `matchingRightCards` theo hợp đồng hiển thị của frontend và các trường legacy `leftCards` / `rightCards`. Đáp án nối nằm riêng trong answer key phía server.

Các policy backend `num05-v1`–`num08-v1` là ngưỡng thử nghiệm cho đề đủ năm câu: từ 4/5 là ứng viên MASTERED, 3/5 NEARLY_MASTERED, còn lại DEVELOPING. NUM-05 yêu cầu ít nhất một tương tác kéo đúng; NUM-07 yêu cầu ít nhất hai representation; NUM-08 yêu cầu cả hai điều kiện. Backend xác thực cấu trúc đề trước khi bắt đầu: tổng hợp representation đếm toàn bộ câu, và tương tác kéo không chứng minh trẻ đếm thành tiếng. NUM-06/07 sử dụng nhận diện do client báo, chưa được xác minh.
