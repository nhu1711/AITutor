# Báo cáo kiểm thử Teacher / Parent và trạng thái bàn giao

## Addendum: audit DB V1–V25 và review tài liệu (2026-12-10–11)

Nhánh/worktree: codex/kha-uc07-28-audit, HEAD ecf6740ef2c505f31a61e3ff2b738c743ff8aa65. Chỉ cập nhật tài liệu/sơ đồ; không sửa production code, migration, hoặc database ngoài target test.

- Database riêng ai_tutor_kha_uc07_uc28_test_20261210 được xác nhận trống trước khi chạy; marker kiểm tra là TARGET_DB_READY_EMPTY. Spring Boot profile database đã áp dụng thành công 25 versioned migrations, schema aitutor ở V25, 0 migration lỗi. Không thay đổi V1–V25.
- Sau seed: 58 base tables; 25 Skills, 25 Lessons, 313 Exercises, 25 Learning Materials; V25 có 1 cấu hình AI Tutor và 1 cấu hình active, mặc định enabled=false, emergency_disabled=false.
- Backend mvn -o test trên PostgreSQL target: 155 tests, 0 failures, 0 errors, 15 skipped; 140 test thực thi đều pass. 11 DB-aware test pass: DatabaseConnection 1, TeacherCore 3, AssignmentFlow 2, TeacherInsights 4, Parent 1. 15 test migration trong VersionedAssessmentMigrationTest bị skip vì cần PostgreSQL disposable riêng; không tính skipped là pass. Fixture database tests dùng @Transactional; sau suite không còn fixture user hay rows trong classrooms/assignments/attempts/assessment_sessions/hint_usages.
- Flyway và test kết quả là runtime evidence trên target mới; các database cũ ai_tutor_integration_kha_test và ai_tutor_num01_test không được dùng trong lượt này.
- 13 sơ đồ UC-10–UC-22 render SVG local bằng PlantUML 1.2026.10; toàn bộ parse/render thành công. Sau review luồng quyền truy cập, default/invalid date và sự khác nhau giữa Parent progress với route /activities, các SVG được render lại. Bản preview PNG được kiểm tra trực quan; không thấy chồng chữ. UC-12/13 rộng, UC-17/18 dày thông tin nên dùng trang ngang/Phụ lục khi cần.
- Mẫu BaoCao-Mau-ThayPhung.docx được kiểm tra cấu trúc OOXML: Chương 3 có BR/FR/NFR và từ điển dữ liệu, Chương 4 có sequence/source mapping, Chương 6 có test traceability. Không có LibreOffice/soffice trong môi trường nên chưa render DOCX để review bố cục trực quan.
- Bản nháp UC-10–22 được rà từng flow theo v2, controller/service/repository/test; giữ riêng, không thay use-case-specification-v2.md. AC dự thảo được tách nhỏ và truy vết tới method thật. AC chưa phải yêu cầu đã duyệt.
- Trạng thái theo draft sau review: DONE trong phạm vi đã kiểm thử với UC-10, UC-12, UC-14–16, UC-18, UC-20, UC-22; PARTIAL với UC-11 (không có full media preview), UC-13 (builder/test chưa bao phủ mọi Skill), UC-17 (guard gợi ý không phải BR chính thức), UC-19 (retention sau unlink chưa được assert riêng), UC-21 (route /activities chưa được gọi trực tiếp trong DB test và Parent UI hiện dùng progress response). Chi tiết từng AC/test nằm trong use-case-specification-kha-draft.md.
- Frontend full suite gần nhất trong worktree trước lượt chỉnh tài liệu: lint, typecheck, build pass; Vitest 53 files, 217/217 tests pass. Không thay frontend code ở lượt này nên không rerun các bước frontend.
- Gemini live chưa được gọi: UC-07 evaluation trong test dùng Stub. V25 schema/config được kiểm tra trên PostgreSQL; API Admin UC-28 chưa được chạy browser end-to-end trong lượt này.
- Không thực hiện browser E2E Teacher/Parent ở lượt này. Các kết quả mô tả ở đây là backend MockMvc/DB tests và kiểm tra sơ đồ/tài liệu.

