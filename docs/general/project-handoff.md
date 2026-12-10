# Bàn giao nhanh dự án Catemy

Tài liệu này giúp bắt đầu cuộc trò chuyện mới mà không cần đọc lại lịch sử trò chuyện hoặc toàn bộ repository. Trước khi sửa, đọc `AGENTS.md`, các quy tắc `.agent/rules/` liên quan và kiểm tra trực tiếp các file thuộc phạm vi thay đổi; tài liệu mô tả trạng thái tại thời điểm viết và có thể chưa phản ánh thay đổi sau đó.

## Các tài liệu nên đọc

- [Bàn giao cho Antigravity](antigravity-handoff.md): trạng thái Git, Phase 0A–0E, NUM-02, an toàn database và kiểm thử gần nhất.
- [Bàn giao hồ sơ học sinh cho Antigravity](antigravity-student-profile-handoff.md): UC-08/UC-09, avatar, giới hạn policy và các bước kiểm thử tiếp theo.
- [Kiến trúc và cách chạy](../../README.md): cấu trúc, lệnh chạy và kiểm thử, authentication.
- [Quy tắc dự án](../../AGENTS.md) và `.agent/rules/`: kiến trúc, frontend, bảo mật và kiểm thử.
- [Luồng luyện tập và mastery](../learning/learning-attempt-mastery-flow.md): hợp đồng Attempt, PracticeProgress, AssessmentSession và dữ liệu liên quan. Đối chiếu source trước khi thay đổi quy tắc đánh giá.
- [Phase 0D mastery snapshots](../phases/phase-0d-mastery-infrastructure.md): versioned NUM-01 outcomes, historical limitations, migration safety, and readiness of NUM-02–16.
- [Phase 0E frontend integration](../phases/phase-0e-frontend-integration.md): source routing, mock payload boundaries, recognition status and remaining activation blockers.
- [NUM-02 database integration](../phases/phase-num02-database-integration.md): seed V13, transcript-based grading and experimental mastery.
- [NUM-03 database integration](../phases/phase-num03-database-integration.md): seed V14, handwriting recognition and experimental mastery.
- [NUM-04–08 database integration](../phases/phase-num04-num08-database-integration.md): V16, routing, assessment and provisional mastery.
- [NUM-09–16 database integration](../phases/phase-num09-num16-database-integration.md): V17 rollout and provisional mastery.
- [Quản lý bộ đề admin](../admin/admin-assessment-set-design.md): V15, lựa chọn bộ cho lượt mới, bản nháp và các giới hạn còn lại của editor.
- [Thiết kế giao diện học](../learning/learning-ui-design.md) và `.agent/rules/frontend.md`: nhận diện Catemy, responsive và component có thể tái sử dụng.
- [NUM-02/03](../phases/phase-3b-recognition.md): nhận diện giọng nói/chữ viết, cấu hình, ngưỡng và giới hạn.
- [NUM-04](../phases/phase-3c-num04.md): học liệu, hai loại bài tập, gợi ý, kiểm tra và mastery.
- [NUM-05–08](../phases/phase-3d-num05-num08.md): nội dung phạm vi 20, nối thẻ, nhóm một chục và giới hạn assessment/mastery hiện tại.
- [NUM-08–10](../phases/phase-3e-tens-units.md): topic chục và đơn vị, số tròn chục và tạo số hai chữ số.
- [NUM-11–16](../phases/phase-3f-num11-num16.md): đếm/đọc/viết số đến 100, so sánh và sắp xếp; NUM-14 thuộc topic số 0–10.
- [OPS-01–09](../phases/phase-ops01-ops09.md): gộp, tách, phép cộng/trừ và tính trong phạm vi 10.
- [OPS-01–09 database integration](../phases/phase-ops01-ops09-database-integration.md): V18 rollout, operations grading and provisional mastery.
- [Từ mock sang backend](../phases/phase-2-mock-to-real.md) và [kết nối database](../general/database-connection.md): ranh giới tích hợp.

## Trạng thái kỹ thuật

- Frontend dùng React, TypeScript, Vite và MSW. Với VITE_API_MODE=real, source chọn backend cho NUM-01–16 và OPS-01–09; các Skill ngoài phạm vi này chưa được xác minh là có nội dung/API thật. Audit 10/12/2026 đã áp dụng Flyway V1–V25 và chạy DB-aware tests trên database riêng ai_tutor_kha_uc07_uc28_test_20261210; xem [báo cáo Teacher/Parent](../teacher-parent/teacher-parent-static-testing.md) để biết giới hạn và kết quả chính xác. Không suy ra trạng thái database khác từ kết quả đó; không coi mock trong trình duyệt là bảo mật answer key.
- Backend Java 17/Spring Boot và PostgreSQL phục vụ authentication và các luồng learning đã tích hợp. Không suy ra trạng thái database đích từ code hoặc test cách ly. Không sửa migration đã áp dụng hoặc xóa dữ liệu khi chưa có yêu cầu; database profile tự chạy Flyway khi khởi động.
- NUM-01 là đếm; NUM-02 là đọc số bằng micro; NUM-03 là viết số; NUM-04 là sắp thứ tự số. Các kỹ năng nằm trong chủ đề Toán lớp 1, số 0–10. Các quy tắc mastery và giới hạn hiện tại nằm trong tài liệu từng phase và source `features/learning/domain/mastery.ts`.
- Chủ đề số 11–20 có NUM-05 đếm, NUM-06 đọc bằng micro và NUM-07 viết/chọn; NUM-08–10 thuộc chủ đề chục và đơn vị. Các biến thể kiểm tra NUM-05–08 hiện tái dùng nội dung luyện tập và mastery chưa áp dụng đầy đủ quy tắc riêng của Phase 3D; xem tài liệu phase trước khi phát triển tiếp.
- Session kiểm tra hỗ trợ lưu nháp, sửa đáp án trước khi nộp và giữ kết quả sau khi hoàn tất. Practice không xác nhận mastery.
- Xác nhận dùng dịch vụ nhận giọng nói được nhớ trong session của tab theo học sinh; có thể thu hồi. Giọng nói có thể được trình duyệt gửi đến dịch vụ bên ngoài.
- Giao diện học sử dụng headbar, font Nunito, màu Catemy và bố cục responsive. Các tương tác cần hỗ trợ bàn phím/chạm; không làm lộ đáp án hoặc phản hồi đúng/sai trong lúc kiểm tra.

## Khi tiếp tục công việc

1. Đọc yêu cầu mới, tài liệu liên quan và `git status`; giữ lại thay đổi chưa commit của người dùng.
2. Kiểm tra source và test **liên quan trực tiếp** để xác nhận trạng thái, vì tài liệu không thay thế bằng chứng trong code hoặc runtime.
3. Thực hiện thay đổi trong đúng phạm vi, chạy kiểm thử phù hợp và cập nhật tài liệu khi flow hoặc hợp đồng thay đổi.
4. Không công bố đã kiểm thử trên thiết bị thật khi chỉ có unit test hoặc mô phỏng. Touch/stylus thật và độ chính xác nhận diện chữ viết trẻ em vẫn cần kiểm chứng rộng hơn.
