# Kiểm toán dữ liệu học tập và khả năng cá nhân hóa

Ngày kiểm toán: 27-11-2026. Phạm vi: mã nguồn, dữ liệu mock và các migration trong repository; chưa truy cập PostgreSQL thực tế. Đường dẫn và số dòng phản ánh trạng thái mã khi kiểm toán.

**Chú giải:** VERIFIED CURRENT IMPLEMENTATION = xác minh trong mã; EXISTING BUT UNUSED = cấu trúc tồn tại nhưng chưa thấy luồng học tập sử dụng; PROPOSED = đề xuất; NOT IMPLEMENTED = chưa tìm thấy triển khai; UNKNOWN / REQUIRES VERIFICATION = cần kiểm tra thêm. Migration tồn tại không chứng minh đã chạy hoặc bảng có dữ liệu.

## 1. Tóm tắt điều hành

- **VERIFIED CURRENT IMPLEMENTATION:** học tập dùng MSW và store trong bộ nhớ trình duyệt; xác thực dùng Spring Boot/PostgreSQL. Dữ liệu học mất khi tải lại trang (`frontend/src/mocks/handlers.ts`, `frontend/src/mocks/learningStore.ts:32`).
- Có tiến độ luyện tập mới nhất, phiên đánh giá, câu trả lời và mastery tính bằng quy tắc mock. Luyện tập không cập nhật mastery. Chưa có engine khuyến nghị hoặc hồ sơ học tập lâu dài.
- V1 đã định nghĩa nhiều bảng nội dung, kết quả và gợi ý, nhưng chưa có backend learning tương ứng, bảng session đánh giá hoặc progress luyện tập. Kiểu bài, định danh, snapshot và bảo mật đáp án chưa khớp.
- Các rủi ro đúng đắn đáng ưu tiên: validator chữ viết NUM-07 từ chối giá trị trên 10; snapshot chưa deep-copy đầy đủ; dữ liệu đánh giá có thể để lộ đáp án; một số quy tắc mastery và evidence chưa đáng tin cậy.
- **UNKNOWN:** trạng thái migration và dữ liệu trong database thật, độ chính xác nhận diện trên thiết bị của trẻ và hiệu quả sư phạm.

## 2. Dữ liệu học tập hiện tại

### Danh tính và nội dung

`frontend/src/types/learning.ts` định nghĩa nội dung, bài tập và kết quả. `frontend/src/features/auth/auth.tsx:55` tạo ID mock `student-${profile.id}`; `frontend/src/mocks/handlers.ts:35` đọc header do client gửi. ID mock không phải khóa BIGINT `users.id` và header không phải cơ sở phân quyền. Backend có `CatalogController` chỉ cung cấp `GET /api/v1/catalog/subjects` từ service in-memory (`backend/src/main/java/com/aitutor/modules/curriculum/controller/CatalogController.java:8`). Không tìm thấy controller learning tương ứng API mock hay entity/repository learning; các DTO trong `backend/src/main/java/com/aitutor/modules/learning/dto/` không chứng minh có service.

Exercise có ID, version ID, skill ID, type, difficulty, instruction, representation và cấu hình theo loại (`frontend/src/types/learning.ts:2`). Dữ liệu NUM-05–16 và OPS-05/06 là mock; UI mô phỏng là mã nguồn, không phải nội dung đã seed database.

### Luyện tập

`PracticeRun` (`frontend/src/types/learning.ts:163`) có `id`, `studentId`, `exerciseId`, `exerciseVersionId`, `lessonId`, `skillId`, `startedAt`, `submittedAt`, `status`, `answerDraft`, `hintCount`, `shownHints`, `result`. `PracticeProgress` (`:180`) thực sự chứa:

| Trường | Nguồn và ý nghĩa |
|---|---|
| `studentId`, `skillId`, `lessonId`, `exerciseId`, `exerciseVersionId` | ID mock liên kết học sinh và nội dung; lưu trong bộ nhớ. |
| `latestAnswer` | Đáp án tương tác được nộp gần nhất. |
| `latestCorrect` | Kết quả chấm mock của lần gần nhất. |
| `latestInteractionType` | Loại tương tác của bài, không tự chứng minh cách học hiệu quả. |
| `totalTries` | Bộ đếm lần nộp, không phải lịch sử từng lần. |
| `lastHintCount` | Số gợi ý đã mở trong lần nộp gần nhất. |
| `lastPracticedAt` | Thời điểm lần nộp gần nhất. |