## Bằng chứng lịch sử (06/12/2026)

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
| UC-11 | PARTIAL nếu yêu cầu xem đầy đủ media | DB test lịch sử đã so sánh metadata content published/approved; code hiện tại chưa trả các media components cho Teacher để preview đầy đủ. |
| UC-12 | DONE trong phạm vi luồng Assignment hiện có | API test kiểm tra người nhận, deadline, Hint, Attempt liên kết Assignment, submit lặp và completion; Student UI phải mở bài qua assignment endpoint để ghi kết quả vào đúng bài giao. |
| UC-13 | PARTIAL về độ bao phủ nội dung | PostgreSQL test tạo builder 5 câu NUM-01 và kiểm tra pin Exercise Version/không lộ answer key. Bộ có sẵn hỗ trợ luồng khác; chưa chứng minh mọi Skill có builder, grader và test tương đương. |
| UC-14 | DONE cho các chỉ số lớp có triển khai | Fixture DB chứa Assignment, Assessment và Mastery; test đối chiếu các chỉ số và quyền Teacher sở hữu lớp. |
| UC-15 | DONE cho hồ sơ/historic data hiện có | Fixture có Practice, AssessmentSession/Attempt, HintUsage, Mastery và ErrorEvidence; test xác nhận dữ liệu lịch sử và ownership. |
| UC-16 | DONE cho drill-down evidence hiện có | API/UI hiển thị từng occurrence tới Attempt/Exercise version/timestamp; DB test kiểm tra teacher ownership, membership và không trả answer key/raw answer. Schema hiện chỉ lưu các metadata/evidence đã thiết kế, không lưu toàn bộ thao tác tương tác của học sinh. |
| UC-17 | PARTIAL | Theo thống nhất MVP giữa Kha và Như, gợi ý ôn tập yêu cầu cùng Error Type xuất hiện trong ít nhất hai Attempt khác nhau; test chặn lỗi đơn lẻ và lỗi khác loại. Đây không phải chẩn đoán năng lực hay Business Rule chính thức đã được phê duyệt. |
| UC-18 | DONE cho quy trình review hiện có | PostgreSQL test đã chạy Accept, Modify, Reject; Accept/Modify tạo Assignment, Reject không tạo Assignment và quyết định lặp bị chặn. Recommendation không tự giao bài trước khi Teacher duyệt. |
| UC-19 | DONE cho API link/unlink; PARTIAL assertion retention | Student phát hành mã, Parent redeem, DB chỉ lưu hash; unlink xóa link. Test chưa đọc lại Attempt/Mastery sau unlink, dù code chỉ xóa quan hệ. |
| UC-20 | DONE cho tiến độ hiện tại | Parent chỉ đọc được Student đã liên kết; fixture có Practice/Hint/Assessment/Mastery thật và test đối chiếu dữ liệu trả về. |
| UC-21 | PARTIAL về test route/UI | Progress response trả activity và Assignment của Child đã link; chưa có DB test gọi trực tiếp GET /activities. ParentPages hiện gọi progress/report, không gọi route activities riêng. |
| UC-22 | DONE cho báo cáo theo khoảng ngày và Mastery hiện tại | DB test đã đối chiếu Practice, Hint, Assessment, Assignment và trạng thái hoàn thành theo khoảng ngày; đọc báo cáo không cập nhật Mastery. API/UI ghi rõ Mastery là hiện tại, không phải snapshot lịch sử. |

“DONE” không thay thế việc nhóm xác nhận nghiệp vụ chính thức hoặc browser acceptance test. Các luồng UI Teacher/Parent và browser login cần chạy lại khi PostgreSQL, backend, frontend và tài khoản test hợp lệ sẵn sàng.

## UC-07 và UC-28: audit code chỉ đọc

