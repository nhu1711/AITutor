# BẢN NHÁP — Đặc tả Use Case Teacher và Parent theo code/test

> Trạng thái: DRAFT của Kha, chờ Như và nhóm duyệt. Đây là mô tả triển khai đã đối chiếu, không thay thế BR/FR/NFR hoặc Use Case chính thức. Bản v2 của Như được giữ nguyên.

## 1. Căn cứ, phạm vi và cách đọc

- Phạm vi: UC-10 đến UC-22. Đối chiếu [Use Case Specification v2](../general/use-case-specification-v2.md), API contract, runbook, static testing report, migration V1–V25, source backend/frontend và test hiện có.
- Không tìm thấy bản BR/FR/NFR đầy đủ hoặc mẫu OOSE v1 đã duyệt trong repository. Bản nháp giữ các trường của đặc tả hiện có: Actor, Trigger, Description, Preconditions, Postconditions, Main Flow, Alternate Flow, Exception Flow. Mẫu DOCX của GVHD được xem theo bố cục Chương 3 (yêu cầu), Chương 4 (thiết kế/sequence) và Chương 6 (kiểm thử/truy vết).
- Các mục “Quy tắc được quan sát trong code” chỉ ghi điều kiện hiện thực trong source/test. Chúng không tự trở thành BR chính thức.
- Backend dùng session; các thao tác ghi cần CSRF. Quyền truy cập phải được kiểm tra ở server.
- Target PostgreSQL riêng ai_tutor_kha_uc07_uc28_test_20261210 được xác nhận trống trước khi chạy. Flyway V1–V25 áp dụng thành công. Lần chạy backend ghi nhận 155 test, 0 failure, 0 error, 15 skipped; 140 test chạy đều pass. Trong đó 11 test database-aware dùng PostgreSQL thật và rollback fixture. 15 test migration cần PostgreSQL disposable riêng vẫn skipped; skipped không phải pass.
- Theo static report hiện có, frontend là 217/217 test pass, lint/typecheck/build pass. Browser E2E Teacher/Parent chưa được xác nhận trong đợt audit này.
- Mười ba sơ đồ PlantUML và SVG nằm trong [hồ sơ sequence](./sequence/README.md). Đã render local, không gửi source lên dịch vụ công khai.

## 2. Trạng thái theo bằng chứng

| UC | Trạng thái triển khai/test | Bằng chứng và giới hạn cần giữ |
| --- | --- | --- |
| UC-10 | DONE trong phạm vi API và DB test | Tạo/sửa lớp, kiểm tra quyền, thêm/rút Student và bảo toàn Attempt/Assignment được kiểm tra. Rút Student khi còn Assignment mở bị từ chối. Chưa xác nhận browser E2E. |
| UC-11 | PARTIAL | PostgreSQL curriculum/content metadata được so với bản ghi đã publish/approved; UI grouping có test component dùng mock. Teacher API không trả đầy đủ media components để preview như Student. |
| UC-12 | DONE trong phạm vi luồng Assignment đã kiểm thử | DB test kiểm tra recipient, thời gian, Hint, Attempt.assignment_id, submit lặp, completion và Teacher đọc trạng thái. Chưa xác nhận browser E2E. |
| UC-13 | PARTIAL về độ bao phủ nội dung | Có builder từ 5 Exercise approved cùng Skill và test PostgreSQL với NUM-01; session pin version. NUM-02/03 đi qua bộ 11 câu có sẵn. Không suy ra builder/Assessment tương đương đã được test cho mọi Skill. |
| UC-14 | DONE cho chỉ số hiện có | DB test so sánh các chỉ số lớp với fixture có Mastery, Assessment và Assignment; kiểm tra Teacher ngoài lớp bị từ chối. |
| UC-15 | DONE cho API hồ sơ/lịch sử hiện có | DB test ghi fixture Practice, Assessment, HintUsage, Mastery, ErrorEvidence rồi đọc lại qua API; có kiểm tra ownership. Đây là API test, không phải browser E2E. |
| UC-16 | DONE cho drill-down evidence đã lưu | DB test nối occurrence tới Attempt, version, thời điểm và context; kiểm tra quyền và không trả answer data/key. Chỉ xem được metadata/evidence thực sự được lưu. |
| UC-17 | PARTIAL về nghiệp vụ chính thức | MVP hiện dùng guard: cùng Error Type phải xuất hiện trên ít nhất hai Attempt khác nhau. Test chặn một Attempt và loại lỗi khác nhau. Đây là gợi ý ôn tập tạm thời, không phải chẩn đoán hoặc BR đã duyệt. |
| UC-18 | DONE cho review Recommendation hiện có | DB test chạy Accept, Modify, Reject; Accept/Modify tạo Assignment, Reject không tạo, thao tác lặp bị từ chối. |
| UC-19 | DONE cho link/unlink API; PARTIAL assertion retention | DB test phát hành/redeem mã, xác nhận DB lưu hash, từ chối người không có mã và unlink quan hệ. Source chỉ xóa quan hệ link; test hiện chưa assert lại Attempt/Mastery sau unlink. |
| UC-20 | DONE cho progress API hiện có | DB test có Practice, Hint, Assessment và Mastery, đọc dữ liệu con đã link; Parent không liên kết bị từ chối. Mastery trả về là hiện tại. |
| UC-21 | PARTIAL về kiểm thử route riêng | Assignment và activity summary được trả qua progress và có kiểm tra quyền Parent. Chưa thấy DB integration test gọi trực tiếp endpoint /activities; browser E2E chưa xác nhận. |
| UC-22 | DONE cho báo cáo kỳ và Mastery hiện tại | DB test đối chiếu Practice, Assessment, Hint, Assignment, accuracy/null, range sai và xác nhận report không ghi Mastery. Không có Mastery snapshot lịch sử. |

Các trạng thái trên mô tả code và test hiện có; chúng không khẳng định từng BR/FR/NFR đã được nhóm phê duyệt.

## 3. Đặc tả chi tiết

### UC-10 — Quản lý lớp học và danh sách học sinh

