# Teacher/Parent handoff (đọc trước khi làm)

_18/12/2026. Dành cho mọi agent (Codex, Claude) làm phần Teacher/Parent của Catemy._

## 1. Ai sở hữu phần nào
| Phần | Người phụ trách | Agent được sửa? |
|---|---|---|
| Teacher UC-10 → UC-18, Parent UC-19 → UC-22 (UI + `backend/.../modules/teacher`) | **Kha** | Có, theo yêu cầu của Kha |
| Student, Admin, Auth, AI Tutor, chấm bài (`GradingDispatcher`, `Num01Evidence`, mastery policies), danh mục lỗi (UC-27) | **Như** | **Không.** Chỉ đọc |
| `components/layout/Layouts.tsx` | Dùng chung | Chỉ thêm/sửa nav của Teacher/Parent |

## 2. Nhánh và quy trình
- Nhánh demo chung: **`feat/supabase-database`**. Không dùng `main`.
- Mỗi trang Kha duyệt xong thì commit lên nhánh này. **Chỉ push khi Kha đồng ý.** Không merge/deploy tự ý.
- Commit nhỏ, có ý nghĩa (Kha muốn lịch sử GitHub rõ ràng).
- Trang Parent mới (dashboard + "Tài khoản của tôi") đang nằm ở nhánh local `feat/teacher-parent-ui` của Kha, **chưa push**. Đừng làm lại Parent khi chưa hỏi Kha.

## 3. Giới hạn cứng
- Không đổi DB/migration, API contract, auth/RBAC, Business Rule (BR-08, BR-10, BR-11/16, BR-19…) nếu Kha chưa duyệt rõ ràng.
- Không dữ liệu giả, không thay API thật bằng mock để giao diện đẹp hơn.
- Không đụng giao diện/nghiệp vụ Student, Admin.
- Không sửa Final Report hay các sơ đồ (Use Case, Sequence, ERD, Class, Architecture).
- Không đọc/in nội dung `.env`, API key, mật khẩu. Không chạy test ghi dữ liệu lên Supabase dùng chung (test DB: Postgres local với `TEACHER_DB_TEST=true`).

## 4. Bản đồ code Teacher (giao diện "campus" V4)
- `frontend/src/features/teacher/campus/`
  - `TeacherCampusLayout.tsx`: sidebar, header chọn lớp, `<Outlet/>`.
  - `TeacherClassContext.tsx`: lớp đang chọn (sessionStorage `catemy-teacher-class`), `useTeacherCampus()`.
  - `TeacherOverviewPage.tsx`: trang Tổng quan, **đã được Kha duyệt**, dùng làm chuẩn phong cách.
  - `teacherCampus.css` + `assets/*.scoped.css`: CSS thiết kế của Kha, scope dưới `.teacher-campus`. `styles/index.css` có class toàn cục `.nav/.hero/.grid/.stack` trùng tên, đã reset trong `teacherCampus.css`.
- `frontend/src/features/teacher/pages/`
  - `TeacherCorePage.tsx` nhận `section`: `classes | students | library | assignments`.
  - `TeacherAnalyticsPage.tsx` nhận `section`: `reports | errors | recommendations`.
  - Không có `section` thì chạy chế độ cũ (giữ cho test).
- Route: `frontend/src/routes/AppRoutes.tsx`, `/teacher/*` lồng trong `TeacherCampusLayout`.
- **Việc tiếp theo:** restyle các trang ngoài Tổng quan cho khớp phong cách Tổng quan (màu tím `--teacher-accent:#6b48cc`, mèo, sticker), giữ nguyên dữ liệu và hành vi.

