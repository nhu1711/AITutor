# Teacher/Parent handoff (đọc trước khi làm)

_18/12/2026, cập nhật 26/12/2026. Dành cho mọi agent (Codex, Claude) làm phần Teacher/Parent của Catemy._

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
- Giao diện Parent mới (mục 4b) và giao diện Teacher mới đã nằm trên nhánh chung. Đừng làm lại Parent khi chưa hỏi Kha.

## 3. Giới hạn cứng
- Không đổi DB/migration, API contract, auth/RBAC, Business Rule (BR-10, BR-11/16, BR-19…) nếu Kha chưa duyệt rõ ràng. (BR-08 "lỗi lặp ≥2 lượt" đã được Kha và Như bỏ ngày 26/12, thay bằng "câu đang sai".)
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
  - **Hỗ trợ học sinh (màn quan trọng nhất của demo):** `TeacherSupportPage.tsx` (`/teacher/errors`, tab Theo bài học / Theo học sinh, trang nhóm giao ôn tập), `TeacherSupportStudentPage.tsx` (`/teacher/errors/students/:id`), `SupportReview.tsx` (thanh giao ôn tập, tự cập nhật đề xuất khi mở trang), `SupportEvidence.tsx` (xem em đã trả lời gì), `SupportLessonBars.tsx`.
  - **Báo cáo và hồ sơ:** `TeacherReportsPage.tsx`, `TeacherStudentProfilePage.tsx` (tab Tổng quan, Lịch sử làm bài), `StudentSkillOverview.tsx`, `TeacherSkillHistoryPage.tsx` (`?skill=NUM-01`).
  - `campus/currentErrors.ts` và `campus/skillMastery.ts` gom dữ liệu cho các trang trên (quy tắc "câu đang sai" nằm ở backend).
- Route: `frontend/src/routes/AppRoutes.tsx`, `/teacher/*` lồng trong `TeacherCampusLayout`. `/teacher/recommendations` và `/teacher/analytics` chỉ còn là đường dẫn cũ, tự chuyển hướng.
- **Phong cách:** giữ giống Tổng quan (màu tím `--teacher-accent:#6b48cc`, mèo, sticker, class `tv4-*`), giữ nguyên dữ liệu và hành vi đã duyệt.

## 4b. Bản đồ code Parent (giao diện V4, 23/12/2026)
- `frontend/src/features/parent/home/`
  - `ParentHomeLayout.tsx`: header hai tầng của Student (`studentHeaderV4.css`), 5 tab: Tổng quan, Việc học, Bài được giao, Hoạt động, Gia đình (Liên kết con, Tài khoản của tôi). Chọn con nằm ở thanh con (`ChildMenu`). Không còn sidebar.
  - `ParentPageHeader.tsx`: thanh tiêu đề trắng (cùng class `tv4-*` với Teacher), có link quay lại cho trang chi tiết.
  - `ParentOverviewPage.tsx`: "con học thế nào / cần chú ý gì / sắp đến hạn gì / con đang học bài nào".
  - `ParentLearningPage.tsx` (`/parent/learning`): bài học gom theo Chủ đề như Student, mỗi bài là thẻ có tranh (`LessonArt.tsx`) + số sao. Bấm thẻ mở trang riêng `ParentLessonPage.tsx` (`/parent/learning/:skillCode`). `/parent/skills` tự chuyển sang `/parent/learning`.
  - `ParentAssignmentsPage.tsx` (`/parent/assignments`): thẻ "Cần làm" có tranh + hạn + nhãn Kiểm tra / Luyện tập / Ôn tập; "Đã xong" tách thành ba khung Kiểm tra, Luyện tập, Ôn tập, trong mỗi khung gom theo Chủ đề. Bấm vào mở trang riêng `ParentAssignmentPage.tsx` (`/parent/assignments/:assignmentId`).
  - `learning.ts`: ngôn ngữ cho phụ huynh (Chưa học / Đang luyện tập / Cần luyện thêm / Sắp giỏi rồi / Con làm rất tốt), gom chủ đề. **Tranh giống màn Giảng dạy của giáo viên**: tranh chủ đề chọn theo thứ tự chủ đề, mèo của bài theo thứ tự bài trong chủ đề (`artSlots`). Chủ đề chưa học cũng hiện bằng thẻ có tranh.
  - Mặc định khoảng ngày là 30 ngày. Số liệu theo bài học (luyện đúng/sai, bài kiểm tra gần nhất, mức thành thạo) tính **từ trước đến nay**; chỉ nhật ký, lịch và danh sách lượt làm theo khoảng ngày đã chọn.
  - `parentHome.css`: nền màu theo tab (`data-ptab`), viền navy, nút vàng. Dựa vào `teacherHeader.css` và `assets/*.scoped.css` của Teacher.
