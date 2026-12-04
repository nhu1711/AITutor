# Tài liệu phân hệ Quản trị (Admin Module)

Tài liệu này mô tả kiến trúc, bảo mật, danh mục API, quy tắc nghiệp vụ và cấu trúc giao diện của phân hệ **Quản trị (`Admin`)** trong AI Tutor, bao gồm các use case **UC-23, UC-24, UC-25, UC-26, UC-27**, **MFA** và **Bộ đề đánh giá**.

> Chi tiết riêng về thiết kế bộ đề đánh giá có phiên bản xem tại [admin-assessment-set-design.md](./admin-assessment-set-design.md).

---

## 1. Kiến trúc & Quy tắc bảo mật chung

- **Profile chạy DB thật:** Toàn bộ controller/service/repository quản trị nằm dưới `@Profile("database")` và tiền tố `/api/v1/admin/**`.
- **Xác thực hai lớp bắt buộc (Admin MFA):**
  - Mọi endpoint quản trị đều kiểm tra phiên MFA ở tầng service (`auth.mfaUser(session)`) và xác minh tài khoản đang ở trạng thái `role = 'ADMIN'`, `status = 'ACTIVE'`, đã kích hoạt MFA (`enabled_at IS NOT NULL`) qua `activeAdmin(actorId)`.
  - Route guard phía frontend (`AdminLayout`) chỉ hỗ trợ trải nghiệm người dùng; backend là nơi duy nhất quyết định quyền truy cập.
- **Nhật ký kiểm toán (`audit_logs`):**
  - Mọi thao tác ghi (tạo, sửa, duyệt, khóa, lưu trữ, nhân bản, kiểm định) đều ghi bản ghi vào `aitutor.audit_logs` kèm `actor_user_id`, `action` và `metadata` JSON.
  - Tuyệt đối không ghi mật khẩu, token, mã bí mật MFA, `answer_key` hay dữ liệu nhạy cảm của học sinh vào log.
- **Không xóa cứng dữ liệu đã có lịch sử:**
  - Các thực thể chương trình học, học liệu và bài tập ưu tiên chuyển trạng thái (`ARCHIVED` / `DEPRECATED` / `INACTIVE`) thay vì xóa vật lý khi có ràng buộc hoặc dữ liệu lịch sử.

---

## 2. Migration cơ sở dữ liệu

### `V24__add_error_type_skills_mapping.sql`
- Bổ sung bảng `aitutor.error_type_skills(error_type_id, skill_id)` (khóa chính tổ hợp, khóa ngoại tới `error_types` và `skills`) phục vụ UC-27 ánh xạ danh mục lỗi quan sát được với các kỹ năng trong chương trình.

---

## 3. Chi tiết các phân hệ chức năng

### 3.1. UC-23 — Quản lý tài khoản & phân quyền
- **Backend:** `AdminUserController`, `AdminUserService`, `AdminUserRepository`, `AdminUserDtos`
- **Frontend:** `/admin/users` (`AdminUsersPage.tsx`, `adminUserApi.ts`)
- **API Endpoints (`/api/v1/admin/users`):**
  - `GET /` — Lọc danh sách tài khoản theo `role`, `status`, `teacherApprovalStatus`, `q` (tìm theo tên đăng nhập, email, họ tên).
  - `PATCH /{id}/status` — Cập nhật trạng thái (`ACTIVE`, `INACTIVE`, `LOCKED`).
  - `POST /{id}/teacher-approval` — Phê duyệt (`APPROVED`) hoặc từ chối (`REJECTED`) tài khoản giáo viên đang chờ duyệt (`PENDING`).
  - `PATCH /{id}/role` — Thay đổi vai trò (`STUDENT`, `TEACHER`, `PARENT`, `ADMIN`).
- **Quy tắc nghiệp vụ:**
  - Chặn Admin tự khóa hoặc tự hạ vai trò tài khoản của chính mình đang đăng nhập.
  - Ghi audit cho mọi thay đổi trạng thái, duyệt giáo viên và phân quyền.

---

