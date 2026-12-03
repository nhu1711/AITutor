# OPS-01–OPS-09: Phép cộng và phép trừ trong phạm vi 10

Topic `TOP-OPS10` gồm chín bài học: nhận biết gộp/thêm, bớt/tách; liên hệ tình huống với phép cộng/trừ; cộng/trừ bằng đồ vật; cộng/trừ nhẩm; cộng và trừ với 0. Mã, mục tiêu, tiên quyết và yêu cầu cần đạt được lưu trong `operationsData.ts`; tiên quyết là khuyến nghị, không khóa bài. Với skill có hai yêu cầu cần đạt, mã thứ hai nằm trong `additionalLearningOutcomes`.

Mỗi skill có bốn câu Practice, bốn Hint (LOW, MEDIUM, HIGH, HIGH), hai bộ Assessment luân phiên gồm năm câu, học liệu văn bản/TTS và trạng thái video `NONE`. Practice lưu `PracticeRun → PracticeProgress`; Assessment lưu nháp rồi chấm khi nộp toàn bài, không Hint hoặc phản hồi đúng/sai từng câu. Các câu dùng các cặp số, phép tính và bối cảnh khác nhau giữa Practice và hai bộ kiểm tra.

## Tương tác và chấm điểm

- OPS-01/02: chuyển đồ vật để thể hiện thêm hoặc bớt, và chọn kết quả. Nút chạm là cách thay thế kéo; đồ vật chuyển khỏi nguồn và có thể đưa lại.
- OPS-03/04: nối tình huống với phép tính hoặc chọn phép tính phù hợp.
- OPS-05: gộp đồ vật, khung mười hai nhóm và điền kết quả. Khung mười yêu cầu đúng số ô của cả hai nhóm, không chỉ đúng tổng.
- OPS-06: chuyển/tách đồ vật và điền phần còn lại; kiểm tra số vật được tách và kết quả.
- OPS-07/08: điền hoặc chọn kết quả, và nhảy tiến/lùi trên tia số; chấm số bước, vị trí cuối và kết quả.
- OPS-09: chọn hoặc điền kết quả khi cộng/trừ 0.

Các thao tác đồ vật và khung mười được chấm theo trạng thái cuối cùng sau khi học sinh nhấn Kiểm tra, không tạo lượt nộp cho từng lần kéo/chạm. Assessment mock đạt `MASTERED` khi có ít nhất năm câu độc lập trong session, đúng 80%, không Hint và có ít nhất hai dạng biểu diễn; Practice không xác nhận mastery. Đây là baseline kỹ thuật, cần giáo viên rà soát.

## Giới hạn

Khi `VITE_API_MODE=real`, OPS-01–09 dùng backend và PostgreSQL sau khi áp dụng V18; xem [tài liệu tích hợp](phase-ops01-ops09-database-integration.md). Chế độ mock vẫn giữ dữ liệu trong bộ nhớ trình duyệt và không bảo mật answer key. Chưa có video. Cần kiểm tra trực quan trên điện thoại, tablet và thiết bị cảm ứng thật, cũng như xác thực sư phạm trước khi dùng với trẻ.

Tệp chính: `frontend/src/features/learning/data/operationsData.ts`, `components/OperationsExercise.tsx`, `components/ExerciseRenderer.tsx`, `mocks/handlers.ts`, `mocks/learningStore.ts` và `domain/mastery.ts`.