`submitPracticeRun` (`frontend/src/mocks/learningStore.ts:384`) ghi đè progress và tăng số lượt. Store chỉ giữ run hiện tại theo bài; `answerDraft` được ghi khi nộp, không tự lưu mọi thay đổi. `PracticeSummary` (`:442`) tính số đúng/sai gần nhất, số đúng không dùng hint, tổng lượt và ngày gần nhất, không có chuỗi đúng/sai. Không có lưu trữ PostgreSQL cho các cấu trúc này. Không thấy luyện tập cập nhật `masteryBySkillId`.

### Đánh giá và evidence

Kiểu thực tế là `Attempt`, không phải interface `AssessmentAttempt` riêng (`frontend/src/types/learning.ts:221`). Nó chứa student/exercise/version/representation/lesson, context, session, attemptNumber, status, timestamp, duration, answer, correctness, hintCount và evidence. Skill được suy ra từ session. `AssessmentSession` (`:285`) có assessmentId, studentId, skillId, timestamp, status, questionSetVersion, exerciseVersionIds, correctCount, totalCount và attemptNumber.

Store tạo attempt khi bắt đầu câu (`learningStore.ts:517`); attemptNumber tại đây đếm câu đã bắt đầu trong phiên, không phải số lần làm lại một câu. `saveAssessmentDraft` (`:622`) lưu bản sao đáp án; endpoint mock tên submit chỉ lưu nháp và trả `{saved: true}`. Khi hoàn tất (`:782`), store yêu cầu đủ đáp án, chấm tất cả, tính số đúng và mastery. Không nên suy diễn có thang điểm chuẩn hóa riêng. Duration là chênh lệch thời gian bắt đầu/nộp câu, có thể gồm thời gian rời màn hình; không có thời gian luyện tập đáng tin cậy.

`freezeSnapshot` (`:639`) sao chép/đóng băng một số cấu trúc nhưng không sao chép sâu mọi dữ liệu lồng nhau, ví dụ `visualCount` và `comparisonNumbers`. Không thể đảm bảo snapshot bất biến hoàn toàn. Một số assessment NUM-05–08 được sao chép từ practice rồi đổi ID (`frontend/src/features/learning/data/withinTwentyData.ts:31`), nên không mặc định độc lập với luyện tập.

### Hint và sự kiện

`Hint` định nghĩa thứ tự, mức hỗ trợ và nội dung. `getNextPracticeHint` (`learningStore.ts:466`) mở hint tiếp theo trong run, tăng `hintCount`, giữ `shownHints` tạm thời. Kiểu `HintUsage` (`types/learning.ts:246`) được khai báo, nhưng chưa thấy store tạo/lưu bản ghi usage thực tế. Progress chỉ giữ `lastHintCount`; không có lịch sử hint qua nhiều lần luyện. Không thấy phạt điểm theo số hint; đúng độc lập yêu cầu `hintCount === 0`. Assessment không đi qua luồng hint practice.

`LearningEvent` khai báo cả loại practice/hint, nhưng các lệnh ghi tìm thấy thuộc assessment: bắt đầu, nộp, hoàn thành câu/phiên. Kéo thả, nối, sắp xếp, gom nhóm và tia số được xử lý ở UI hoặc phản ánh trong **đáp án cuối**, không phải lịch sử hành động đã lưu. Cờ đánh dấu câu là state UI tạm; không suy ra hành vi chi tiết từ tổng lượt.

### Nhận diện

NUM-02/06 dùng Web Speech API, `vi-VN`, có xin đồng ý theo phiên tab (`frontend/src/features/learning/components/SpeakNumberExercise.tsx:20`); confidence có thể không có, ngưỡng cấu hình 0,6. NUM-03/07/13 dùng canvas và TensorFlow.js với `public/models/mnist-cnn/model.json`; adapter trả trạng thái, giá trị, confidence, provider/modelVersion `itzdineshx-mnist-cnn` và lỗi; ngưỡng 0,8. Xem `speechRecognition.ts`, `HandwritingRecognitionAdapter.ts`, `recognitionConfig.ts` trong frontend. Chỉ giá trị được chấp nhận đi vào đáp án; status/confidence/provider/model/error không được giữ đầy đủ trong lịch sử. Lỗi kỹ thuật hoặc không chắc chắn không mặc định là học sai.