- **Actor:** Teacher đã đăng nhập, active và được duyệt.
- **Trigger:** Teacher mở /teacher và chọn mục lớp học.
- **Description:** Xem, tạo/sửa lớp thuộc mình; xem roster, thêm Student active và rút Student khi điều kiện hiện tại cho phép.
- **Preconditions:** Session Teacher còn hiệu lực; Teacher có quyền hoạt động; lớp cần sửa thuộc Teacher; Student cần quản lý có tài khoản active.
- **Postconditions:** Lớp hoặc liên kết thành viên hợp lệ được lưu. Việc rút thành viên chỉ xóa liên kết lớp; lịch sử học tập không bị xóa bởi thao tác này.
- **Quy tắc được quan sát trong code:** Backend lấy Teacher ID từ session; lớp phải thuộc Teacher; grade phải tồn tại; thêm Student tìm theo username và chỉ nhận Student active; rút Student bị chặn nếu còn Assignment mở. Phân loại Assignment nào được xem là “mở” là quy tắc triển khai hiện tại, cần nhóm xác nhận nếu tài liệu nghiệp vụ quy định khác.
- **Main Flow:**
  1. UI tải GET /api/v1/teacher/classes và GET /api/v1/teacher/grades.
  2. Teacher chọn một lớp; UI tải GET /api/v1/teacher/classes/{classId}/students.
  3. Teacher chọn một thao tác quản lý lớp/thành viên; thực hiện một nhánh Alternate Flow phù hợp.
- **Alternate Flows:**
  - **A1 — Tạo lớp:** Teacher gửi tên, grade và school year qua POST /api/v1/teacher/classes; server xác thực grade, tạo class code và lưu.
  - **A2 — Sửa lớp:** Teacher gửi tên/school year qua PUT /api/v1/teacher/classes/{classId}; server kiểm tra owner rồi lưu.
  - **A3 — Thêm Student:** Teacher gửi username qua POST /api/v1/teacher/classes/{classId}/students; server kiểm tra owner, vai trò/trạng thái và membership trước khi lưu.
  - **A4 — Rút Student hợp lệ:** Khi không còn Assignment mở, server xóa liên kết classroom_students và trả thành công; dữ liệu Attempt/Assignment đã lưu còn nguyên.

- **Exception Flows:**
  - **E1:** Chưa đăng nhập hoặc sai role: request bị từ chối.
  - **E2:** Lớp ngoài quyền hoặc Student không thuộc lớp: server từ chối.
  - **E3:** Grade không tồn tại hoặc không tìm thấy Student active: không ghi thay đổi.
  - **E4:** Student còn Assignment mở: thao tác rút bị từ chối; lịch sử vẫn giữ.
  - **E5:** Dữ liệu lớp/năm học không hợp lệ: validation từ chối.

### UC-11 — Xem chương trình học và học liệu

- **Actor:** Teacher đã đăng nhập, active và được duyệt.
- **Trigger:** Teacher chọn tab Chương trình & Học liệu cho một lớp.
- **Description:** Tra cứu curriculum và danh mục nội dung theo grade của lớp; không tạo/sửa nội dung Admin.
- **Preconditions:** Session Teacher hợp lệ; lớp thuộc Teacher.
- **Postconditions:** Chỉ đọc; curriculum và nội dung không đổi.
- **Quy tắc được quan sát trong code:** API xác minh owner rồi lấy grade lớp; curriculum lấy Lesson PUBLISHED; danh mục lọc Exercise APPROVED và Assessment khả dụng theo grade/Teacher. Response là metadata, không phải bản đầy đủ media components.
- **Main Flow:**
  1. UI gọi GET /api/v1/teacher/classes/{classId}/curriculum.
  2. Server xác minh quyền lớp, lấy grade và truy vấn Lesson đã publish.
  3. UI gọi GET /api/v1/teacher/classes/{classId}/content.
  4. Server đọc metadata Lesson/Material/Exercise/Assessment theo grade và loại bỏ Exercise/Assessment không đủ điều kiện sử dụng.
  5. UI nhóm danh mục theo môn/chủ đề/lesson/loại để Teacher lựa chọn nội dung.
- **Alternate Flows:**
  - **A1:** Không có nội dung phù hợp: UI hiển thị danh sách rỗng/empty state.
  - **A2:** Nội dung draft, chưa approved hoặc chưa publish không xuất hiện trong danh mục đủ điều kiện giao.
- **Exception Flows:**
  - **E1:** Session thiếu hoặc lớp ngoài quyền: request bị từ chối.
- **Giới hạn:** Chưa có Teacher API trả đủ TEXT/IMAGE/VIDEO/AUDIO/INTERACTIVE components để preview như Student; không mô tả UC-11 như media preview hoàn chỉnh.

### UC-12 — Giao và quản lý bài luyện tập

- **Actor:** Teacher giao bài; Student nhận và làm bài.
- **Trigger:** Teacher chọn Giao bài và lưu một Practice Assignment.
- **Description:** Chọn Exercise, lớp và recipient; Student mở bài được giao, dùng Hint, nộp bài; Teacher xem trạng thái.
- **Preconditions:** Teacher sở hữu lớp; nội dung được duyệt và khả dụng cho grade; mỗi recipient thuộc lớp.
- **Postconditions:** Assignment, items và recipients được lưu. Attempt phát sinh từ bài giao có assignment_id; recipient chuyển trạng thái theo tiến độ.
- **Quy tắc được quan sát trong code:** Loại nội dung/recipient trùng bị từ chối; nội dung phải còn khả dụng; recipient phải đang thuộc lớp; thời điểm due nếu có phải ở tương lai và sau availableFrom. Backend định danh Student qua session, kiểm tra assignment recipient, status và thời gian khi mở/Hint/submit.
- **Main Flow:**
  1. Teacher gửi POST /api/v1/teacher/assignments với kind PRACTICE, classroomId, contentIds và studentIds.
  2. TeacherCoreService xác minh owner, lớp/grade, Exercise approved, membership và thời gian.
  3. Backend ghi Assignment, assignment_items và assignment_students trong transaction.
  4. Student đọc GET /api/v1/learning/assignments; khi chọn bài, đọc GET /api/v1/learning/assignments/{assignmentId} hoặc /exercises.
  5. Student mở một Exercise qua POST /api/v1/learning/assignments/{assignmentId}/practice/exercises/{exerciseId}/runs.
  6. Backend lấy Student từ session; xác minh recipient, Assignment còn khả dụng, thời gian và item; tạo/tiếp tục Attempt gắn assignment_id cùng Exercise Version.
  7. Student có thể xin Hint; server ghi HintUsage gắn với Attempt.
  8. Student nộp đáp án; backend chấm ở server, ghi Attempt và cập nhật assignment_students.
  9. Teacher đọc GET /api/v1/teacher/assignments/{assignmentId}/students để xem trạng thái và số Attempt.
