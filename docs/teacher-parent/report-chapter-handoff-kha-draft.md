# DRAFT handoff — Teacher/Parent tài liệu Chương 3 và 4

> Bản chuẩn bị của Kha, cập nhật 11/12/2026. Chờ Kha/Như/GVHD duyệt nội dung nghiệp vụ trước khi chép vào DOCX. Không ghi đè use-case-specification-v2.md của Như.

## Tài liệu đề xuất đưa vào báo cáo

### Chương 3 — Yêu cầu và đặc tả

- Dùng [bản nháp UC-10–22 của Kha](./use-case-specification-kha-draft.md) làm nguồn soạn thảo cho bảng danh sách UC, Actor/Trigger, Preconditions/Postconditions, Main/Alternate/Exception Flow và Acceptance Criteria.
- AC hiện là tiêu chí dự thảo bám code/test; không thay thế BR/FR/NFR chính thức. Chỉ đưa quy tắc có tài liệu duyệt vào mục Business Rules.
- Bảng UC → AC → Test method trong bản nháp có thể dùng làm traceability. Kết quả thực thi, database target và test skipped nằm trong [static testing report](./teacher-parent-static-testing.md).

### Chương 4 — Thiết kế và triển khai

- Chọn 5 sơ đồ chính cho thân Chương 4: [UC-10](./sequence/rendered/UC-10.svg) quản lý lớp, [UC-12](./sequence/rendered/UC-12.svg) giao Practice, [UC-13](./sequence/rendered/UC-13.svg) tạo/giao Assessment, [UC-19](./sequence/rendered/UC-19.svg) Parent–Student link, [UC-22](./sequence/rendered/UC-22.svg) report theo kỳ.
- Nếu báo cáo trình bày sâu về dữ liệu cá nhân hóa, có thể đưa thêm [UC-16](./sequence/rendered/UC-16.svg) drill-down evidence và [UC-18](./sequence/rendered/UC-18.svg) Teacher review Recommendation.
- Đặt các sơ đồ còn lại UC-11, UC-14, UC-15, UC-17, UC-20, UC-21 và bản kích thước đầy đủ trong phụ lục/hồ sơ thiết kế. UC-12/13 rộng, nên cân nhắc trang ngang.
- Sơ đồ SVG có source PlantUML tương ứng trong [sequence folder](./sequence/README.md). Lược đồ có chú thích participant/API và code source trong README; dùng SVG trong DOCX hoặc xuất ảnh theo template.
- Dùng [Teacher Assignment API](./teacher-assignment-api.md), [Teacher/Parent API](./teacher-parent-api.md) và [Attempt/Mastery flow](../learning/learning-attempt-mastery-flow.md) làm tham chiếu triển khai, không chép source dài vào thân báo cáo.

## Điểm cần xác nhận trước khi chốt DOCX

1. Nhóm/GVHD cung cấp bản BR/FR/NFR và OOSE v1 đã duyệt; repository hiện chỉ có summary v2, không có toàn văn chuẩn.
2. UC-11: phạm vi xem metadata hay cần preview đầy đủ media.
3. UC-13: chính sách số câu/bộ Assessment theo từng Skill; hiện test builder 5 câu tập trung vào NUM-01, NUM-02/03 dùng bộ có sẵn.
4. UC-17: giữ cách diễn đạt guard hai Attempt khác nhau là gợi ý ôn tập MVP, không phải chẩn đoán hay BR đã duyệt.
5. UC-10: xác nhận cách xử lý rút Student khi Assignment chưa hoàn tất.
6. UC-19: quyết định có cần test hậu unlink đọc lại Attempt/Mastery để chứng minh retention.
7. UC-21: quyết định có cần test PostgreSQL gọi trực tiếp GET /activities; Parent UI hiện đọc activity/Assignment qua progress response.
8. UC-22: xác nhận chấp nhận hiển thị Mastery hiện tại trong report kỳ; không có snapshot Mastery lịch sử.

## Giới hạn kiểm chứng đã biết

- PostgreSQL target riêng ai_tutor_kha_uc07_uc28_test_20261210: Flyway V1–V25 đạt. Backend: 155 test, 140 pass, 0 failure/error, 15 skipped do cần PostgreSQL disposable riêng. Có 11 DB-aware tests pass; fixtures rollback.
- Frontend: kết quả gần nhất 217/217 tests, lint/typecheck/build đạt; lượt tài liệu này không sửa code nên không chạy lại.
- Browser E2E Teacher/Parent chưa xác nhận trong hồ sơ audit này. Component tests dùng mock không thay thế browser acceptance.
- PlantUML 1.2026.10 render local đủ 13/13 SVG; XML hợp lệ và preview được xem trực quan. DOCX mẫu đã đọc cấu trúc OOXML, nhưng không có LibreOffice để render kiểm tra layout trực tiếp.
- Mọi nội dung trạng thái UC/AC là DRAFT. Không tuyên bố bao phủ tương đương cho tất cả Skill từ việc có seed hoặc route tổng quát.

## Tệp nên dùng

- Nội dung Chương 3: use-case-specification-kha-draft.md.
- Hình Chương 4 và phụ lục: sequence/README.md, sequence/UC-10.puml … UC-22.puml và sequence/rendered/UC-10.svg … UC-22.svg.
- Bằng chứng test/DB và giới hạn: teacher-parent-static-testing.md, teacher-parent-runbook.md.
- Bản tham chiếu API: teacher-assignment-api.md, teacher-parent-api.md.

Mẫu DOCX tham chiếu tại D:/Capstone Project/BaoCao-Mau-ThayPhung.docx. Bản handoff này không sửa DOCX hoặc tài liệu Google Docs chung.