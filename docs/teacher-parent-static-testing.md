# Báo cáo kiểm thử cuối Teacher / Parent

Ngày kiểm tra: 03/12/2026
Branch: `feat/teacher-core-kha`
Không reset hoặc xóa dữ liệu; database fixtures dùng transaction rollback. Không sửa migration V1–V13.

## Môi trường database

- Đã kiểm tra đích từ cấu hình cục bộ trong tiến trình test; chỉ cho phép chạy khi `DB_NAME=ai_tutor_num01_test`. Giá trị credential không được in ra.
- Spring profile `database` kết nối PostgreSQL 17.12 trên `127.0.0.1:5432`. Flyway validate 14 bản ghi (schema-creation metadata và các migration versioned), danh sách `flyway_schema_history` xác nhận đủ V1–V13 đều `success=true`; schema `aitutor` đang ở V13, không cần chạy migration mới.
- Tất cả database tests chạy `@Transactional`; fixture được rollback. Không có thao tác reset hoặc xóa dữ liệu thử nghiệm hiện có.
- Các test đang kiểm thử repository thật qua Controller, Spring Security filter, Service và PostgreSQL. Test dùng `MockHttpSession` để thiết lập danh tính, không bypass role/ownership checks; các endpoint thay đổi dữ liệu có `csrf()`.

## Kết quả lệnh cuối

| Lệnh / nhóm | Kết quả |
| --- | --- |
| `mvn test` với `TEACHER_DB_TEST=true`, `DB_CONNECTION_TEST=true`, database đích `ai_tutor_num01_test` | 44 test, 0 failure, 0 error, 0 skipped; BUILD SUCCESS |
| `TeacherCoreDatabaseTest` | 3/3: role/ownership/CSRF; dữ liệu curriculum/content khớp bản ghi PostgreSQL; sửa lớp, chặn rút học sinh khi còn Assignment mở, sau hoàn tất rút được mà Attempt/Assignment history còn nguyên |
| `AssignmentFlowDatabaseTest` | 2/2: Practice Attempt/HintUsage, hạn bài, người nhận, submit lặp và completion; Assessment tạo bởi Teacher, Session pin Exercise Version kể cả khi có version mới, complete lặp không nhân đôi Attempt/Mastery |
| `TeacherInsightsDatabaseTest` | 4/4: lớp/progress và quyền; profile Practice/Assessment/Hint/Mastery/Evidence; recommendation guard + Accept/Modify/Reject; PostgreSQL drill-down Evidence→Attempt/Exercise version/timestamp, chặn Teacher khác và học sinh ngoài lớp, không trả answer data |
| `ParentDatabaseTest` | 1/1: mã liên kết một lần chỉ lưu hash, Parent chỉ đọc con đã liên kết, Assignment được giới hạn theo Student, số liệu báo cáo và khoảng ngày đúng, Mastery không bị thay đổi, unlink không xóa lịch sử |
| `npm run lint` | Pass |
| `npm run typecheck` | Pass |
| `npm test -- --run` | 34 files, 149 tests pass |
| `npm run build` | Pass; còn cảnh báo vendor chunk khoảng 1.9 MB, không phát sinh lỗi build |

Frontend lint, typecheck, toàn bộ tests và build được chạy tuần tự. Production build pass với cảnh báo vendor chunk hiện có (khoảng 1.9 MB).

## Kết quả theo UC