- **Alternate Flows:**
  - **A1:** Assignment chưa tới availableFrom: Student chưa được mở.
  - **A2:** Student nộp lại một Attempt đã kết thúc: API trả lại kết quả đã lưu, không tạo Attempt thứ hai.
  - **A3:** Practice run tự luyện đang mở có thể được đóng/abandon có lưu lịch sử trước khi mở run giao bài.
- **Exception Flows:**
  - **E1:** Student không phải recipient, Teacher dùng Student endpoint, hoặc Student ID gửi trong request không khớp session: từ chối.
  - **E2:** Assignment không publish, item không thuộc bài, bài chưa mở hoặc đã quá hạn: từ chối tại backend.
  - **E3:** Request tạo Assignment có nội dung/recipient trùng hoặc thời hạn không hợp lệ: không ghi transaction.
- **Test scope:** Test PostgreSQL cover assignment flow API; chưa xác nhận thao tác trên trình duyệt thật trong đợt này.
### UC-13 — Tạo và giao bài đánh giá

- **Actor:** Teacher tạo/giao; Student làm Assessment.
- **Trigger:** Teacher chọn một Assessment đã publish hoặc mở builder để tạo Assessment từ Exercise được duyệt.
- **Description:** Cấu hình nội dung đánh giá, lớp, recipients và thời gian; source Exercise thuộc quyền quản trị Admin, Teacher không sửa nội dung gốc.
- **Preconditions:** Teacher sở hữu lớp; recipients thuộc lớp; Assessment hoặc Exercise phải khả dụng cho grade; Session Student hợp lệ khi bắt đầu.
- **Postconditions:** Assessment/Assignment/recipients được lưu. Khi Student bắt đầu, AssessmentSession và từng Exercise Version được pin; sau hoàn tất lưu kết quả, trạng thái Assignment và policy Mastery được cập nhật.
- **Quy tắc được quan sát trong code:** Existing assessment phải publish/khả dụng; builder hiện yêu cầu đúng 5 Exercise khác nhau, cùng một Skill và được hỗ trợ/approved cho grade. Một số Skill cần bộ 11 câu thì dùng Assessment có sẵn. Assessment Assignment cần dueAt hợp lệ. Session đã bắt đầu tiếp tục dùng version đã pin; answer_key không gửi trong response câu hỏi.
- **Main Flow:**
  1. Teacher có thể chọn Assessment đã publish rồi gửi POST /api/v1/teacher/assignments với kind ASSESSMENT, một contentId, recipients và thời gian.
  2. Hoặc Teacher chọn 5 Exercise từ một Skill hỗ trợ rồi gửi POST /api/v1/teacher/assessments với lớp, recipients và dueAt.
  3. Backend kiểm tra owner, grade, approval, số câu, Skill, recipient và deadline; nhánh builder tạo Assessment và các câu theo thứ tự rồi tạo Assignment trong transaction.
  4. Student xem danh sách bài được giao; bắt đầu qua POST /api/v1/learning/assignments/{assignmentId}/assessment/sessions.
  5. Backend kiểm tra assignment recipient/status/time và lưu AssessmentSession cùng Exercise Version cho từng câu.
  6. Student lấy Attempt cho từng câu, lưu đáp án; server giữ đáp án chấm ở backend.
  7. Student hoàn tất session; backend chấm theo version đã pin, lưu Attempt/result snapshot, cập nhật assignment completion và Mastery theo policy đang dùng.
  8. Teacher đọc trạng thái recipient bằng GET /api/v1/teacher/assignments/{assignmentId}/students.
- **Alternate Flows:**
  - **A1:** Teacher chọn Assessment có sẵn; không chạy builder 5 câu.
  - **A2:** Với Skill yêu cầu bộ 11 câu theo code hiện tại (NUM-02/NUM-03), builder 5 câu từ chối và Teacher dùng bộ Assessment có sẵn.
  - **A3:** Student mở lại session còn hiệu lực của cùng Assignment thì tiếp tục snapshot đã lưu.
- **Exception Flows:**
  - **E1:** Số câu khác 5, câu trùng, nhiều Skill, Exercise chưa approved/chưa hỗ trợ hoặc sai grade: builder từ chối.
  - **E2:** Recipient ngoài lớp, Teacher ngoài quyền, Assignment chưa tới thời điểm mở/quá hạn hoặc dueAt sai: từ chối.
  - **E3:** Student không được phép truy cập answer_key; request trả dữ liệu câu hỏi công khai và session snapshot.
- **Giới hạn:** Test PostgreSQL của builder xác nhận NUM-01. Không tuyên bố tất cả Skill có builder, số câu, grader hoặc kiểm thử tương đương. Chưa có browser E2E xác nhận toàn luồng.

### UC-14 — Xem kết quả và tiến độ lớp

- **Actor:** Teacher.
- **Trigger:** Teacher mở tab Tiến độ của lớp.
- **Description:** Xem các chỉ số lớp được tổng hợp từ dữ liệu học tập đã lưu.
- **Preconditions:** Session Teacher hợp lệ; classroom thuộc Teacher.
- **Postconditions:** Không sửa Attempt, AssessmentSession hoặc Mastery.
- **Quy tắc được quan sát trong code:** API progress chỉ cho Teacher sở hữu lớp; các trường gồm số kỹ năng theo mức mastery, assessed skills, assigned/completed work và assessment accuracy khi có mẫu số. Practice đúng đơn lẻ không tự động được diễn giải thành Mastery.
- **Main Flow:**
  1. UI gọi GET /api/v1/teacher/classes/{classroomId}/progress.
  2. Service xác minh Teacher active và classroom ownership.
  3. Repository tổng hợp chỉ số theo Student của lớp từ Mastery, Assessment và Assignment.
  4. UI hiển thị DTO; thiếu dữ liệu thì hiển thị trạng thái rỗng hoặc giá trị không có mẫu số theo response.
- **Alternate Flows:**
  - **A1:** Lớp chưa có hoạt động: response vẫn có thể chứa Student nhưng chỉ số bằng 0/null theo dữ liệu.
- **Exception Flows:**
  - **E1:** Teacher ngoài lớp hoặc chưa đăng nhập: từ chối.
- **Giới hạn kiểm thử:** PostgreSQL fixture kiểm tra giá trị cụ thể, không phải quan sát browser với tài khoản người dùng thật.