Ứng dụng không chủ động lưu audio/ảnh canvas thô trong store. Web Speech có thể gửi audio tới dịch vụ tùy trình duyệt; chính sách nhà cung cấp chưa được xác minh. Chưa có chứng cứ kiểm định độ chính xác với trẻ lớp 1. Nhận diện có thể đóng góp vào mastery qua đáp án/loại tương tác, nhưng thiếu evidence độ tin cậy đã kiểm định.

**P0:** `validHandwriting` (`learningStore.ts:134`) xử lý NUM-13 theo số chữ số; nhánh còn lại chỉ chấp nhận 0–10. Vì vậy chữ viết NUM-07 trên 10 có thể bị từ chối.

## 3. Khả năng cá nhân hóa hiện có

**VERIFIED CURRENT IMPLEMENTATION:** `frontend/src/features/learning/domain/mastery.ts` có quy tắc mastery; dữ liệu có prerequisite và tổng hợp progress mới nhất. Assessment hoàn tất cập nhật mastery; không thấy dịch vụ tự động đề xuất bài hay lịch học.

NUM-02/03 yêu cầu bộ 11 câu nhận diện cùng loại; từ 10 câu đúng và không hint mới MASTERED, từ 8 đúng là NEARLY. NUM-06/07 đi theo nhánh chung yêu cầu 11 câu nhận diện nhưng assessment chỉ 5 câu, nên không nên tin mô tả kỳ vọng trong tài liệu cũ. NUM-12/13 có nhánh giới hạn NEARLY. NUM-09/10/11/14–16 và OPS dùng điều kiện hoàn thành, ít nhất 5 câu, tỷ lệ đúng, không hint và đa dạng representation. Representation ID không tự chứng minh evidence có giá trị. Nhánh đếm coi `MULTIPLE_CHOICE` là countedEvidence, dù chọn đáp án không chứng minh trẻ đã đếm; OPS không lưu đầy đủ thao tác đếm.

**NOT IMPLEMENTED:** engine khuyến nghị, cá nhân hóa thống kê/ML/LLM hoặc chatbot. `ExerciseChatContext` là cấu trúc cho tương lai, không chứng minh tích hợp AI. Có thể xây rule-based MVP từ dữ liệu trong phiên, nhưng hiện chưa có cá nhân hóa bền vững.

## 4. Ma trận sẵn sàng

| Chức năng | Mức | Cơ sở / thiếu hụt |
|---|---|---|
| Theo dõi mastery | PARTIALLY_READY | Có rule mock; mất khi reload, một số rule/evidence cần sửa. |
| Xác định skill yếu | PARTIALLY_READY | Có mastery và kết quả gần nhất, chưa có lịch sử bền vững. |
| Gợi ý bài tiên quyết | PARTIALLY_READY | Có prerequisite và lesson–skill; chưa có thuật toán và kết quả bền vững. |
| Chọn độ khó | PARTIALLY_READY | Có nhãn difficulty và kết quả gần nhất; chưa có chính sách thích nghi. |
| Điều chỉnh hint | PARTIALLY_READY | Có thứ tự/mức hint và số mở trong run; chưa có chính sách hay lịch sử. |
| Đề xuất luyện thêm | PARTIALLY_READY | Có kết quả gần nhất và mastery mock; chưa có dịch vụ. |
| Chọn loại câu theo khó khăn | NOT_READY | Có interaction type nhưng không có chẩn đoán hoặc evidence hiệu quả. |
| Phát hiện lỗi lặp | NOT_READY | Tổng lượt không giữ loại lỗi hay chuỗi đáp án. |
| Tiến bộ theo thời gian | PARTIALLY_READY | Có lịch sử assessment trong bộ nhớ phiên; chưa bền vững. |
| Đánh giá lại | PARTIALLY_READY | Có thời điểm hoàn tất trong phiên; thiếu lưu trữ và chính sách thời gian. |

