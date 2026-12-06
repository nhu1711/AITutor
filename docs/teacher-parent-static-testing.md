# Báo cáo kiểm thử Teacher / Parent và trạng thái bàn giao

Cập nhật: 06/12/2026

Base tích hợp đang review: `d935c61` (`feat/integrate-teacher-parent-uc04`)
Nhánh bảo vệ local cho các bản sửa chưa commit: `codex/kha-integration-handoff`

Không reset database, không sửa migration V1–V24, không commit/push/merge. Fixtures của các PostgreSQL database tests tạo người dùng riêng trong transaction rollback.

## Kết quả kiểm thử

| Phạm vi | Kết quả | Ghi chú |
| --- | --- | --- |
| Flyway trên `ai_tutor_integration_kha_test` | V1–V24 áp dụng thành công | Đã kết nối trực tiếp PostgreSQL 17.12; Flyway validate 25 dòng lịch sử (24 migration versioned và metadata tạo schema), schema hiện tại V24, không có migration mới cần chạy. |
| PostgreSQL MockMvc Teacher / Parent / Assignment | 10/10 pass | Chạy lại trên PostgreSQL thật, có Spring Security, role/ownership checks, CSRF và fixture transaction rollback. |
| Database connection test | Pass | Chạy với cấu hình DB test trỏ rõ `ai_tutor_integration_kha_test`; không in thông tin xác thực. |
| `mvn test` database-aware | 139 tests; 0 failure, 0 error, 15 skipped | Chạy với `TEACHER_DB_TEST`/`DB_CONNECTION_TEST` và target DB được cấu hình, không đặt profile database toàn cục làm nhiễm các test mặc định. 15 test yêu cầu PostgreSQL disposable/migration cluster riêng vẫn skip; skipped không phải pass. |
| `npm run lint` | Pass | Chạy riêng. |
| `npm run typecheck` | Pass | Chạy riêng. |
| `npm test -- --run --maxWorkers=1 --minWorkers=1 --reporter=dot` | 48 files, 208/208 tests pass | Chạy tuần tự một worker. Chạy lint/typecheck/build song song với Vitest trước đó làm một số test UI timeout hoặc hụt dữ liệu; các test đó pass lại khi suite chạy đơn worker. |
| `npm run build` | Pass | Có cảnh báo chunk minified lớn hơn 500 kB; vendor chunk lớn nhất khoảng 1.92 MB. |

Trong lần xác minh tiếp nối, Windows service `postgresql-x64-17` đang chạy, cổng 5432 lắng nghe và database `ai_tutor_integration_kha_test` truy cập được. Backend trên 8080 trả HTTP 200 cho GET `/api/v1/auth/csrf`. Vite báo sẵn sàng trên loopback `127.0.0.1:5173`, nhưng HTTP trực tiếp, Chrome trên Windows và browser in-app đều timeout tới trang login; do đó chưa xác nhận trang UI tải thành công. Database thử nghiệm không có tài khoản Teacher, Student hoặc Parent và không có SMTP/Mailpit khả dụng để hoàn tất quy trình đăng ký/xác minh/phê duyệt. Vì vậy không thực hiện đăng nhập nghiệp vụ hoặc browser E2E có dữ liệu người dùng. Không tạo tài khoản bằng SQL hoặc cách bỏ qua xác thực.

## Trạng thái theo Use Case

Trạng thái dưới đây chỉ mô tả phần đã có trong source và đã có test phù hợp; repository không chứa bộ BR/FR/NFR đầy đủ được phê duyệt. Google Docs `TLCN`, tab “kế hoạch” và “nhận xét usecase”, cung cấp phân công và nhận xét/rủi ro; các nhận xét chưa được coi là Business Rule đã phê duyệt.

| UC | Trạng thái | Bằng chứng và giới hạn |
| --- | --- | --- |
| UC-10 | DONE trong phạm vi API đã triển khai | PostgreSQL test sửa thông tin lớp, kiểm tra quyền sở hữu, rút học sinh khỏi lớp và giữ Assignment/Attempt history. Khi còn Assignment mở, thao tác rút bị chặn; chưa xác nhận bằng browser E2E lần này. |
| UC-11 | DONE trong phạm vi curriculum/content có seed | Database test so sánh nội dung, mã và loại học liệu trả về với dữ liệu PostgreSQL đã publish/approved, không chỉ kiểm tra HTTP 200. |
| UC-12 | DONE trong phạm vi luồng Assignment hiện có | API test kiểm tra người nhận, deadline, Hint, Attempt liên kết Assignment, submit lặp và completion; Student UI phải mở bài qua assignment endpoint để ghi kết quả vào đúng bài giao. |
| UC-13 | DONE trong phạm vi Assessment builder hiện tại | Assessment được tạo từ Exercise đã duyệt, giao cho học sinh hợp lệ và cấu hình thời gian; AssessmentSession pin Exercise Version khi bắt đầu. Bộ nội dung đã xác minh trong test hiện tập trung vào nội dung có seed, không khẳng định mọi Skill đã được kiểm thử. |
| UC-14 | DONE cho các chỉ số lớp có triển khai | Fixture DB chứa Assignment, Assessment và Mastery; test đối chiếu các chỉ số và quyền Teacher sở hữu lớp. |
| UC-15 | DONE cho hồ sơ/historic data hiện có | Fixture có Practice, AssessmentSession/Attempt, HintUsage, Mastery và ErrorEvidence; test xác nhận dữ liệu lịch sử và ownership. |
| UC-16 | DONE cho drill-down evidence hiện có | API/UI hiển thị từng occurrence tới Attempt/Exercise version/timestamp; DB test kiểm tra teacher ownership, membership và không trả answer key/raw answer. Schema hiện chỉ lưu các metadata/evidence đã thiết kế, không lưu toàn bộ thao tác tương tác của học sinh. |
| UC-17 | PARTIAL | Theo thống nhất MVP giữa Kha và Như, gợi ý ôn tập yêu cầu cùng Error Type xuất hiện trong ít nhất hai Attempt khác nhau; test chặn lỗi đơn lẻ và lỗi khác loại. Đây không phải chẩn đoán năng lực hay Business Rule chính thức đã được phê duyệt. |
| UC-18 | DONE cho quy trình review hiện có | PostgreSQL test đã chạy Accept, Modify, Reject; Accept/Modify tạo Assignment, Reject không tạo Assignment và quyết định lặp bị chặn. Recommendation không tự giao bài trước khi Teacher duyệt. |
| UC-19 | DONE cho luồng liên kết đã triển khai | Student phát hành mã dùng một lần; Parent redeem; DB chỉ lưu hash. Unlink không xóa lịch sử học tập. |
| UC-20 | DONE cho tiến độ hiện tại | Parent chỉ đọc được Student đã liên kết; fixture có Practice/Hint/Assessment/Mastery thật và test đối chiếu dữ liệu trả về. |
| UC-21 | DONE cho quyền Assignment hiện có | Parent đọc Assignment trong phạm vi con đã liên kết; Parent khác/không liên kết bị từ chối. |
| UC-22 | DONE cho báo cáo theo khoảng ngày và Mastery hiện tại | DB test đã đối chiếu Practice, Hint, Assessment, Assignment và trạng thái hoàn thành theo khoảng ngày; đọc báo cáo không cập nhật Mastery. API/UI ghi rõ Mastery là hiện tại, không phải snapshot lịch sử. |