## 4b. Bản đồ code Parent (giao diện V4, 23/12/2026)
- `frontend/src/features/parent/home/`
  - `ParentHomeLayout.tsx`: header hai tầng của Student (`studentHeaderV4.css`), 5 tab: Tổng quan, Việc học, Bài được giao, Hoạt động, Gia đình (Liên kết con, Tài khoản của tôi). Chọn con nằm ở thanh con (`ChildMenu`). Không còn sidebar.
  - `ParentPageHeader.tsx`: thanh tiêu đề trắng (cùng class `tv4-*` với Teacher), có link quay lại cho trang chi tiết.
  - `ParentOverviewPage.tsx`: "con học thế nào / cần chú ý gì / sắp đến hạn gì / con đang học bài nào".
  - `ParentLearningPage.tsx` (`/parent/learning`): bài học gom theo Chủ đề như Student, mỗi bài là thẻ có tranh (`LessonArt.tsx`) + số sao. Bấm thẻ mở trang riêng `ParentLessonPage.tsx` (`/parent/learning/:skillCode`). `/parent/skills` tự chuyển sang `/parent/learning`.
  - `ParentAssignmentsPage.tsx` (`/parent/assignments`): thẻ "Cần làm" có tranh + hạn, "Đã xong" dạng hàng gọn. Bấm vào mở trang riêng `ParentAssignmentPage.tsx` (`/parent/assignments/:assignmentId`).
  - `learning.ts`: ngôn ngữ cho phụ huynh (Chưa học / Đang luyện tập / Cần luyện thêm / Sắp giỏi rồi / Con làm rất tốt), gom chủ đề, chọn tranh theo tên bài.
  - `parentHome.css`: nền màu theo tab (`data-ptab`), viền navy, nút vàng. Dựa vào `teacherHeader.css` và `assets/*.scoped.css` của Teacher.
- Backend: `GET /parent/children/{id}/skills` (`SkillProgress`) có thêm `topicName`, `topicOrder`, `lessonTitle`, `lessonOrder` (lấy từ `lesson_skills` → `lessons` PUBLISHED → `topics`, ưu tiên role PRIMARY) để Parent thấy đúng tên Chủ đề/Bài học con thấy bên Student. Kỹ năng chưa gắn bài thì các trường này là null. Không đổi schema DB.
- Phụ huynh vẫn chỉ xem. Không đổi RBAC.

## 5. Sự thật nghiệp vụ hay bị hiểu sai
Chi tiết: `TEACHER_FLOW_GUIDE.md`. Tóm tắt:
- Chấm đúng/sai tuyệt đối, không có điểm từng phần.
- **Chỉ NUM-01** (dạng cũ Trắc nghiệm / Chạm để đếm / Kéo thả) sinh mã lỗi. Vì vậy Phân tích lỗi và Đề xuất ôn tập chỉ có dữ liệu cho NUM-01.
- Luyện tập **không** đổi mastery. Chỉ bài Đánh giá làm đủ bộ mới cập nhật mastery.
- Đề xuất chỉ tạo khi bấm làm mới: cùng mã lỗi ở ≥2 lượt khác nhau và kỹ năng chưa MASTERED.
- Teacher chỉ giao được Bài tập (PRACTICE) hoặc Bộ đề (ASSESSMENT), không giao học liệu.
- Hệ thống **không có** lịch dạy, điểm danh, chấm tay, thông báo. Đừng vẽ các phần này.

## 6. Vấn đề đã biết (chưa sửa)
1. Mã lỗi ngoài NUM-01: phần chấm bài của Như, để Capstone.
2. HS yếu (mastery thấp) nhưng không có mã lỗi thì không có đề xuất: backend Teacher của Kha, cần Kha duyệt vì đổi Business Rule.
3. Bài gợi ý luôn là bài id nhỏ nhất của kỹ năng, không theo lỗi/độ khó: backend Teacher của Kha, cần Kha duyệt.
4. HS luyện tập nhiều nhưng chưa làm Đánh giá vẫn hiện "Chưa bắt đầu": chỉ sửa UI.
- Test frontend có 2 lỗi cũ không liên quan: `LessonMaterialContent`, `TeacherAnalyticsPage` "lazy-loads…".

## 7. Kiểm tra trước khi báo xong
Từ `frontend`: `npm run lint`, `npm run typecheck`, `npm test`. Backend: `mvn test` (từ `backend`, Java 17). Báo lại file đã đổi, lệnh đã chạy và kết quả.