MVP nên dùng quy tắc minh bạch: assessment hợp lệ chưa đạt thì đề xuất ôn skill/prerequisite; kết quả gần nhất sai thì đề xuất luyện thêm; đánh giá lại theo ngưỡng được giáo viên xác nhận. Hiển thị lý do. Thống kê/ML chưa sẵn sàng vì thiếu dữ liệu dọc và nhãn hợp lệ; LLM chưa triển khai và không cần cho MVP.

## 5. Kiểm kê schema PostgreSQL

Nguồn: `backend/src/main/resources/db/migration/V1__initial_aitutor_schema.sql`; V2–V6 chủ yếu thay đổi xác thực/người dùng. `application.yml` mặc định tắt Flyway; profile database bật Flyway. Tình trạng database đang chạy chưa được kiểm tra. EXISTING nghĩa là có trong migration; đối với luồng học hiện tại các bảng dưới đây là **EXISTING BUT UNUSED**.

| Nhóm / trạng thái | Bảng, cột và ràng buộc chính |
|---|---|
| Chương trình – EXISTING | `grades(id, grade_number, name)`; `subjects(id, code, name, description, status)`; `grade_subjects(grade_id, subject_id)`; `topics(id, grade_id, subject_id, code, name, description, order_index, status)` với FK kép tới grade_subjects. |
| Chuẩn đầu ra, skill – EXISTING | `learning_outcomes(id, subject_id, grade_id, code, description, source_document, source_page)`; `skills(id, code, name, description, observable_indicator, evidence_example, subject_id, grade_id, review_status)`; `outcome_skills(outcome_id, skill_id)`; `skill_prerequisites(skill_id, prerequisite_skill_id)`, PK kép và không tự phụ thuộc. |
| Bài học – EXISTING | `lessons(id, topic_id, code, title, description, order_index, status, version)`; `lesson_skills(lesson_id, skill_id, role)` với PRIMARY/SUPPORTING. |
| Học liệu – EXISTING | `learning_materials(id, code, title, material_type, description, origin, status, version, created_at)`; `lesson_materials(lesson_id, material_id, order_index)`; `material_skills(material_id, skill_id)`; `material_components(id, material_id, component_type, order_index, content, media_resource_id)` với JSONB, thứ tự unique theo material; `media_resources(id, storage_url, mime_type, alt_text, transcript, duration_seconds, rights_note)`. Component type gồm TEXT/IMAGE/VIDEO/AUDIO/TTS/INTERACTIVE/EMBED. |
| Bài tập – PARTIALLY_EXISTING | `exercises(id, code, title, exercise_type, difficulty, status, origin, instruction_audio_text, created_at)`; `exercise_versions(id, exercise_id, version_number, question_data, answer_key, grading_rule, created_at)` với ba trường cấu hình JSONB, unique `(exercise_id, version_number)` và `(id, exercise_id)`; `exercise_skills(exercise_id, skill_id, weight)`; `lesson_exercises(lesson_id, exercise_id, order_index)`. CHECK type chưa bao phủ frontend; lesson không ghim version. |
| Hint – PARTIALLY_EXISTING | `exercise_hints(id, exercise_version_id, level, hint_type, hint_content, source, status)`; JSONB `hint_content`, level 1–5 unique theo version. Chưa có support level độc lập. `hint_usages(id, attempt_id, exercise_hint_id, level, source, displayed_content, requested_at)` gắn attempt, không gắn practice run nhẹ. |
| Định nghĩa assessment – PARTIALLY_EXISTING | `assessments(id, title, description, status, start_at, due_at, version, hints_allowed)`; `assessment_exercises(assessment_id, exercise_id, order_index, points)`. Chưa gắn skill/lesson, version hoặc question set theo phiên. |
| Bài làm – PARTIALLY_EXISTING | `attempts(id, student_id, exercise_id, exercise_version_id, lesson_id, assessment_id, assignment_id, attempt_number, answer_data, is_correct, score, status, hint_count, started_at, submitted_at)`; `answer_data` JSONB; FK kép `(exercise_version_id, exercise_id)` tới version. Chưa có session/context/representation. |
| Kết quả – PARTIALLY_EXISTING | `mastery(student_id, skill_id, mastery_level, mastery_score, attempt_count, independent_correct_count, last_assessed_at)` PK student/skill; `learning_events(id, student_id, attempt_id, lesson_id, event_type, event_data, occurred_at)` có JSONB; `error_types`/`error_evidences` chưa có pipeline đã xác minh; `recommendations(id, student_id, skill_id, reason, recommendation_type, lesson_id, material_id, exercise_id, priority, status, created_at, reviewed_at)` chưa có engine. |
| Khác – EXISTING BUT UNUSED | Các bảng assignment và `ai_generations` không chứng minh cá nhân hóa hoặc chatbot đã triển khai. |
| MISSING | Bảng progress luyện tập mới nhất, practice run nhẹ, assessment session và danh sách câu phiên/snapshot; chưa có bảng recognition event hay learning profile chuyên dụng. |