| UC | Trạng thái | Bằng chứng / giới hạn |
| --- | --- | --- |
| UC-10 | DONE cho API đã triển khai | Test DB sửa tên/năm học lớp, giữ liên kết Assignment/Attempt; không cho rút học sinh khi còn Assignment chưa hoàn tất; sau trạng thái hoàn tất, xóa membership nhưng giữ nguyên Attempt và AssignmentStudent history. Chưa kiểm thử thao tác UI bằng Chrome. |
| UC-11 | DONE cho dữ liệu curriculum/content | So sánh `code`, `title`, `id`, `kind` trả về với bản ghi đã publish/approved trong PostgreSQL, không chỉ kiểm tra HTTP 200. |
| UC-12 | DONE cho luồng API | Student ownership, `availableFrom`/`dueAt`, Hint khi quá hạn, Attempt gắn Assignment, submit lặp không tạo Attempt/HintUsage mới, Assignment status và Teacher status được kiểm tra. |
| UC-13 | DONE cho luồng API hiện tại | Tạo Assessment từ 5 Exercise đã duyệt, giao cho học sinh thuộc lớp; Session lưu bản chụp Exercise Version và Attempt dùng đúng version đã pin. Không sửa Exercise gốc. Builder hiện chỉ xác minh với dữ liệu NUM-01. |
| UC-14 | DONE cho chỉ số lớp hiện có | Fixture có Mastery, Assessment và Assignment completed; API trả chính xác mastered/assessed/assigned/completed và assessment accuracy. |
| UC-15 | DONE cho API hồ sơ/lịch sử hiện có | PostgreSQL fixture có Practice, AssessmentSession/Attempt, HintUsage, Mastery và ErrorEvidence; snapshot/history trả số lượng, kết quả, Attempt ID, version và Hint đúng; Teacher không sở hữu lớp bị 403. |
| UC-16 | DONE cho drill-down theo dữ liệu hiện có | API trả từng Evidence ID gắn Attempt ID, Skill/Error Type, mô tả/độ tin cậy, timestamp, Exercise version và context; UI Teacher tải khi mở Student. PostgreSQL test xác nhận ownership, membership và không trả answer data. Không có lịch sử tương tác ngoài metadata hiện lưu trong schema. |
| UC-17 | PARTIAL | PostgreSQL test xác nhận một Attempt dù có nhiều Evidence, và hai Error Type khác nhau ở hai Attempt, đều không tạo pattern. Cùng Error Type trên ít nhất hai Attempt riêng mới qua guard; UI hiển thị số bằng chứng và ghi rõ đây là ngưỡng tạm thời. Mastery `MASTERED` vẫn không sinh đề xuất. Nhóm chưa duyệt ngưỡng thành Business Rule. |
| UC-18 | DONE theo API hiện có | Đã chạy Accept, Modify, Reject; Accept/Modify tạo assignment, Reject trả `assignmentId=null` và không tạo assignment; review lặp bị từ chối. |
| UC-19 | DONE theo kiểm thử hiện hữu | Giữ luồng phát hành mã từ Student, redeem bởi Parent, lưu hash, không lộ mã gốc trong DB; không thay đổi chức năng. |
| UC-20 | DONE cho progress/Mastery hiện có | Parent đọc được skill NUM-01 với Mastery, Practice, Hint, Assessment count/kết quả thật; Teacher profile cũng đã có dữ liệu thực. |
| UC-21 | DONE cho quyền API hiện có | Parent đọc assignment của Student đã liên kết; Parent khác hoặc Parent chưa liên kết bị chặn khỏi hồ sơ. Không có màn hình tra cứu assignment tổng hợp đa trẻ trong phạm vi test. |
| UC-22 | DONE cho report theo khoảng ngày và Mastery hiện tại | PostgreSQL test đối chiếu Practice, Hint, Assessment, Assignment và trạng thái hoàn thành theo khoảng ngày; khoảng rỗng trả số 0/tỷ lệ null; đọc report không sửa Mastery. API/UI ghi rõ Mastery là mức hiện tại khi đọc, không phải giá trị lịch sử. Snapshot chưa được triển khai vì chưa có yêu cầu chính thức. |

## Giới hạn kiểm thử và nghiệp vụ

- Không chạy browser automation với phiên Teacher/Parent trong lượt này. UC-16 UI được kiểm tra bằng Vitest với API boundary mock; endpoint và phân quyền được kiểm tra bằng MockMvc trên PostgreSQL thật. Các luồng giao diện khác vẫn chưa được thao tác thủ công trong trình duyệt ở lượt này.
- Không có BR/FR/NFR đã phê duyệt đầy đủ trong repository. Ghi chú Google Docs chưa được coi là Business Rule chính thức, đặc biệt là quy tắc thu hồi bài đang làm, ngưỡng Error Pattern và lịch sử Mastery. UC-17 dùng guard kỹ thuật tạm thời khi cùng Error Type xuất hiện ở ít nhất 2 Attempt riêng biệt; cần nhóm xác nhận ngưỡng, không dùng như kết luận học lực.
- UC-16 không lưu raw answer hay tương tác đầy đủ; drill-down chỉ hiển thị metadata và mô tả/Error Evidence có sẵn, tránh suy đoán nguyên nhân.
- UC-17 threshold cùng Error Type trên >=2 Attempt là guard tạm thời; nhóm cần xác nhận chính sách trước khi coi recommendation là nghiệp vụ hoàn chỉnh.
- UC-22 chưa có historical Mastery snapshot. Parent chỉ thấy Mastery hiện tại và không thể truy vấn trạng thái mastery lịch sử; UI/API nói rõ giới hạn.
- Không kết luận đã tích hợp toàn bộ 59 Skill. Các bài kiểm thử nội dung Assessment tập trung NUM-01; các Skill khác chưa được xác minh đầy đủ trên database.

## Thay đổi trong lượt này

- Thay đổi lượt này: thêm UC-16 PostgreSQL test cho occurrence→Attempt, version, quyền và lọc answer data; thêm frontend test cho disclosure và API adapter. Các fixture rollback; không thêm migration và không sửa V1–V13.
- Cập nhật báo cáo kiểm thử này theo kết quả cuối; không thêm migration và không sửa V1–V13.
- UC-17 regression test bao gồm cùng và khác Error Type giữa các Attempt trên PostgreSQL; Parent UI date-range/Mastery notice có test giao diện. Kết quả bảng trên là lần chạy cuối sau các thay đổi này.