### 3.2. UC-24 — Quản lý chương trình học
- **Backend:** `AdminCurriculumController`, `AdminCurriculumService`, `AdminCurriculumRepository`, `AdminCurriculumDtos`
- **Frontend:** `/admin/curriculum` (`AdminCurriculumPage.tsx`, `adminCurriculumApi.ts`)
- **API Endpoints (`/api/v1/admin/curriculum`):**
  - `GET /overview` — Trả toàn bộ dữ liệu phân cấp: `grades`, `subjects`, `topics`, `outcomes`, `skills`, `lessons`.
  - `POST /subjects`, `PUT /subjects/{id}` — Tạo/sửa Môn học (kèm danh sách khối lớp áp dụng `gradeIds`).
  - `POST /topics`, `PUT /topics/{id}` — Tạo/sửa Chủ đề (thuộc `gradeId` + `subjectId`, có `orderIndex`, `status`).
  - `POST /outcomes`, `PUT /outcomes/{id}` — Tạo/sửa Chuẩn đầu ra (kèm tài liệu nguồn `sourceDocument`, `sourcePage`).
  - `POST /skills`, `PUT /skills/{id}` — Tạo/sửa Kỹ năng (gắn `outcomeIds`, kỹ năng tiên quyết `prerequisiteSkillIds`, trạng thái rà soát `reviewStatus`).
  - `POST /lessons`, `PUT /lessons/{id}` — Tạo/sửa Bài học (gắn `skills` kèm vai trò `PRIMARY` / `SUPPORTING`, `orderIndex`, `status`).
- **Quy tắc nghiệp vụ:**
  - **Cây chương trình phân cấp:** Giao diện cung cấp chế độ cây điều hướng trực quan *Môn học → Khối lớp → Chủ đề → Bài học → Kỹ năng*.
  - **Chống vòng lặp tiên quyết:** Kiểm tra đồ thị có hướng khi gán `prerequisiteSkillIds` (chặn tự tham chiếu và chặn chu trình A → B → A).
  - **Siết phạm vi (`grade_id`, `subject_id`):** Bảo đảm chuẩn đầu ra, kỹ năng tiên quyết và bài học khớp phạm vi khối/môn.
  - **Bảo vệ dữ liệu lịch sử:** Không xóa cứng; bảo vệ bài học/kỹ năng đang được tham chiếu trong bộ đề đánh giá hoặc tiến độ học sinh.

---

### 3.3. UC-25 — Quản lý học liệu
- **Backend:** `AdminMaterialController`, `AdminMaterialService`, `AdminMaterialRepository`, `AdminMaterialDtos`
- **Frontend:** `/admin/materials` (`AdminMaterialsPage.tsx`, `adminMaterialApi.ts`)
- **API Endpoints (`/api/v1/admin/materials`):**
  - `GET /` — Danh sách học liệu kèm thành phần nội dung, bài học liên kết (có `orderIndex`), kỹ năng liên kết và số lượng tham chiếu lịch sử (`referencedCount`).
  - `GET /references` — Danh sách bài học & kỹ năng để chọn gắn.
  - `POST /` — Tạo học liệu đa thành phần (`TEXT`, `TTS`, `IMAGE`, `VIDEO`, `AUDIO`, `INTERACTIVE`, `EMBED`).
  - `PUT /{id}` — Cập nhật học liệu, thành phần, thứ tự trong bài học (`lessonOrders`) và kỹ năng.
  - `PATCH /{id}/status` — Chuyển trạng thái (`DRAFT`, `APPROVED`, `ARCHIVED`).
- **Quy tắc nghiệp vụ:**
  - **Kiểm tra an toàn media:** Chỉ chấp nhận URL bắt đầu bằng `https://`, `http://` hoặc `/`, không chứa khoảng trắng/ký tự điều khiển; kiểm tra định dạng MIME (`type/subtype`); thời lượng không âm.
  - **Xem trước trực quan:** Giao diện hiển thị preview cho từng khối văn bản/hình ảnh/video/audio và xử lý fallback rõ ràng khi ảnh/media lỗi tải.
  - **Bảo vệ học liệu đã tham chiếu:** Nếu học liệu `APPROVED` đã được gắn vào bài giao hoặc gợi ý (`referencedCount > 0`), chặn chuyển ngược về `DRAFT` và chặn ghi đè thành phần nội dung; nếu chưa bị tham chiếu và sửa nội dung khi đã `APPROVED`, tự động tăng `version`.