“DONE” không thay thế việc nhóm xác nhận nghiệp vụ chính thức hoặc browser acceptance test. Các luồng UI Teacher/Parent và browser login cần chạy lại khi PostgreSQL, backend, frontend và tài khoản test hợp lệ sẵn sàng.

## UC-07 và UC-28: audit code chỉ đọc

- **UC-07 – Tương tác AI Tutor:** chưa thấy model/provider client, API hội thoại, lưu trữ lượt chat hay orchestration theo tutoring strategy. Hiện có grading, Hint theo kịch bản được lưu trong Exercise Version/HintUsage, phản hồi cố định và TTS/nhận dạng phía client. `ExerciseChatContext` trong `frontend/src/types/learning.ts` chỉ được mô tả là context cho AI Tutor tương lai; chưa phải API chạy thật. Có bảo vệ answer key trong luồng grading/Hint, nhưng chưa thấy bộ guardrails AI tổng quát hay xử lý phản hồi từ model. |
- **UC-28 – Quản lý chính sách AI Tutor:** chưa thấy API/service/repository/database schema hoặc màn hình quản lý policy AI Tutor. Admin module hiện mô tả UC-23–UC-27 và bộ đề đánh giá; không có quản lý chính sách AI. |
- **Skill đang đi qua API thật:** `learningSource.ts` định tuyến NUM-01–NUM-16 và OPS-01–OPS-09 sang backend khi `VITE_API_MODE=real` (và trong production). Các migration seed tương ứng là V8, V13–V14, V16–V18; V23 phê duyệt các seed skill. Điều này xác nhận có dữ liệu nền và route backend cho 25 mã Skill, nhưng không tự chứng minh toàn bộ bài học, grading, nhận dạng hoặc policy đã được xác nhận chất lượng tương đương. Nội dung ngoài tập mã này chưa được chứng minh là database-backed; mock trong development không được xem là triển khai thật. |

## Giới hạn nghiệp vụ cần nhóm xác nhận

- Cần bản BR/FR/NFR/UC đã được duyệt hoặc xác nhận chính thức cho các hành vi thu hồi Assignment đang làm, thời gian gia hạn, cách diễn giải error pattern, điều kiện Assessment và quy tắc cá nhân hóa.
- Ngưỡng UC-17 là chính sách gợi ý ôn tập trong phạm vi MVP đã được Kha và Như thống nhất; không diễn giải thành chẩn đoán năng lực hoặc Business Rule chính thức đã phê duyệt.
- UC-22 không lưu Mastery snapshot lịch sử; báo cáo thời gian không thể tái hiện Mastery tại ngày trong quá khứ.
- Dữ liệu seed bao phủ 25 Skill nêu trên, không đồng nghĩa toàn bộ kế hoạch 59 Skill đã được tích hợp hoặc kiểm thử end-to-end.

## Bản sửa/hồ sơ bàn giao

- `DatabaseUserFixtures.java` và các PostgreSQL tests Teacher/Parent/Assignment dùng fixture user riêng thay vì phụ thuộc người dùng tồn tại sẵn; fixtures được gọi trong test transaction.
- `StudentAvatarMenu.test.tsx` cô lập `VITE_API_MODE=real` cho hai test logout của StudentLayout và khôi phục environment sau mỗi test. Test không thay đổi hoặc bỏ qua logic xác thực production.
- `teacher-parent-runbook.md`, `database-connection.md` và `project-handoff.md` được đồng bộ tới migration V1–V24, database tích hợp và phạm vi Skill thực tế. `teacher-assignment-api.md` và `teacher-parent-updates.md` được đối chiếu với route controller/client hiện tại: Student Assignment UI đã được kết nối; endpoint exercises nằm dưới `/api/v1/learning/assignments`; migration assignment link là V20, không phải V12; tài liệu cũng phân biệt rõ Practice abandon với Assessment session chưa thể tự hủy khi còn hiệu lực.
- `frontend/public/mockServiceWorker.js` chỉ khác line ending trong worktree; không đưa file đó vào handoff.