### UC-15 — Xem hồ sơ học tập của học sinh

- **Actor:** Teacher.
- **Trigger:** Teacher chọn một Student thuộc lớp mình.
- **Description:** Xem dữ liệu tổng hợp theo Skill và lịch sử Practice/Assessment đã lưu.
- **Preconditions:** Session Teacher active; Student còn thuộc classroom do Teacher quản lý.
- **Postconditions:** Chỉ đọc; không thay đổi learning data.
- **Quy tắc được quan sát trong code:** Server xác minh Teacher và membership; response lịch sử có ID Attempt, version, mốc thời gian, kết quả và Hint count; không trả answer key. Mastery là trạng thái hiện tại, không phải snapshot từng ngày.
- **Main Flow:**
  1. UI gọi GET /api/v1/teacher/students/{studentId}/learning.
  2. Backend xác minh quyền lớp và truy vấn Practice, Assessment, HintUsage, Mastery, Evidence.
  3. UI chọn Skill; gọi GET /api/v1/teacher/students/{studentId}/skills/{skillCode}/history.
  4. Backend đọc Attempt/Version/AssessmentSession/Evidence theo Skill, ánh xạ DTO an toàn và trả về.
- **Alternate Flows:**
  - **A1:** Skill chưa có lịch sử: trả mảng rỗng cho phần lịch sử.
- **Exception Flows:**
  - **E1:** Student không thuộc phạm vi Teacher hoặc chưa đăng nhập: từ chối.
- **Giới hạn kiểm thử:** DB test tạo fixture trực tiếp trong PostgreSQL rồi gọi API đọc; không phải cả lịch sử được sinh bằng browser tương tác.

### UC-16 — Phân tích lỗi và xem bằng chứng lỗi

- **Actor:** Teacher.
- **Trigger:** Teacher mở nhóm Error Evidence rồi chọn một Student, Skill và Error Type.
- **Description:** Xem các occurrence đã lưu và truy ngược từng occurrence tới Attempt nguồn.
- **Preconditions:** Session Teacher active; Teacher sở hữu lớp và Student là thành viên.
- **Postconditions:** Chỉ đọc; không sửa Evidence/Attempt/câu trả lời.
- **Quy tắc được quan sát trong code:** Mỗi occurrence nối ErrorEvidence với Attempt, Exercise và Version; API lọc theo lớp/Student scope. Không trả answer_data, answer_key hoặc grading rule.
- **Main Flow:**
  1. UI gọi GET /api/v1/teacher/classes/{classroomId}/evidence-groups.
  2. Backend kiểm tra quyền lớp và trả nhóm theo Skill/Error Type, occurrence/student/attempt counts.
  3. Teacher chọn Student và nhóm lỗi; UI gọi GET /api/v1/teacher/classes/{classroomId}/evidence-groups/{skillCode}/{errorCode}/students/{studentId}/occurrences.
  4. Service xác minh ownership và membership; repository join ErrorEvidence, Attempt, Exercise và Exercise Version.
  5. UI hiển thị loại lỗi, Skill, Attempt ID, thời gian, lần làm, Exercise/version và context đã lưu.
- **Alternate Flows:**
  - **A1:** Không có occurrence phù hợp: trả danh sách rỗng.
- **Exception Flows:**
  - **E1:** Teacher ngoài lớp, Student không thuộc lớp hoặc chưa đăng nhập: từ chối.
  - **E2:** Không có trường dữ liệu đã lưu: không suy đoán hoặc dựng lại câu trả lời.
- **Giới hạn:** Evidence chỉ phản ánh các bản ghi đã tạo bởi grading/evidence pipeline; không đại diện toàn bộ thao tác hay nguyên nhân tâm lý của học sinh.

### UC-17 — Nhóm bằng chứng và gợi ý ôn tập theo lỗi

- **Actor:** Teacher.
- **Trigger:** Teacher xem nhóm evidence hoặc yêu cầu refresh gợi ý.
- **Description:** Nhóm Evidence hiển thị quan sát được lưu; Recommendation là gợi ý ôn tập có giải thích, không phải phân loại chẩn đoán.
- **Preconditions:** Teacher sở hữu lớp; dữ liệu Attempt đã nộp và ErrorEvidence đã ghi.
- **Postconditions:** Đọc nhóm không sửa learning data. Refresh có thể lưu Recommendation pending nếu guard hiện tại và nội dung gợi ý đều hợp lệ.
- **Quy tắc được quan sát trong code:** Policy hiện tại yêu cầu Error Type lặp trên ít nhất hai Attempt khác nhau; nhiều Evidence trên cùng Attempt không tăng số Attempt độc lập. Còn có guard theo Mastery và Exercise khả dụng. Ngưỡng là chính sách triển khai MVP có thể điều chỉnh, không phải BR được phê duyệt hoặc chẩn đoán.
- **Main Flow:**
  1. UI gọi GET /api/v1/teacher/classes/{classId}/evidence-groups; API vẫn có thể trả một occurrence đơn lẻ như quan sát.
  2. Teacher gọi POST /api/v1/teacher/classes/{classId}/recommendations/refresh.
  3. Service lấy Mastery hiện tại, số Attempt riêng có cùng Error Type, Skill và Exercise approved.
  4. Policy đánh giá tín hiệu; khi điều kiện kỹ thuật đạt, server lưu Recommendation với lý do, số Attempt nguồn và metadata.
  5. UI hiển thị lý do và số nguồn bằng chứng; Teacher có thể chuyển sang UC-18 để quyết định.
- **Alternate Flows:**
  - **A1:** Một occurrence hoặc nhiều occurrence trong cùng Attempt: vẫn hiển thị observation, không tạo gợi ý pattern lặp.
  - **A2:** Hai Attempt nhưng Error Type khác nhau: không gộp thành cùng pattern.
  - **A3:** Thiếu Exercise khả dụng hoặc guard Mastery không đạt: không tạo Recommendation.
- **Exception Flows:**
  - **E1:** Teacher ngoài lớp hoặc chưa đăng nhập gọi API: từ chối.
- **Giới hạn:** Ngưỡng hai Attempt là guard tạm thời được Kha/Như thống nhất cho gợi ý MVP; cần nhóm xác nhận cách viết trong báo cáo và không gắn nhãn chẩn đoán.
### UC-18 — Xem và xử lý đề xuất học tập cá nhân hóa