V1 có index cho topic theo subject/grade, lesson theo topic, attempts theo student/time và exercise, events theo student/time, hint usage theo attempt, mastery theo skill, assignment students theo student, exercise versions theo exercise. Có trigger đồng bộ hint count khi INSERT, guard hint/version và guard hint khi assessment cấm. Không giả định trigger INSERT xử lý cả sửa/xóa. Kiểm tra schema thực tế và kế hoạch truy vấn trước khi thêm index.

## 6. Ánh xạ frontend/mock sang database

**E** = cột đã có; **A** = bảng đã có nhưng cần bổ sung; **N** = bảng mới; **F** = frontend; **O** = object storage. Mọi bổ sung là **PROPOSED**.

| Dữ liệu | Đích đề xuất và trạng thái |
|---|---|
| Skill code/name/objective/evidence | E `skills.code/name/description/observable_indicator/evidence_example`; outcome E `learning_outcomes` và `outcome_skills`. |
| Topic, lesson, thứ tự, prerequisite | E `topics`, `lessons`, `lesson_skills`, `skill_prerequisites`; map bằng code ổn định, không dựa tiêu đề. |
| Giải thích, ví dụ, bước, mô tả mô phỏng | E `learning_materials`, `material_components.content` JSONB theo `component_type`/`order_index`, `lesson_materials.order_index`; renderer là F. |
| Video/audio/ảnh, transcript, subtitle | E `media_resources.storage_url/mime_type/alt_text/transcript`; tài sản lớn ở O. Phụ đề cần PROPOSED liên kết/cấu hình resource; hiện không có cột captions riêng. |
| Exercise ID/version/type/difficulty/instruction | E `exercises.code/title/exercise_type/difficulty/instruction_audio_text`, `exercise_versions.version_number`; A CHECK type và ánh xạ ID version ổn định. Thuộc tính mutable trên exercises cần version/snapshot nếu ảnh hưởng tái hiện. |
| Cấu hình, đối tượng, tương tác, representation | E `exercise_versions.question_data` JSONB có schema theo type/version; A metadata representation/interaction nếu cần truy vấn nhất quán. Renderer là F; server phải kiểm tra input. |
| Đáp án, quy tắc chấm, skill | E `exercise_versions.answer_key/grading_rule` JSONB chỉ server đọc; E `exercise_skills` hỗ trợ nhiều skill, frontend hiện chỉ có `skillId` đơn. |
| Hint nội dung/thứ tự/modality/mức | E `exercise_hints.hint_content/level/hint_type` và FK version; `level` là thứ tự, A support level nếu cần phân biệt LOW/MEDIUM/HIGH. |
| Assessment definition/bộ câu | E `assessments`, `assessment_exercises`; A liên kết skill/lesson nếu cần; N session và danh sách câu phiên ghim exercise version, thứ tự và snapshot an toàn. |
| Quy tắc mastery | PROPOSED cấu hình có version theo skill hoặc code có version; `mastery` hiện lưu kết quả, không lưu policy. |
| PracticeProgress/run | N progress unique student/exercise với version/lesson/skill, latest answer/correct/type, total tries, hint count/time; N run hoạt động nếu cần tiếp tục/hint qua reload. |
| Assessment attempts/answer | E `attempts.answer_data/is_correct/score/started_at/submitted_at` và FK version; A session ID, representation/evidence và context nếu dùng chung. Duration suy ra từ timestamp với giới hạn đã nêu. |
| Hint usage | E `hint_usages` cho attempt thích hợp; N hoặc A liên kết practice run nếu cần lịch sử, với retention rõ ràng. |
| Recognition | A metadata tối thiểu status/provider/model/version và confidence khi có và cần kiểm toán; không lưu raw audio/ảnh mặc định. |
| Mastery/event/recommendation | E `mastery`, `learning_events`, `recommendations`; A policy version/evidence summary khi cần tái tính. Không ghi mọi chuyển động. |

