# Phase 3C — NUM-04: Sắp thứ tự số trong phạm vi 10

> Cập nhật: NUM-04 đã có code tích hợp database và migration V16; xem [tài liệu tích hợp NUM-04–08](phase-num04-num08-database-integration.md). Các mô tả mock bên dưới là trạng thái Phase 3C trước tích hợp.

## Phạm vi

NUM-04 thuộc Toán lớp 1 → Các số từ 0 đến 10. Bài học `lesson-num-order` gắn với kỹ năng `skill-num-04`, yêu cầu cần đạt `M1-N01`; kỹ năng tiên quyết là `NUM-02`. Nội dung gồm số đứng trước/sau, số còn thiếu và sắp xếp tăng hoặc giảm trong phạm vi 0–10.

Phần học chạy bằng MSW và bộ nhớ mock. Không có migration, không kết nối dữ liệu học với PostgreSQL; dữ liệu mock đặt lại khi tải lại trang. Skill tiên quyết hiện là metadata, chưa khóa bài học theo tiến độ.

## Học liệu và thao tác

Học liệu gồm giới thiệu dãy 0–10, trước/sau, điền số và sắp xếp, kèm tia số trong `NumberSequenceExercises.tsx`. Không có video giả; trình phát sử dụng trạng thái `NONE` hiện có.

Luyện tập có bốn câu `FILL_BLANK` và bốn câu `ORDERING`, nội dung và ID được khai báo tại `frontend/src/features/learning/data/numberSequencingData.ts`. Điền số nhận số nguyên 0–10; sắp xếp sử dụng nút chuyển trái/phải, thao tác được bằng chuột, chạm hoặc bàn phím. Thao tác thay đổi đáp án không tự nộp bài.

Mỗi lượt luyện tập có bốn gợi ý, điều chỉnh theo loại câu và chiều sắp xếp. Bài kiểm tra không cung cấp Hint. PracticeRun và PracticeProgress dùng lại cấu trúc hiện có; React không chấm đúng/sai.

## Kiểm tra và mastery

Bài kiểm tra có hai bộ đề, mỗi bộ năm câu gồm dãy tăng, dãy giảm, sắp xếp tăng, sắp xếp giảm và số trước/sau. Bộ đề thay đổi ở lần kiểm tra mới; một session đang làm giữ bộ đề và thứ tự ban đầu. Học sinh có thể lưu nháp và sửa trước khi nộp toàn bài. Sau khi hoàn thành, session và kết quả không được sửa.

Mock store chấm số điền dựa vào vị trí và quy luật dãy; câu sắp xếp được đối chiếu với thứ tự tăng/giảm của các số được giao. Mastery NUM-04 được xác nhận `MASTERED` khi có ít nhất năm câu đã nộp độc lập, đúng ít nhất 80%, không dùng Hint và có ít nhất hai cách biểu diễn. Luyện tập không xác nhận `MASTERED`. Quy tắc NUM-02/03 được giữ như lựa chọn mới nhất của người dùng; thay đổi NUM-04 không tự cấp mastery cho hai kỹ năng đó.

Vì MSW chạy trong trình duyệt, việc tách grading khỏi React không bảo mật answer key như backend thật. Trước khi triển khai thực tế, chuyển chấm điểm và xác nhận mastery sang backend.

## Kiểm thử và giới hạn

Frontend hiện vượt qua 85 kiểm thử tự động, typecheck, lint và production build. Kiểm thử NUM-04 bao gồm học liệu, tia số, đầu vào, di chuyển thẻ, grading, Hint, hai bộ đề và mastery 4/5. Các nút đổi vị trí dùng được qua sự kiện chuột, chạm và bàn phím theo thiết kế; giao diện chưa được kiểm tra trực quan trên thiết bị thật trong lượt này. Nút mũi tên là cách đổi vị trí được hỗ trợ, chưa triển khai kéo-thả cho dạng này. Build hiện cảnh báo bundle TensorFlow.js lớn.

Backend có policy thử nghiệm `num04-v1`: đủ 5 câu, đúng từ 4 câu và ít nhất 2 representation thì MASTERED; 3 câu đúng là NEARLY_MASTERED. Backend xác thực cấu trúc bộ đề và cấm hint trước khi bắt đầu phiên. Xem tài liệu tích hợp để biết giới hạn và điều kiện triển khai V16.

## Tệp chính

- `frontend/src/features/learning/data/numberSequencingData.ts`: học liệu, bài luyện tập, bộ đề và Hint.
- `frontend/src/features/learning/components/NumberSequenceExercises.tsx`: tia số, ô điền và sắp xếp.
- `frontend/src/features/learning/components/ExerciseRenderer.tsx`: tích hợp vào renderer dùng chung.
- `frontend/src/mocks/learningStore.ts` và `handlers.ts`: API mock, chấm điểm và session.
- `frontend/src/features/learning/domain/mastery.ts`: điều kiện mastery.
- Các tệp `*.test.ts` và `*.test.tsx` tương ứng kiểm tra nội dung và luồng.