- **Actor:** Teacher.
- **Trigger:** Teacher chọn Accept, Modify hoặc Reject Recommendation.
- **Description:** Teacher quyết định trên đề xuất pending; Assignment chỉ được tạo khi duyệt Accept/Modify hợp lệ.
- **Preconditions:** Teacher active; Recommendation thuộc lớp Teacher quản lý; status đang PENDING.
- **Postconditions:** Quyết định được ghi và có liên kết Assignment với Accept/Modify. Reject không tạo Assignment.
- **Quy tắc được quan sát trong code:** Recommendation được khóa khi review; một Recommendation chỉ review một lần; Exercise thay thế phải approved và cùng Skill; quyền lớp/Student được kiểm tra trước khi tạo Assignment.
- **Main Flow:**
  1. UI tải Recommendation theo classroom và hiển thị reason/evidence count/content choices.
  2. Teacher gửi POST /api/v1/teacher/recommendations/{recommendationId}/review với decision.
  3. Backend khóa row, xác minh Teacher owner và PENDING.
  4. Với Accept, server dùng Exercise gợi ý hoặc lựa chọn hợp lệ; với Modify, kiểm tra Exercise/thông tin Teacher chọn.
  5. Backend tạo Practice Assignment cho Student được đề xuất rồi lưu trạng thái review và assignmentId.
- **Alternate Flows:**
  - **A1 — Reject:** Server ghi REJECTED; không tạo Assignment.
- **Exception Flows:**
  - **E1:** Recommendation không tồn tại/ngoài quyền hoặc đã xử lý: từ chối.
  - **E2:** Decision không hợp lệ, hoặc Exercise không approved/khác Skill: từ chối và không tạo Assignment.
- **Giới hạn test:** PostgreSQL test xác minh Accept, Modify, Reject và request lặp; không browser E2E.

### UC-19 — Liên kết và hủy liên kết Parent–Student

- **Actor:** Student phát hành mã; Parent redeem hoặc unlink.
- **Trigger:** Student yêu cầu cấp mã, Parent nhập mã hoặc chọn hủy liên kết.
- **Description:** Student chủ động phát hành mã dùng một lần; Parent đổi mã lấy liên kết và có thể thu hồi liên kết.
- **Preconditions:** Student/Parent đăng nhập; tài khoản active; Student chưa cần có Parent link tương ứng.
- **Postconditions:** Khi redeem hợp lệ, parent_student_links được tạo. Khi unlink, quyền truy cập qua liên kết bị thu hồi; implementation chỉ xóa quan hệ link, còn lịch sử không bị xóa bởi câu lệnh này. Test chưa đọc lại lịch sử sau unlink.
- **Quy tắc được quan sát trong code:** Mã 43 ký tự Base64 URL-safe, hết hạn sau 15 phút; DB lưu SHA-256 hash; endpoint phát hành/redeem có rate limit; redeem nguyên tử và một lần.
- **Main Flow:**
  1. Student gọi POST /api/v1/parent/link-code; server sinh mã và chỉ trả mã thô trong response một lần.
  2. Student chia sẻ mã ngoài hệ thống cho Parent.
  3. Parent gửi mã qua POST /api/v1/parent/links.
  4. Backend rate-limit, validate format/active role, băm mã và redeem code chưa dùng/chưa hết hạn.
  5. Server tạo liên kết, trả Child DTO; Parent gọi GET /api/v1/parent/children để xem các link.
- **Alternate Flows:**
  - **A1 — Unlink:** Parent gọi DELETE /api/v1/parent/children/{studentId}; quan hệ bị xóa, quyền xem dữ liệu của Child qua link đó chấm dứt.
- **Exception Flows:**
  - **E1:** Role sai, session thiếu, mã sai/hết hạn/đã dùng hoặc vượt rate limit: request bị từ chối.
  - **E2:** Mã thô không được lưu trong database.
- **Giới hạn kiểm thử:** DB test xác nhận mã được lưu dạng hash, link/redeem và unlink quan hệ. Chưa có assertion riêng xác nhận Attempt/Mastery còn đọc được sau unlink; source xóa row liên kết, không mô tả đây là một test retention đã chạy.

### UC-20 — Xem tiến độ và hồ sơ học tập của con

- **Actor:** Parent.
- **Trigger:** Parent chọn một Child đã liên kết và mở Tiến độ.
- **Description:** Xem chỉ số Skill, activity và Assignment theo khoảng ngày; Mastery được trả về là mức hiện tại.
- **Preconditions:** Parent active và link còn hiệu lực.
- **Postconditions:** Chỉ đọc; không thay đổi Attempt, Assignment hoặc Mastery.
- **Quy tắc được quan sát trong code:** Parent được kiểm tra mỗi request; thiếu ngày thì mặc định 30 ngày gần nhất theo UTC; không nhận range đảo hoặc start quá 365 ngày so với end.
- **Main Flow:**
  1. UI gọi GET /api/v1/parent/children/{studentId}/progress?from=...&to=....
  2. Service xác minh Parent active và link Student, chuẩn hóa range UTC.
  3. Repository đọc activity/Assignment trong kỳ và Mastery hiện tại theo Skill.
  4. UI hiển thị tiến độ kỳ và phân biệt nhãn Mastery hiện tại.
- **Alternate Flows:**
  - **A1:** Thiếu from/to: dùng end=today UTC nếu thiếu to; start=end trừ 30 ngày nếu thiếu from.
  - **A2:** Không có hoạt động trong kỳ: trả dữ liệu kỳ rỗng; Mastery hiện tại vẫn là thông tin tại thời điểm đọc nếu có.
- **Exception Flows:**
  - **E1:** Parent chưa active, Child không linked hoặc range sai/quá dài: từ chối.
- **Giới hạn:** Không có historical Mastery snapshot nên không thể tái hiện Mastery tại ngày cũ.

### UC-21 — Xem hoạt động được giao của con

