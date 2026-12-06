# Tài liệu cập nhật phân hệ Giáo viên, Phụ huynh & Giao bài (UC-04)

Tài liệu này tổng hợp các chỉnh sửa, mở rộng và sửa lỗi đã thực hiện cho phân hệ **Giáo viên (Teacher)**, **Phụ huynh (Parent)** và luồng **Bài được giao của Học sinh (UC-04)** trên nhánh `feat/integrate-teacher-parent-uc04` (các commit `106475c`, `2f6dee6`, `b9a16b1`).

> Tham khảo thêm hợp đồng API gốc tại [teacher-parent-api.md](./teacher-parent-api.md) và [teacher-assignment-api.md](./teacher-assignment-api.md).

---

## 1. Migration cơ sở dữ liệu bổ sung

### `V22__backfill_num_ops_assessment_codes.sql`
- **Mục đích:** Điền bổ sung mã công khai (`assessments.code = 'assessment-skill-<skill_code>'`) cho các bài đánh giá hệ thống đã seed của khối `NUM-02..NUM-16` và `OPS-01..OPS-09`.
- **An toàn dữ liệu:** Chỉ cập nhật các bản ghi `assessments` có `created_by_teacher_id IS NULL` và `code IS NULL`, khớp đúng tiêu đề và kỹ năng đơn lẻ; báo lỗi nếu phát hiện trùng/mơ hồ; không ghi đè mã đã có và không đụng bài đánh giá do giáo viên tạo.

### `V23__approve_seeded_num_ops_skills.sql`
- **Mục đích:** Chuyển `skills.review_status` từ `DRAFT` sang `APPROVED` cho 24 kỹ năng đã seed (`NUM-02..16`, `OPS-01..09`) vốn đã có bài học `PUBLISHED` và bài đánh giá đi kèm.
- **Tác dụng:** Đồng bộ danh sách kỹ năng giữa thống kê lớp học của Giáo viên, gợi ý học tập (Recommendations) và màn hình theo dõi của Phụ huynh.

---

## 2. Chỉnh sửa phân hệ Giáo viên (`Teacher`)

### 2.1. Backend (`backend/src/main/java/com/aitutor/modules/teacher/**` & `auth/**`)
- **Sửa luồng duyệt giáo viên (`AuthService`, `GoogleOAuthService`):**
  - Đồng bộ trạng thái duyệt tài khoản giáo viên (`teacher_approval_status`) để giáo viên chờ duyệt hoặc bị từ chối được kiểm soát nhất quán với luồng phê duyệt của Admin (UC-23).
- **Mở rộng giao bài đa kỹ năng (`AssignmentLearningService`, `AssignmentLearningRepository`, `TeacherCoreService`, `TeacherCoreRepository`):**
  - Hỗ trợ giao bài và làm bài trên nhiều kỹ năng (`NUM-01..16`, `OPS-01..09`) thay vì chỉ giới hạn ở một kỹ năng đơn lẻ.
  - Kết nối bài đánh giá do giáo viên giao với **bộ đề đánh giá có phiên bản (`assessment_question_sets`)** đang được Admin chọn áp dụng (`activeSetCode`, `activeSetVersion`).
  - Làm giàu DTO `TeacherResponses.Content` để trả thêm ngữ cảnh sư phạm khi chọn nội dung giao bài: `subjectName`, `topicName`, `lessonCode`, `lessonTitle`, `skillCode`, `skillName`, `exerciseType`, `activeSetCode`, `activeSetVersion`.
  - Cho phép `TeacherResponses.Student.gradeId` là `Long` (nullable) để không lỗi với học sinh đăng ký chưa gán khối lớp.
- **Mở rộng `MasteryPolicyRegistry` & `CurriculumLearningService`:**
  - Bảo đảm mọi kỹ năng đã seed có chính sách tính mastery và nguồn bài tập nhất quán khi học sinh làm bài tập/đánh giá được giao.

### 2.2. Frontend (`frontend/src/features/teacher/**` & `components/layout/**`)
- **Giao diện Sidebar mới (`Layouts.tsx`, `teacherLayout.css`):**
  - Chuyển điều hướng phân hệ Giáo viên từ topbar sang **sidebar bên trái** (responsive, có menu thu gọn cho màn hình nhỏ) đồng bộ với hệ thống Catemy và phân hệ Admin.