---

### 3.4. UC-26 — Quản lý ngân hàng bài tập
- **Backend:** `AdminExerciseController`, `AdminExerciseService`, `AdminExerciseValidator`, `AdminExerciseRepository`, `AdminExerciseDtos`
- **Frontend:** `/admin/exercises` (`AdminExercisesPage.tsx`, `adminExerciseApi.ts`)
- **API Endpoints (`/api/v1/admin/exercises`):**
  - `GET /` — Danh sách bài tập kèm toàn bộ phiên bản (`versions`), gợi ý (`hints`), kỹ năng, bài học, cờ khóa sửa tại chỗ (`lockedForInPlaceEdit`, `lockReason`) và trạng thái xuất bản chỉ đọc.
  - `GET /references` — Trả `skills`, `lessons`, `authorableTypes`, `publisherWorkflowAvailable` (`false`) và `publisherBlockedReason`.
  - `POST /` — Tạo bài tập bản nháp (`DRAFT`, `EDITORIAL`) kèm phiên bản `v1`, `questionData`, `answerKey`, `hints`, `skillIds`, `lessonIds`.
  - `PUT /{id}` — Sửa metadata + nội dung bản nháp `v1` (chỉ cho phép trên bài `DRAFT` chưa khóa).
  - `POST /{id}/versions` — Tạo phiên bản nháp kế tiếp (`v2`, `v3`, …) trên bài tập `DRAFT`.
  - `POST /{id}/versions/{versionId}/validate` — Kiểm định tự động cấu trúc `questionData` và `answerKey` theo từng loại tương tác.
  - `POST /{id}/clone` — Nhân bản bất kỳ bài tập nào (kể cả `APPROVED`/seeded) thành một bài tập `DRAFT` mới với mã mới, sao chép nội dung, đáp án, gợi ý, kỹ năng và bài học.
  - `PATCH /{id}/archive` — Lưu trữ mềm (`ARCHIVED`, không xóa cứng) đối với bài tập `DRAFT` chưa xuất bản và chưa bị tham chiếu.
- **Quy tắc bảo mật & bất biến V11 / V15:**
  - **Cô lập đáp án:** `answer_key` chỉ được trả qua `/api/v1/admin/exercises/**` (yêu cầu Admin MFA); `AdminExerciseValidator` chặn mọi `questionData` chứa trường lộ đáp án (`answerKey`, `answer_key`, `correctOptionId`, `correctAnswer`, `correctValue`).
  - **8 dạng tương tác hỗ trợ soạn thảo & kiểm định tự động:** `MULTIPLE_CHOICE`, `TAP_TO_COUNT`, `DRAG_DROP`, `FILL_BLANK`, `ORDERING`, `MATCHING`, `SORTING`, `PLACE_VALUE` (ánh xạ `exercise_type = 'GROUP_SPLIT'` trong DB).
  - **Không sửa tại chỗ bài `APPROVED`/seeded:** Do `LearningRepository` và `AssignmentLearningRepository` đang lấy `max(version_number)`, mọi bài đã `APPROVED`, đã xuất bản (`exercise_version_publications`), đã có lượt làm (`attempts`) hoặc gắn bộ đề đánh giá (`assessment_set_questions`) đều bị khóa sửa tại chỗ và khóa tạo phiên bản mới; Admin dùng luồng **Nhân bản sang bản nháp mới**.
  - **Trạng thái xuất bản chỉ đọc (V11):** Vì `V11` thu hồi quyền `PUBLIC` trên hàm `aitutor.publish_exercise_version(BIGINT)` và backend chưa cấu hình DB role/datasource publisher riêng, hệ thống tuyệt đối không ghi trực tiếp vào `exercise_version_publications` mà hiển thị trạng thái xuất bản ở chế độ chỉ đọc kèm thông báo rõ ràng.