- **Actor:** Parent.
- **Trigger:** Parent mở mục Hoạt động/Bài được giao của Child.
- **Description:** Xem Practice/Assessment activity và trạng thái Assignment của Student đã link.
- **Preconditions:** Parent active; link còn hiệu lực.
- **Postconditions:** Chỉ đọc; Parent không nộp bài thay Student.
- **Quy tắc được quan sát trong code:** GET /activities trả activity; Assignment được trả trong progress; mỗi request xác minh Parent–Student link. Response không nhằm cung cấp đáp án hoặc Recommendation pending.
- **Main Flow:**
  1. Parent chọn Child; ParentPages hiện tại gọi GET /api/v1/parent/children/{studentId}/progress?from=...&to=....
  2. Backend xác minh link và trả activity cùng Assignment/status trong cùng progress response; UI hiển thị chúng ở chế độ chỉ đọc.
  3. API GET /api/v1/parent/children/{studentId}/activities?from=...&to=... cũng tồn tại và trả Practice/Assessment activity, nhưng trang hiện tại không gọi route riêng này.

- **Alternate Flows:**
  - **A1:** Không có activity/Assignment trong kỳ: UI hiển thị empty state.
- **Exception Flows:**
  - **E1:** Parent chưa link Child, account không active hoặc range không hợp lệ: từ chối.
- **Giới hạn kiểm thử:** PostgreSQL test có kiểm tra activity và Assignment trong response progress cùng quyền linked-child; chưa thấy test gọi trực tiếp endpoint /activities. Parent UI có component test cơ bản, chưa browser E2E. Vì vậy UC-21 được đánh dấu PARTIAL về test coverage.

### UC-22 — Báo cáo học tập của con theo khoảng ngày

- **Actor:** Parent.
- **Trigger:** Parent chọn khoảng from/to hoặc mở report mặc định.
- **Description:** Xem tổng hợp số liệu Practice, Assessment, Hint và Assignment trong kỳ, cùng Mastery hiện tại.
- **Preconditions:** Parent active, linked Child, range hợp lệ.
- **Postconditions:** Chỉ đọc; report không cập nhật Mastery.
- **Quy tắc được quan sát trong code:** Range tối đa 365 ngày, chuẩn hóa theo UTC; accuracy trả null khi không có mẫu số; Mastery là hiện trạng, không phải snapshot tại ngày cuối kỳ.
- **Main Flow:**
  1. UI gọi GET /api/v1/parent/children/{studentId}/report?from=...&to=....
  2. Backend xác minh link và validate range.
  3. Repository đọc Practice, HintUsage, Assessment, Assignment trong kỳ cùng Mastery hiện tại.
  4. Service tính counts, completed work và accuracy/null; UI ghi rõ Mastery hiện tại.
- **Alternate Flows:**
  - **A1:** Thiếu from/to: áp dụng khoảng mặc định 30 ngày gần nhất theo UTC.
  - **A2:** Không có Practice/Assessment trong kỳ: count bằng 0, accuracy của mẫu số rỗng là null.
- **Exception Flows:**
  - **E1:** Parent không link Student, from sau to hoặc range quá 365 ngày: từ chối.
- **Giới hạn:** Không có snapshot Mastery lịch sử; không dùng Mastery hiện tại để mô tả trạng thái ở ngày quá khứ.
## 4. Acceptance Criteria dự thảo và truy vết UC → AC → Test

AC dưới đây là tiêu chí đề xuất có thể kiểm chứng, bám theo code/test hiện có. Tên test bên dưới là method thật; các test PostgreSQL chỉ chạy khi cấu hình môi trường integration test. Test dùng fixture dữ liệu và rollback. Những dòng ghi “chưa có test trực tiếp” là khoảng trống, không phải test pass.