- **UC-07 – Tương tác AI Tutor:** code có AiTutorController (state/interact/end), AiTutorService, structured prompt builder, tutoring strategy, response validator cùng Gemini và Stub provider. Mặc định APP_AI_PROVIDER=stub; test evaluation 30 tình huống chạy Stub, không gọi Gemini live. Trên database target mới, V25 đã áp dụng và có config row; chưa kiểm thử API AI trên Gemini.
- **UC-28 – Quản lý chính sách AI Tutor:** source có AdminAiTutorConfigController/service/repository, API và UI, hỗ trợ current/history/update/restore/emergency disable/metrics với guardrail bất biến. DB target xác nhận V25 và một cấu hình active mặc định disabled; điều này xác nhận migration/seed config, không chứng minh toàn bộ Admin API/UI end-to-end trên PostgreSQL.
- **Skill đang đi qua API thật:** `learningSource.ts` định tuyến NUM-01–NUM-16 và OPS-01–OPS-09 sang backend khi `VITE_API_MODE=real` (và trong production). Các migration seed tương ứng là V8, V13–V14, V16–V18; V23 phê duyệt các seed skill. Điều này xác nhận có dữ liệu nền và route backend cho 25 mã Skill, nhưng không tự chứng minh toàn bộ bài học, grading, nhận dạng hoặc policy đã được xác nhận chất lượng tương đương. Nội dung ngoài tập mã này chưa được chứng minh là database-backed; mock trong development không được xem là triển khai thật. |

## Giới hạn nghiệp vụ cần nhóm xác nhận

- Cần bản BR/FR/NFR/UC đã được duyệt hoặc xác nhận chính thức cho các hành vi thu hồi Assignment đang làm, thời gian gia hạn, cách diễn giải error pattern, điều kiện Assessment và quy tắc cá nhân hóa.
- Ngưỡng UC-17 là chính sách gợi ý ôn tập trong phạm vi MVP đã được Kha và Như thống nhất; không diễn giải thành chẩn đoán năng lực hoặc Business Rule chính thức đã phê duyệt.
- UC-22 không lưu Mastery snapshot lịch sử; báo cáo thời gian không thể tái hiện Mastery tại ngày trong quá khứ.
- Dữ liệu seed bao phủ 25 Skill nêu trên, không đồng nghĩa toàn bộ kế hoạch 59 Skill đã được tích hợp hoặc kiểm thử end-to-end.

## Bản sửa/hồ sơ bàn giao

- `DatabaseUserFixtures.java` và các PostgreSQL tests Teacher/Parent/Assignment dùng fixture user riêng thay vì phụ thuộc người dùng tồn tại sẵn; fixtures được gọi trong test transaction.
- `StudentAvatarMenu.test.tsx` cô lập `VITE_API_MODE=real` cho hai test logout của StudentLayout và khôi phục environment sau mỗi test. Test không thay đổi hoặc bỏ qua logic xác thực production.
- `teacher-parent-runbook.md`, `database-connection.md` và `project-handoff.md` mô tả database tích hợp ở V1–V24 và phạm vi Skill thực tế tại lần bàn giao 06/12/2026. `teacher-assignment-api.md` và `teacher-parent-updates.md` được đối chiếu với route controller/client hiện tại: Student Assignment UI đã được kết nối; endpoint exercises nằm dưới `/api/v1/learning/assignments`; migration assignment link là V20, không phải V12; tài liệu cũng phân biệt rõ Practice abandon với Assessment session chưa thể tự hủy khi còn hiệu lực.
- `frontend/public/mockServiceWorker.js` chỉ khác line ending trong worktree; không đưa file đó vào handoff.

- Handoff Chương 3/4 và danh sách câu hỏi cần Kha/Như/GVHD xác nhận nằm trong [report-chapter-handoff-kha-draft.md](report-chapter-handoff-kha-draft.md); đây vẫn là hồ sơ DRAFT.