Ví dụ **PROPOSED**: NUM-05 lưu nhóm đồ vật trong `question_data`, đáp án số ở `answer_key`; NUM-07 lưu cấu hình viết và đáp án số, không lưu ảnh; NUM-08 lưu bó mười/que đơn và số vật cần gom; NUM-09 lưu thẻ/sắp loại và đáp án server-side; NUM-10 lưu số chục/đơn vị. NUM-11 lưu nhóm đếm đến 100; OPS-05 lưu khung mười/đồ vật và phép cộng; OPS-06 lưu cấu hình tách nhóm và phép trừ. Mỗi bài ghim version, liên kết `exercise_skills`, đáp án cuối kiểm tra theo schema. Đây là ánh xạ, không khẳng định đã seed.

## 7. Chiến lược mô phỏng Gemini Canvas

Giữ React/TypeScript renderer đếm, bó chục, tia số, nối, phân loại, gom nhóm, khung mười và tách nhóm trong mã nguồn đã kiểm thử; không lưu hoặc thực thi React/JavaScript tùy ý từ database. JSONB lưu tham số dữ liệu có schema: mode, số lượng, ID đối tượng, lựa chọn, giới hạn thao tác, tài nguyên và representation. Chuẩn hóa identity, quan hệ skill, version, hint và assessment; dùng JSONB cho cấu hình khác nhau giữa loại bài.

`exercise_versions.question_data` ghim simulation type/schema version và cấu hình; `answer_key/grading_rule` chỉ server đọc. Một renderer phục vụ nhiều skill qua `exercise_skills` và nhiều version. Đáp án cuối có cấu trúc như optionId, objectIds, cặp nối, thứ tự, categoryByObjectId, tens/units hoặc vị trí tia số; không cần log từng pixel. Server kiểm tra ID thuộc câu, giới hạn và chấm theo version.

Để tái hiện assessment cần session, thứ tự câu, version bất biến, cấu hình hiển thị, seed ngẫu nhiên nếu có, representation, phiên bản renderer/schema và policy chấm; giữ đáp án nộp và timestamp. Nếu nội dung gốc có thể sửa, dùng snapshot hoặc version bất biến cho toàn bộ phần ảnh hưởng hiển thị/chấm. Không trả `answer_key`, `sortingCorrectCategoryByObjectId`, cặp nối đúng hay option ID tiết lộ đáp án trước khi hoàn tất.

## 8. Mô hình dữ liệu tối thiểu cho MVP

Các thời hạn là **PROPOSED**, cần chủ sản phẩm và đơn vị vận hành chấp thuận; không phải yêu cầu pháp luật đã xác minh.

| Dữ liệu | Nhu cầu, nguồn và lưu giữ |
|---|---|
| StudentSkillMastery | Tái dùng E `mastery`, không tạo bảng trùng; assessment hợp lệ quyết định ôn/tái đánh giá. A policy version và evidence summary nếu cần giải thích. Giữ theo vòng đời hồ sơ đã duyệt, phân quyền. |
| Practice progress | N bảng tổng hợp student/exercise, cập nhật atomic khi nộp, dùng gợi ý luyện thêm. Không lưu vô hạn mọi lượt; answer có thể chứa transcript nên tối giản. |
| Run hoạt động | N chỉ nếu cần lưu nháp/tiếp tục/hint; xóa khi hoàn tất hoặc hết hạn. TTL 24 giờ chỉ là ví dụ cần cân nhắc khả năng học tiếp. |
| Session/câu assessment | N session và danh sách câu/version/snapshot; E `attempts` giữ đáp án. Cần cho chấm, tiến bộ và tái hiện. Retention theo chính sách đã duyệt, giới hạn truy cập. |
| Evidence độc lập/hint | E `hint_count`, `independent_correct_count`; bổ sung summary/policy version khi cần. Chi tiết hint usage chỉ giữ khi có mục đích và thời hạn rõ. |
| Lỗi lặp | E `error_types/error_evidences` chỉ dùng sau khi định nghĩa taxonomy và cách suy luận đáng tin cậy. Chưa bắt buộc MVP đầu tiên; không suy từ totalTries. |
| Difficulty/representation/interaction | E difficulty; JSONB hoặc A cột truy vấn cho type/representation. Chủ biên gắn nhãn, session ghim version; dùng chọn bài đa dạng, không coi nhãn là chẩn đoán. |
| Event/recommendation | Tái dùng E bảng hiện có; MVP có thể tạo đề xuất tức thời, chưa cần lưu lịch sử. Chỉ ghi sự kiện có mục đích và retention được duyệt. |
| StudentLearningProfile | Không cần bảng riêng cho MVP; suy ra thông tin cần thiết từ mastery/progress/assessment, tránh hồ sơ suy luận dư thừa. |
| Recognition | Chỉ lưu metadata tối thiểu khi cần kiểm toán; phân biệt lỗi kỹ thuật với sai kiến thức, confidence có thể thiếu. Không lưu audio/ảnh mặc định; cần quyết định retention/quyền truy cập. |