- **Giao diện:** Có mẫu JSON chuẩn theo 8 dạng tương tác, quản lý gợi ý cấp 1–5, tab lịch sử phiên bản và khung **xem trước tách biệt** giữa Đề bài công khai (`questionData`) và Đáp án chấm điểm riêng (`answerKey`).

---

### 3.5. UC-27 — Quản lý danh mục lỗi & ánh xạ kỹ năng
- **Backend:** `AdminErrorTypeController`, `AdminErrorTypeService`, `AdminErrorTypeRepository`, `AdminErrorDtos`
- **Frontend:** `/admin/errors` (`AdminErrorTypesPage.tsx`, `adminErrorApi.ts`)
- **API Endpoints (`/api/v1/admin/error-types`):**
  - `GET /` — Danh sách loại lỗi kèm số bằng chứng lỗi (`evidenceCount`) và danh sách kỹ năng đã ánh xạ.
  - `GET /skills` — Danh sách kỹ năng để ánh xạ.
  - `POST /`, `PUT /{id}`, `DELETE /{id}` — CRUD loại lỗi.
  - `PUT /{id}/skills` — Cập nhật danh sách kỹ năng ánh xạ cho loại lỗi (lưu tại `error_type_skills` từ V24).
- **Quy tắc nghiệp vụ:**
  - Chặn xóa loại lỗi đã có dữ liệu thực tế trong `error_evidences` (`evidenceCount > 0`).

---

### 3.6. Quản lý bộ đề đánh giá (`/admin/assessment-sets`)
- **Backend:** `AdminAssessmentSetController`, `AdminAssessmentSetService`, `AdminAssessmentSetRepository`
- **Frontend:** `AdminAssessmentSets.tsx`, `adminAssessmentApi.ts`
- Xem chi tiết kiến trúc và quy trình tại [admin-assessment-set-design.md](./admin-assessment-set-design.md).

---

## 4. Cấu trúc Frontend phân hệ Admin

- **Layout & Điều hướng:** `frontend/src/features/admin/components/AdminLayout.tsx` — Sidebar bên trái cố định trên desktop và drawer trên mobile, kiểm tra phiên qua `adminAuthApi.me()`, hiển thị badge `Quản trị · MFA` và các mục:
  - Hệ thống: `Tổng quan` (`/admin`), `Tài khoản & Phân quyền` (`/admin/users`).
  - Nội dung & Chẩn đoán: `Chương trình học` (`/admin/curriculum`), `Quản lý học liệu` (`/admin/materials`), `Ngân hàng bài tập` (`/admin/exercises`), `Danh mục lỗi` (`/admin/errors`), `Bộ đề đánh giá` (`/admin/assessment-sets`).
- **Hợp đồng dữ liệu:** Khai báo tập trung bằng Zod tại `frontend/src/schemas/admin.ts` và suy diễn kiểu tại `frontend/src/types/admin.ts`.
- **Styles:** Dùng chung bảng màu Catemy (navy `#24436b`, teal `#168a9c`, nền nhạt `#f2fbff`, nhấn vàng `#fff0ad`) tại `frontend/src/features/admin/pages/admin.css`.

---

## 5. Bộ kiểm thử tự động

- **Backend (`mvn test`):**
  - `AdminUserServiceTest`
  - `AdminCurriculumServiceTest`
  - `AdminMaterialServiceTest`
  - `AdminExerciseServiceTest`
  - `AdminErrorTypeServiceTest`
  - `AdminAssessmentSetServiceTest`
  - `MfaSecretCipherTest`, `TotpServiceTest`
- **Frontend (`vitest`):**
  - `AdminUsersPage.test.tsx`
  - `AdminCurriculumPage.test.tsx`
  - `AdminMaterialsPage.test.tsx`
  - `AdminExercisesPage.test.tsx`
  - `AdminErrorTypesPage.test.tsx`
  - `AdminAssessmentSets.test.tsx`
  - `AdminPages.test.tsx`