- Backend: `GET /parent/children/{id}/skills` (`SkillProgress`) có thêm `topicName`, `topicOrder`, `lessonTitle`, `lessonOrder` (lấy từ `lesson_skills` → `lessons` PUBLISHED → `topics`, ưu tiên role PRIMARY) để Parent thấy đúng tên Chủ đề/Bài học con thấy bên Student. Kỹ năng chưa gắn bài thì các trường này là null. Số đếm của `skills` tính đến hết ngày `to` từ đầu (cùng mốc với mức thành thạo), để "Con làm rất tốt" không đi kèm "chưa làm bài nào". `GET /parent/children/{id}/assignments` và `…/assignments/{id}` có thêm `review`, `topicName`, `topicOrder`, `lessonTitle` (bài học đầu tiên của bài giao). Không đổi schema DB.
- Phụ huynh vẫn chỉ xem. Không đổi RBAC.

## 5. Sự thật nghiệp vụ hay bị hiểu sai
Chi tiết: `TEACHER_FLOW_GUIDE.md`. Tóm tắt:
- Chấm đúng/sai tuyệt đối, không có điểm từng phần.
- **Không còn mã lỗi theo kỹ năng** (26/12). Lỗi của học sinh là **"câu đang sai"**: với mỗi câu hỏi, chỉ lần làm hợp lệ gần nhất (Luyện tập đã nộp hoặc Đánh giá đã hoàn tất) được tính; làm đúng lại thì câu hết sai. Áp dụng cho mọi dạng câu và mọi kỹ năng. Không còn BR-08, `STABLE_PATTERN`, `POTENTIAL_DIFFICULTY`.
- Luyện tập **không** đổi mastery. Chỉ bài Đánh giá làm đủ bộ mới cập nhật mastery. Hồ sơ học sinh hiện hai tín hiệu tách bạch cho từng kỹ năng: **Mức thành thạo** (Đánh giá độc lập gần nhất) và **Câu đang sai**.
- Gợi ý ôn tập **tính lúc đọc**: mỗi câu đang sai có một gợi ý, bài gợi ý là chính câu đó (hoặc bài luyện tập cùng tên nếu câu sai nằm trong bộ kiểm tra). Chỉ quyết định của cô (giao / đổi / bỏ qua) được lưu. Cô bấm "Giao ôn tập" mới tạo bài; hệ thống không tự giao. Bài ôn hiện ở tab **Ôn tập** của Bài đã giao.
- Teacher chỉ giao được Bài tập (PRACTICE) hoặc Bộ đề (ASSESSMENT), không giao học liệu.
- Hệ thống **không có** lịch dạy, điểm danh, chấm tay, thông báo. Đừng vẽ các phần này.

## 6. Vấn đề đã biết (chưa sửa)
1. Final Report, UC-16/17/27 và các sơ đồ vẫn mô tả mã lỗi và BR-08: tài liệu chung của nhóm, chưa sửa theo mô hình "câu đang sai".
2. Phía Như: link "Error Taxonomy" đã ẩn khỏi menu Admin nhưng trang `/admin/errors`, API và bảng `error_types`/`error_evidences` vẫn còn, bộ chấm vẫn ghi `error_evidences`. Teacher không đọc chúng.
3. Mức thành thạo có thể trễ so với câu đang sai (luyện tập không đổi mastery, BR-09): em sửa hết câu sai vẫn "Đang phát triển" đến lần Đánh giá kế tiếp. Đây là thiết kế có chủ đích.
4. HS yếu (mastery thấp) nhưng không có câu đang sai thì không có đề xuất: Đánh giá lại do cô quyết định.
5. HS luyện tập nhiều nhưng chưa làm Đánh giá vẫn hiện "Chưa bắt đầu": chỉ sửa UI.
- Test frontend có 1 lỗi cũ không liên quan (phần Student của Như): `LessonMaterialContent` ("Xem video đếm số cùng Catemy").
- Dữ liệu demo: `database/seeds/README.md` (`demo_reset_seed.sql`, chạy lại được, chỉ dùng cho bản demo).

## 7. Kiểm tra trước khi báo xong
Từ `frontend`: `npm run lint`, `npm run typecheck`, `npm test`. Backend: `mvn test` (từ `backend`, Java 17). Báo lại file đã đổi, lệnh đã chạy và kết quả.