| UC / AC | Tiêu chí có thể kiểm chứng | Test evidence thực tế |
| --- | --- | --- |
| UC-10 / AC-10.1 | Anonymous, sai role, Teacher ngoài quyền hoặc thiếu CSRF với mutation bị từ chối. | [teacherOwnershipCsrfAndStudentRoleAreEnforced](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherCoreDatabaseTest.java#L67) |
| UC-10 / AC-10.2 | Tạo lớp, thêm Student active và roster chỉ trả đúng thành viên đã liên kết. | [createsClassRosterPracticeAndAssessmentInPostgres](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherCoreDatabaseTest.java#L81) |
| UC-10 / AC-10.3 | Sửa lớp thành công; rút Student khi còn Assignment mở bị từ chối; sau khi điều kiện đóng, chỉ membership bị xóa và Attempt/Assignment status còn. | [classCanBeUpdatedAndStudentRemovedWithoutDeletingLearningHistory](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherCoreDatabaseTest.java#L161) |
| UC-11 / AC-11.1 | Curriculum và danh mục metadata phải có Lesson published thuộc grade và khớp ID/code/title lưu trong PostgreSQL. | [createsClassRosterPracticeAndAssessmentInPostgres](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherCoreDatabaseTest.java#L81) |
| UC-11 / AC-11.2 | UI nhóm curriculum theo topic và lọc danh sách hiển thị theo topic/Skill selection. | [TeacherCorePage.test.tsx](../../frontend/src/features/teacher/pages/TeacherCorePage.test.tsx#L147) (component test dùng mock; không xác nhận API thật/media preview) |
| UC-12 / AC-12.1 | Teacher tạo Practice Assignment cho Student thuộc lớp; item và recipient được lưu. | [createsClassRosterPracticeAndAssessmentInPostgres](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherCoreDatabaseTest.java#L81) |
| UC-12 / AC-12.2 | Student recipient mới mở được; Student khác/Teacher bị từ chối; test xác nhận future availableFrom chặn mở bài và dueAt đã qua chặn yêu cầu Hint. | [practiceAttemptIsOwnedLinkedAndCompleted](../../backend/src/test/java/com/aitutor/modules/teacher/controller/AssignmentFlowDatabaseTest.java#L88) |
| UC-12 / AC-12.3 | Attempt gắn assignment_id/version, HintUsage được ghi; submit lặp không nhân Attempt; recipient hoàn tất và Teacher đọc trạng thái. | [practiceAttemptIsOwnedLinkedAndCompleted](../../backend/src/test/java/com/aitutor/modules/teacher/controller/AssignmentFlowDatabaseTest.java#L88) |
| UC-13 / AC-13.1 | PostgreSQL test tạo Assessment từ 5 Exercise approved NUM-01 thuộc một Skill, gắn Assignment và recipient hợp lệ. | [teacherCreatedAssessmentPinsVersionsAndUpdatesMastery](../../backend/src/test/java/com/aitutor/modules/teacher/controller/AssignmentFlowDatabaseTest.java#L165) |
| UC-13 / AC-13.2 | Session lưu version đã pin, response không có answer_key, Attempt liên kết session/Assignment; complete lặp không nhân bản kết quả, completion/Mastery được lưu. | [teacherCreatedAssessmentPinsVersionsAndUpdatesMastery](../../backend/src/test/java/com/aitutor/modules/teacher/controller/AssignmentFlowDatabaseTest.java#L165) |
| UC-13 / AC-13.3 | UI composer hiển thị chọn đúng 5 câu cùng Skill; test này xác nhận component state/selection bằng mock. | [TeacherCorePage.test.tsx](../../frontend/src/features/teacher/pages/TeacherCorePage.test.tsx#L147) (không chứng minh các Skill khác có builder tương đương) |
| UC-13 / AC-13.4 | Builder từ chối 5 câu khác Skill và từ chối Skill cần bộ 11 câu; đây là unit test service, không phải PostgreSQL/browser test. | [teacherAssessmentRequiresFiveExercisesFromSingleSkill](../../backend/src/test/java/com/aitutor/modules/teacher/service/TeacherCoreServiceTest.java#L107); [teacherAssessmentRejectsElevenQuestionRecognitionSkills](../../backend/src/test/java/com/aitutor/modules/teacher/service/TeacherCoreServiceTest.java#L122) |
| UC-14 / AC-14.1 | Class progress trả đúng số Skill/Assessment/Assignment/Completion/Accuracy của fixture; Teacher khác bị từ chối. | [classInsightsAreScopedAndDoNotInventRecommendationsWithoutEvidence](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherInsightsDatabaseTest.java#L39) |
| UC-15 / AC-15.1 | Profile/history trả Practice, Assessment, Hint, Mastery và Evidence từ dữ liệu DB cho Teacher lớp; anonymous/Teacher ngoài phạm vi bị từ chối. | [studentLearningProfileReadsPracticeAssessmentHintsMasteryAndEvidenceForTeacherOnly](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherInsightsDatabaseTest.java#L96) |
| UC-16 / AC-16.1 | Occurrence trả Attempt/version/time/context/Error Type; không có answerData/answerKey; Teacher ngoài lớp hoặc Student ngoài lớp bị từ chối. | [teacherCanDrillDownFromEvidenceToItsAttemptWithoutReceivingAnswerData](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherInsightsDatabaseTest.java#L326) |
| UC-17 / AC-17.1 | Nhiều Evidence trên một Attempt không được đếm thành nhiều Attempt; một Attempt không tạo gợi ý lặp. | [doesNotTreatEvidenceFromOneAttemptAsARepeatedSignal](../../backend/src/test/java/com/aitutor/modules/teacher/service/TeacherRecommendationPolicyTest.java#L11) và [evidenceBackedRecommendationCanBeReviewedIntoAStudentAssignment](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherInsightsDatabaseTest.java#L174) |
| UC-17 / AC-17.2 | Hai Attempt với Error Type khác nhau không bị gộp; cùng Error Type ở hai Attempt riêng có thể đưa ra gợi ý kèm evidenceAttemptCount nếu guard khác đạt. | [evidenceBackedRecommendationCanBeReviewedIntoAStudentAssignment](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherInsightsDatabaseTest.java#L174) |
| UC-18 / AC-18.1 | Accept/Modify lưu quyết định và tạo đúng Assignment; Modify chỉ chọn Exercise phù hợp cùng Skill. | [evidenceBackedRecommendationCanBeReviewedIntoAStudentAssignment](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherInsightsDatabaseTest.java#L174) |
| UC-18 / AC-18.2 | Reject không tạo Assignment; review lặp bị từ chối. | [evidenceBackedRecommendationCanBeReviewedIntoAStudentAssignment](../../backend/src/test/java/com/aitutor/modules/teacher/controller/TeacherInsightsDatabaseTest.java#L174) |
| UC-19 / AC-19.1 | Student phát hành code; DB lưu hash; Parent redeem thành công sau khi nhập code; lần redeem tiếp theo bằng code đã dùng bị từ chối. | [studentIssuedCodeLinksOnlyItsParentAndParentDataCanBeReadBack](../../backend/src/test/java/com/aitutor/modules/parent/controller/ParentDatabaseTest.java#L42) |
| UC-19 / AC-19.2 | Unlink xóa quan hệ Parent–Student. Test hiện chưa kiểm tra Attempt/Mastery sau unlink. | [studentIssuedCodeLinksOnlyItsParentAndParentDataCanBeReadBack](../../backend/src/test/java/com/aitutor/modules/parent/controller/ParentDatabaseTest.java#L42) |
| UC-20 / AC-20.1 | Parent linked đọc progress chứa Practice, Hint, Assessment, Assignment và Mastery từ fixture; stranger bị từ chối; range lỗi bị từ chối. | [studentIssuedCodeLinksOnlyItsParentAndParentDataCanBeReadBack](../../backend/src/test/java/com/aitutor/modules/parent/controller/ParentDatabaseTest.java#L42) |
| UC-21 / AC-21.1 | Assignment/activity summary trong progress chỉ thuộc Child đã link; Parent khác bị từ chối. | [studentIssuedCodeLinksOnlyItsParentAndParentDataCanBeReadBack](../../backend/src/test/java/com/aitutor/modules/parent/controller/ParentDatabaseTest.java#L42) (route /activities riêng chưa có DB assertion được tìm thấy) |
| UC-22 / AC-22.1 | Report theo range trả đúng Practice/Correct/Hint/Assessment/Assignment/accuracy; range rỗng có accuracy null; range đảo bị từ chối. | [studentIssuedCodeLinksOnlyItsParentAndParentDataCanBeReadBack](../../backend/src/test/java/com/aitutor/modules/parent/controller/ParentDatabaseTest.java#L42) |
| UC-22 / AC-22.2 | Đọc report không thay đổi Mastery; UI ghi rõ Mastery hiện tại khi lọc báo cáo theo ngày. | [ParentDatabaseTest](../../backend/src/test/java/com/aitutor/modules/parent/controller/ParentDatabaseTest.java#L120) và [ParentPages.test.tsx](../../frontend/src/features/parent/pages/ParentPages.test.tsx#L35) (UI component test dùng mock) |

## 5. Đối chiếu v2, code và các giới hạn cần giữ

- V2 mô tả UI route /teacher/curriculum và API /api/v1/teacher/curriculum/**; code hiện tại dùng UI /teacher và API /api/v1/teacher/classes/{classId}/curriculum, /content.
- UC-11 là chức năng xem danh mục metadata; Teacher API chưa cung cấp full media preview. Không mô tả nó là CRUD chương trình hoặc preview hoàn chỉnh.
- UC-13 có hai cách giao: chọn Assessment published hoặc tạo Assessment từ 5 Exercise approved cùng Skill; test DB builder đang chứng minh NUM-01. NUM-02/03 dùng bộ 11 câu có sẵn. Không khẳng định 25 Skill hoặc mọi Skill đều có Assessment builder tương đương.
- UC-16 có drill-down tới Attempt metadata, không trả raw response/key. Evidence là loại quan sát được lưu; không suy đoán nguyên nhân nếu thiếu bằng chứng.
- UC-17 group/observation không đồng nghĩa “khó khăn học tập được chẩn đoán”. Guard hai Attempt khác nhau chỉ phục vụ gợi ý MVP; chưa được diễn đạt là BR chính thức.
- UC-21 code có endpoint /activities; direct PostgreSQL route assertion chưa được tìm thấy ở test hiện tại. UC-21 vì vậy PARTIAL về kiểm thử trực tiếp, dù progress response có activities/assignments.
- UC-22 không có snapshot Mastery lịch sử. Report lọc hoạt động theo ngày nhưng Mastery trả mức hiện tại tại thời điểm truy vấn.
- Có seed cho 25 Skill không chứng minh mọi Skill có nội dung, assessment policy, grading, UI và end-to-end test tương đương.
- Không có browser E2E Teacher/Parent trong bằng chứng được đối chiếu cho bản nháp này. Component tests dùng mock không thay thế API/browser E2E.
- Kết quả “15 skipped” thuộc bộ test migration cần PostgreSQL disposable riêng; không ghi là pass.

## 6. Bố trí nội dung trong báo cáo

- **Chương 3 — Phân tích và yêu cầu:** bảng UC/Actor/Trigger, 13 đặc tả chi tiết và AC dự thảo. Chỉ đưa BR/FR/NFR có nguồn chính thức được nhóm/GVHD xác nhận; bảng truy vết test nên đặt ở cuối chương yêu cầu hoặc Chương 6 theo mẫu DOCX.
- **Chương 4 — Thiết kế và triển khai:** kiến trúc, API/controller/service/repository, dữ liệu PostgreSQL và chú thích sequence chính. Ưu tiên UC-10, UC-12, UC-13, UC-19 và UC-22 trong thân chương; UC-16/18 có thể thêm nếu phần cá nhân hóa được trình bày trọng tâm.
- **Phụ lục/hồ sơ thiết kế:** đặt các diagram UC-11, UC-14–18, UC-20–21 cùng toàn bộ 13 SVG độ phân giải gốc. UC-12/13 nhiều lifeline nên dùng trang ngang hoặc phụ lục.
- Tham chiếu mã nguồn ở Chương 4 cần dùng file/link ổn định trong repository, không chụp nguyên toàn bộ source.
- Xem [handoff nội dung báo cáo](./report-chapter-handoff-kha-draft.md) để biết danh sách file, hình và câu hỏi chờ nhóm duyệt.

## 7. Điểm cần Kha/Như/GVHD xác nhận

1. Cung cấp/đối chiếu bản BR/FR/NFR và Use Case v1 đã duyệt; không có toàn văn đó trong repository tại lần audit.
2. UC-11: yêu cầu là danh mục metadata hay cần Teacher xem preview đầy đủ các media components.
3. UC-13: số câu/assessment policy áp dụng theo từng Skill; builder 5 câu hiện chưa được chứng minh tương đương mọi Skill.
4. UC-17: chấp thuận cách mô tả guard hai Attempt khác nhau là gợi ý MVP và không phải chẩn đoán/BR chính thức.
5. UC-10: xác nhận quy tắc rút học sinh khi còn Assignment mở.
6. UC-19: có cần bổ sung assertion riêng rằng Attempt/Mastery còn sau unlink hay mức bằng chứng code/test hiện tại đủ cho báo cáo.
7. UC-21: thêm DB integration test trực tiếp cho GET /activities nếu cần đóng dấu DONE.
8. UC-22: xác nhận chấp nhận hiển thị Mastery hiện tại trong báo cáo kỳ; hiện chưa có snapshot lịch sử.
9. Chọn diagram chính và cách xoay trang theo mẫu DOCX; bản render DOCX mẫu không được visual QA bằng LibreOffice trong môi trường này.

## 8. Source đã đối chiếu

- Teacher core: [TeacherCoreController](../../backend/src/main/java/com/aitutor/modules/teacher/controller/TeacherCoreController.java), [TeacherCoreService](../../backend/src/main/java/com/aitutor/modules/teacher/service/TeacherCoreService.java), [TeacherCoreRepository](../../backend/src/main/java/com/aitutor/modules/teacher/repository/TeacherCoreRepository.java).
- Assignment: [StudentAssignmentController](../../backend/src/main/java/com/aitutor/modules/teacher/controller/StudentAssignmentController.java), [AssignmentLearningService](../../backend/src/main/java/com/aitutor/modules/teacher/service/AssignmentLearningService.java), [StudentLearningService](../../backend/src/main/java/com/aitutor/modules/learning/service/StudentLearningService.java), [LearningRepository](../../backend/src/main/java/com/aitutor/modules/learning/repository/LearningRepository.java).
- Teacher insights/profile: [TeacherInsightsController](../../backend/src/main/java/com/aitutor/modules/teacher/controller/TeacherInsightsController.java), [TeacherInsightsService](../../backend/src/main/java/com/aitutor/modules/teacher/service/TeacherInsightsService.java), [TeacherLearningController](../../backend/src/main/java/com/aitutor/modules/learning/controller/TeacherLearningController.java), [TeacherLearningService](../../backend/src/main/java/com/aitutor/modules/learning/service/TeacherLearningService.java).
- Parent: [ParentController](../../backend/src/main/java/com/aitutor/modules/parent/controller/ParentController.java), [ParentLinkService](../../backend/src/main/java/com/aitutor/modules/parent/service/ParentLinkService.java), [ParentRepository](../../backend/src/main/java/com/aitutor/modules/parent/repository/ParentRepository.java).
- UI: TeacherCorePage, TeacherAnalyticsPage, ParentPages và StudentAssignmentsPages trong frontend/src/features tương ứng.
- Test evidence: các đường dẫn method cụ thể nằm trong bảng AC ở trên.