## 9. Chênh lệch kiến trúc

| Ưu tiên | Chênh lệch và tác động |
|---|---|
| P0 | Mock reset khi tải lại; backend learning chưa có. Server phải lấy principal từ session và kiểm tra quyền theo `users.id`, không tin header mock. |
| P0 | CHECK `exercises.exercise_type` thiếu TAP_TO_COUNT, SPEAK_NUMBER, WRITE_NUMBER, PLACE_VALUE, OPS_ACTIVITY; DB có NUMBER_LINE/TEN_FRAME/GROUP_SPLIT nhưng frontend gộp OPS_ACTIVITY. Cần ánh xạ có version. |
| P0 | NUM-07 validator từ chối chữ viết trên 10; mastery NUM-06/07 và cờ evidence đếm cần hiệu chỉnh/kiểm thử theo skill. |
| P0 | Thiếu session/question set; snapshot mock chưa deep immutable; các thuộc tính hiển thị nằm ngoài version. Sửa nội dung có thể làm sai lịch sử. |
| P0 | Payload assessment/bundle có thể lộ đáp án qua `matchingPairs`, `sortingCorrectCategoryByObjectId`, option ID hoặc giá trị. Cần chấm server-side và tách dữ liệu bí mật, không chỉ ẩn kết quả UI. |
| P0 | ID chuỗi mock, version `v1` và user prefix không ánh xạ trực tiếp BIGINT; cần khóa nội dung ổn định và seed idempotent. DTO backend hiện không đủ service/API. |
| P1 | Thiếu progress nhẹ, hint usage theo run, session FK/context và representation/evidence trong attempts; thiếu lịch sử bền vững. |
| P1 | Frontend một skill/bài, DB nhiều skill; assessment chưa ghim skill/question version. Recognition metadata chủ yếu tạm và chưa chứng minh độ tin cậy. |
| P2 | Taxonomy lỗi, phân tích theo thời gian, recommendation history, phụ đề và đánh giá hiệu quả chỉ thêm khi có nhu cầu rõ. |

## 10. Các giai đoạn chuyển đổi đề xuất

1. **Khóa hợp đồng và xác minh:** chốt skill name/code, type mapping, seed, test chấm/mastery, policy nhận diện và phân quyền. Kiểm tra database thật và migration đã chạy; không sửa migration đã áp dụng.
2. **Nội dung đọc DB:** migration mới cho constraint/version cần thiết; seed idempotent theo code/version; repository/service/controller curriculum, lesson/material/exercise phù hợp kiến trúc backend. Tài sản lớn ở object storage; không trả đáp án trong câu assessment.
3. **Practice tối thiểu:** map endpoint mock trong `learningApi.ts` sang backend cho lấy bài, tạo/tiếp tục run, xin hint, nộp và đọc progress/summary. Lưu progress mới nhất, run có TTL; lấy student từ session, kiểm tra payload và chấm theo version. Giữ response tương thích UI hoặc có adapter.
4. **Assessment:** migration mới cho session/question set và liên kết attempt, snapshot/version bất biến. Map endpoint bắt đầu/tiếp tục, lưu nháp, hoàn tất, lấy kết quả; dùng transaction, idempotency, server grading. Giữ lịch sử khi nội dung đổi.
5. **Mastery và cá nhân hóa:** port và kiểm thử policy đã sửa; lưu mastery với policy/evidence tối thiểu; thêm đề xuất quy tắc giải thích được. Đánh giá hiệu quả trước khi mở rộng thống kê/AI.