- **Cải thiện UX tại `TeacherCorePage.tsx` & `TeacherAnalyticsPage.tsx`:**
  - **Lazy-load tab Tiến độ / Hồ sơ học sinh:** Chỉ tải chi tiết tiến độ và lịch sử kỹ năng khi giáo viên mở hồ sơ học sinh cụ thể, tránh gọi dư thừa khi giáo viên chưa có lớp hoặc chưa chọn học sinh.
  - **Việt hóa toàn bộ nhãn hiển thị:** Chuẩn hóa nhãn trạng thái, loại bài giao, mức độ thành thạo và thông tin bằng chứng lỗi (`error_evidences`).
  - **Chặn lỗi chọn đề trên `NUM-02` / `NUM-03`:** Hiển thị rõ mã kỹ năng, bài học và bộ đề hiện hành khi giáo viên chọn nội dung giao bài.
  - **Xem chi tiết Attempt từ Error Evidence:** Cho phép giáo viên bấm mở chi tiết lượt làm bài (`attempt`) ngay từ cảnh báo lỗi của học sinh.

---

## 3. Chỉnh sửa phân hệ Phụ huynh (`Parent`)

### 3.1. Backend (`backend/src/main/java/com/aitutor/modules/parent/repository/ParentRepository.java`)
- **Xử lý an toàn khi học sinh chưa có họ tên hoặc chưa gán khối lớp:**
  - `full_name` fallback về `username` (`coalesce(nullif(btrim(u.full_name),''), u.username)`).
  - `grade_name` fallback về `'Chưa gán khối'` (`coalesce(g.name, 'Chưa gán khối')`).
  - Sắp xếp danh sách con ổn định theo tên hiển thị đã chuẩn hóa.
- **Hiển thị đầy đủ kỹ năng theo lớp học của con:**
  - Khi tổng hợp tiến độ kỹ năng cho phụ huynh, ngoài các kỹ năng thuộc `u.grade_id`, truy vấn nay bao gồm cả các kỹ năng `APPROVED` thuộc khối lớp của những lớp học (`classrooms`) mà học sinh đang tham gia (`classroom_students`).
  - Kết hợp với migration `V23`, phụ huynh xem được đầy đủ tiến độ các kỹ năng `NUM-01..16` và `OPS-01..09` khớp với số liệu phía Giáo viên.

---

## 4. Tích hợp luồng Bài được giao của Học sinh (UC-04)

- **Backend (`StudentAssignmentController`, `StudentLearningService`, `AssignmentLearningService`):**
  - Thêm các endpoint dưới `/api/v1/learning/assignments`: `GET /{assignmentId}/exercises` trả danh sách bài luyện tập không chứa đáp án; `POST /{assignmentId}/practice/exercises/{exerciseId}/runs` mở/tiếp tục Practice; `POST /{assignmentId}/assessment/sessions` mở/tiếp tục Assessment. Đây là cùng contract mà `StudentAssignmentController` và `studentAssignmentApi.ts` đang dùng.
  - **Practice đang làm dở:** Khi mở bài giao cho cùng Exercise mà đang có Practice run khác, backend đánh dấu run cũ `ABANDONED` rồi mở run gắn Assignment; Attempt cũ được giữ làm lịch sử. Không áp dụng mô tả “tự động hủy mọi phiên Assessment”: nếu có Assessment session khác còn hiệu lực, backend có thể từ chối mở phiên mới; chỉ phiên của Assignment đã hết hạn mới được abandon tự động.
- **Frontend (`frontend/src/features/assignments/**`, `schemas/assignments.ts`, `types/assignments.ts`, `AppRoutes.tsx`):**
  - Hoàn thiện các trang `/student/assignments`, `/student/assignments/:assignmentId/practice`, `/student/assignments/:assignmentId/assessment`.
  - Tái sử dụng hệ thống tương tác học tập hiện có (`ExerciseSessionFrame`, các component bài tập tương tác) và kiểm thử bằng `studentAssignmentApi.test.ts`, `StudentAssignmentsPages.test.tsx`.

---

## 5. Kiểm thử liên quan

- **Backend:** `AssignmentLearningServiceTest`, `TeacherCoreServiceTest`, `AuthServiceTest`, `VersionedAssessmentMigrationTest`.
- **Frontend:** `TeacherCorePage.test.tsx`, `TeacherAnalyticsPage.test.tsx`, `StudentAssignmentsPages.test.tsx`, `studentAssignmentApi.test.ts`, `ParentPages.test.tsx`.