Đây là đề xuất, không phải migration đã tạo. Không chuyển dữ liệu mock hay thay đổi auth trong cuộc kiểm toán.

## 11. Rủi ro và quyết định còn mở

- **UNKNOWN:** database thực tế đã áp dụng V1–V6 hay có dữ liệu chưa; quyền truy cập, lưu trữ tài sản, backup, TTL, xóa và retention cần xác nhận.
- Xác định skill cần nhận diện, điều kiện thử lại khi không chắc chắn, phương án không microphone và kiểm định với trẻ; không dùng confidence như điểm năng lực.
- Quy định consent, provider Web Speech, truyền dữ liệu qua nhà cung cấp, quyền giáo viên/phụ huynh và xóa dữ liệu trẻ em. Tối giản transcript, không lưu audio/ảnh khi không cần.
- Quy định version nội dung/renderer/schema, hiệu lực policy và xử lý session dở dang. Chọn snapshot hay version bất biến sau đánh giá vận hành; phải tái hiện được lịch sử.
- Chốt mastery và thời điểm đánh giá lại cùng chuyên gia giáo dục; representation, multiple choice và tổng lượt không tự chứng minh trẻ đã hiểu bài.

## 12. Khuyến nghị cuối cùng

Ưu tiên tính đúng đắn, danh tính, bảo mật đáp án và lịch sử assessment trước thuật toán cá nhân hóa. Tái dùng schema nội dung/mastery, bổ sung ít bảng cho progress và assessment; chỉ ghi dữ liệu chi tiết khi phục vụ quyết định cụ thể. Xây khuyến nghị minh bạch sau khi evidence và policy được kiểm thử. Báo cáo dựa trên source/migration, không xác nhận vận hành database hay kết quả thử nghiệm người dùng.

### Trả lời trực tiếp Q1–Q8

**Q1.** Thu nhận đáp án cuối, loại bài/tương tác, tổng lượt, số hint lần gần nhất, thời điểm và kết quả luyện gần nhất; assessment có session, đáp án, đúng/sai, số đúng/tổng, representation/evidence hạn chế và mastery. Các dữ liệu này ở mock memory; metadata nhận diện chủ yếu tạm.

**Q2.** Có thể xây quy tắc trong phiên để đề xuất luyện lại khi sai, ôn prerequisite và chọn difficulty. Các quy tắc này chưa được triển khai thành engine, không bền vững qua reload và cần evidence đúng đắn.

**Q3.** Cần lưu bền vững progress mới nhất, session/câu/đáp án assessment, mastery hợp lệ kèm policy version, danh tính an toàn, timestamp và hint count thực tế. Không cần audio/ảnh hay toàn bộ thao tác chuột.

**Q4.** `learning_materials`, `material_components.content`, `lesson_materials`, `media_resources` lưu học liệu/tham chiếu; `exercises`, `exercise_versions.question_data/answer_key/grading_rule`, `exercise_skills`, `lesson_exercises` và `exercise_hints` lưu bài/cấu hình/gợi ý, với các thiếu hụt type/version đã nêu.

**Q5.** Tối thiểu cần progress luyện tập và assessment session + câu phiên; thêm session/context/metadata cần thiết cho attempts, ràng buộc type/version và policy version. Run bền vững chỉ cần khi yêu cầu tiếp tục/hint qua reload; không cần profile riêng cho MVP.

**Q6.** Giữ renderer React trong source; lưu tham số an toàn có schema/version trong JSONB, quan hệ skill/version trong bảng, tài sản lớn trong object storage; chấm server-side và không lưu mã thực thi trong DB.

**Q7.** PracticeRun/Progress, assessment session/snapshot, ID chuỗi/version mock, một skill frontend so với nhiều skill DB, exercise type thiếu trong CHECK, recognition metadata/hint usage và evidence chưa ánh xạ trực tiếp đầy đủ.

**Q8.** Xác minh hợp đồng và sửa tính đúng đắn → nội dung DB với ID/version ổn định → practice progress nhẹ → assessment server-side có session/snapshot và lịch sử → mastery được kiểm thử → khuyến nghị rule-based, rồi mới cân nhắc phân tích nâng cao.

