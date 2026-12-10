# Đặc Tả Use Case & Đối Chiếu Kiến Trúc Thực Tế (Phiên Bản 2.0)

> **Tài liệu này** được cập nhật trực tiếp từ **mã nguồn thực tế** của dự án **AI Tutor (Catemy)** (Toán lớp 1 — `NUM-01–16`, `OPS-01–09`, Flyway `V1–V25`), dựa trên bản đặc tả v1 và bổ sung các Use Case mới đã triển khai (`UC-29` đến `UC-32`).

---

## 1. Đối chiếu thay đổi lớn giữa Đặc tả v1 và Mã nguồn thực tế

| Hạng mục | Đặc tả v1 (ban đầu) | Triển khai thực tế trong mã nguồn hiện tại |
| :--- | :--- | :--- |
| **Xác thực & Phiên làm việc** | JWT lưu phía client | **HttpSession + Cookie bảo mật** (`COOKIE_SECURE`), bảo vệ **CSRF** (`GET /api/v1/auth/csrf`), chống brute-force (`AuthRateLimiter`), hỗ trợ **Google OAuth**, **OTP xác thực email**, và bắt buộc **MFA (TOTP)** cho Admin. |
| **Kiến trúc AI Tutor** | Tách riêng Python FastAPI AI Service + SSE streaming | Tích hợp theo mô hình **modular trong Spring Boot** (`com.aitutor.modules.aitutor`), gọi trực tiếp **Google Gemini API (`gemini-3.5-flash-lite`)** qua interface `AiTutorProvider` (có `StubAiTutorProvider` cho offline/test), dùng **JSON Structured Output (`responseSchema`)**. |
| **Công nghệ Frontend** | React + TypeScript + Tailwind CSS + Axios | **React + TypeScript + Vite + TanStack Query + Zod + Fetch API client (`api()`) + CSS theo hệ `shadcn/ui` × Catemy** + Web Speech API (`SpeechRecognition` & `speechSynthesis` ưu tiên giọng **HoaiMy Natural** trên Edge). |
| **UC-07 (AI Tutor)** | Chat văn bản gợi mở cơ bản | Nâng cấp đầy đủ: ngữ cảnh công khai toàn bộ **25 kỹ năng** (`NUM-01–16`, `OPS-01–09`), **minh họa trực quan tương tác (`AiVisualAidCard`: chạm đếm có phát âm, gộp/bớt nhóm, bó chục–đơn vị)**, **Voice-First (Micro nói câu hỏi + Tự động đọc)**, nhận diện học sinh hổng kiến thức (`stuckCount >= 2`), guardrail tiếng Việt không dấu & số bằng chữ, fallback sang **Gợi ý đã duyệt**, không trừ lượt khi AI lỗi. |
| **UC-19 (Liên kết Phụ huynh)** | Phụ huynh nhập email con → gửi mã về email học sinh | Học sinh tạo **mã liên kết 1 lần** (`POST /api/v1/parent/link-code`) → Phụ huynh nhập mã để liên kết (`POST /api/v1/parent/links`), có rate limit và hỗ trợ **hủy liên kết** (`DELETE /api/v1/parent/children/{studentId}`). |
| **UC-25 (Quản lý học liệu)** | Học liệu cơ bản | Hỗ trợ học liệu đa thành phần (`TEXT`, `TTS`, `IMAGE`, `VIDEO` YouTube/local, `AUDIO`, `EMBED`, `INTERACTIVE`), sắp xếp thứ tự trong bài học, xem trước trực quan, khóa ghi đè khi `APPROVED` đã được tham chiếu, và hiển thị trực tiếp lên trang **Học bài** của mọi kỹ năng. |
| **UC-26 (Ngân hàng bài tập)** | Tạo/sửa/xóa bài tập | Hỗ trợ tạo bản nháp, kiểm định (`validate`), thêm phiên bản nháp, **nhân bản (`clone`)** bài `APPROVED`/seeded, lưu trữ mềm (`archive`), cô lập `answer_key` qua `/api/v1/admin/exercises/**`, hiển thị trạng thái xuất bản `exercise_version_publications` chỉ đọc theo bất biến V11. |
| **UC-28 (Cấu hình AI Tutor)** | Bật/tắt, phạm vi, mức hint, guardrail | Bổ sung **versioning + optimistic locking (`expectedVersion`)**, nút **Tắt khẩn cấp (BR-18)** kiểm tra 2 chốt trước & sau gọi LLM, và **Dashboard giám sát chất lượng & an toàn AI Tutor** (`GET /api/v1/admin/ai-tutor-config/metrics`) không chứa PII trẻ em. |
| **Use Case mới bổ sung** | `UC-01` – `UC-28` | Bổ sung **`UC-29`** (Đăng ký, xác thực OTP & Google OAuth), **`UC-30`** (Quản lý mật khẩu & MFA cho Admin), **`UC-31`** (Hồ sơ cá nhân, lớp học & giáo viên của học sinh), **`UC-32`** (Quản lý bộ đề đánh giá có phiên bản của Admin). |

---

## 2. Tổng hợp danh sách Use Case (UC-01 đến UC-32)

### 2.1. Nhóm Dùng chung & Xác thực

| Mã UC | Tên Use Case | Actor | Quy định (BR) | Trạng thái & Route / API chính |
| :--- | :--- | :--- | :--- | :--- |
| **UC-01** | Đăng nhập | Student, Teacher, Parent, Admin | BR-01, BR-16 | Đã triển khai — `POST /api/v1/auth/login`, `/api/v1/admin/auth/login` (MFA) |
| **UC-02** | Đăng xuất | Student, Teacher, Parent, Admin | BR-01 | Đã triển khai — `POST /api/v1/auth/logout`, `/api/v1/admin/auth/logout` |
| **UC-29** *(Mới)* | Đăng ký tài khoản, xác thực Email OTP & Google OAuth | Student, Teacher, Parent | BR-01, BR-16 | Đã triển khai — `POST /api/v1/auth/register`, `/verify-email`, `/resend-verification-otp`, OAuth Google |
| **UC-30** *(Mới)* | Quản lý mật khẩu & Xác thực hai bước (MFA) | All / Admin | BR-01, BR-16 | Đã triển khai — Quên/đặt lại mật khẩu, đổi mật khẩu, thiết lập & xác minh TOTP cho Admin |

### 2.2. Nhóm Học sinh (Student)

| Mã UC | Tên Use Case | Quy định (BR) | Trạng thái & Route / API chính |
| :--- | :--- | :--- | :--- |
| **UC-03** | Xem nội dung học & học liệu đa phương tiện | BR-03, BR-17 | Đã triển khai — `/student/subjects/:id/topics`, `/student/lessons/:id/learn`, `GET /api/v1/learning/lessons/{id}/material` |
| **UC-04** | Xem và mở bài luyện tập / đánh giá được giao | BR-02, BR-05, BR-06, BR-13 | Đã triển khai — `/student/assignments`, `/api/v1/learning/assignments/**` |
| **UC-05** | Làm bài luyện tập tương tác | BR-04, BR-05, BR-07–09, BR-13, BR-15, BR-17 | Đã triển khai — `/student/lessons/:id/practice`, 11 dạng bài tương tác (`NUM-01–16`, `OPS-01–09`) |
| **UC-06** | Làm bài đánh giá độc lập | BR-04, BR-06, BR-08, BR-09, BR-14, BR-15, BR-17 | Đã triển khai — `/student/lessons/:id/assessment`, `/student/assignments/:id/assessment` (vô hiệu hóa AI/hint) |
| **UC-07** | Tương tác với AI Tutor (Text, Voice & Visual Aid) | BR-05, BR-07, BR-18 | Đã triển khai — `AiTutorPanel`, `AiVisualAidCard`, `/api/v1/learning/practice/runs/{runId}/ai-tutor` |
| **UC-08** | Xem kết quả bài làm | BR-05, BR-06, BR-12, BR-15 | Đã triển khai — `/student/profile/results`, `/api/v1/learning/profile/history` |
| **UC-09** | Xem tiến độ và mức độ thành thạo | BR-09, BR-12, BR-15 | Đã triển khai — `/student/profile/progress`, `/student/profile/progress/:code` |
| **UC-31** *(Mới)* | Xem hồ sơ cá nhân, lớp học & giáo viên phụ trách | BR-01, BR-02 | Đã triển khai — `/student/profile/info`, `GET /api/v1/learning/profile/account` (ghép cặp nhiều lớp – nhiều giáo viên) |

### 2.3. Nhóm Giáo viên (Teacher)

| Mã UC | Tên Use Case | Quy định (BR) | Trạng thái & Route / API chính |
| :--- | :--- | :--- | :--- |
| **UC-10** | Quản lý lớp học & danh sách học sinh | BR-02, BR-16 | Đã triển khai — `/teacher/classes`, `/api/v1/teacher/classes/**` |
| **UC-11** | Xem chương trình học và học liệu | BR-03, BR-17 | Đã triển khai — `/teacher/curriculum`, `/api/v1/teacher/curriculum/**` |
| **UC-12** | Giao và quản lý bài luyện tập | BR-02, BR-04, BR-05, BR-13, BR-19 | Đã triển khai — `/teacher/assignments`, hỗ trợ đa kỹ năng, cảnh báo trùng lặp |
| **UC-13** | Tạo và giao bài đánh giá | BR-02, BR-04, BR-06, BR-14, BR-19 | Đã triển khai — nối bộ đề đánh giá có phiên bản của Admin |
| **UC-14** | Xem kết quả và tiến độ lớp học | BR-09, BR-12, BR-15 | Đã triển khai — `/teacher/classes/:id` (tab Tiến độ lazy-load) |
| **UC-15** | Xem hồ sơ học tập của học sinh | BR-08, BR-09, BR-12, BR-15 | Đã triển khai — `/teacher/students/:id` |
| **UC-16** | Xem phân tích lỗi học tập & bằng chứng lỗi | BR-08, BR-15, BR-17 | Đã triển khai — Error Taxonomy + `error_evidences` |
| **UC-17** | Xem nhóm học sinh theo khó khăn học tập | BR-08, BR-09, BR-15 | Đã triển khai — phân nhóm theo skill gap / error pattern |
| **UC-18** | Xem và xử lý đề xuất học tập cá nhân hóa | BR-08, BR-09, BR-10, BR-19 | Đã triển khai — Teacher-in-the-loop (Accept / Modify / Reject) |

### 2.4. Nhóm Phụ huynh (Parent)

| Mã UC | Tên Use Case | Quy định (BR) | Trạng thái & Route / API chính |
| :--- | :--- | :--- | :--- |
| **UC-19** | Liên kết / hủy liên kết tài khoản với học sinh | BR-11 | Đã triển khai — mã liên kết 1 lần (`/api/v1/parent/link-code`, `/links`, `DELETE /children/{id}`) |
| **UC-20** | Xem tiến độ và hồ sơ học tập của con | BR-09, BR-11, BR-12, BR-15 | Đã triển khai — `GET /api/v1/parent/children/{id}/progress` |
| **UC-21** | Xem hoạt động được giao của con | BR-11, BR-13 | Đã triển khai — `GET /api/v1/parent/children/{id}/activities` |
| **UC-22** | Xem báo cáo học tập của con theo thời gian | BR-11, BR-12, BR-15 | Đã triển khai — `GET /api/v1/parent/children/{id}/report` |

### 2.5. Nhóm Quản trị viên (Admin)

| Mã UC | Tên Use Case | Quy định (BR) | Trạng thái & Route / API chính |
| :--- | :--- | :--- | :--- |
| **UC-23** | Quản lý tài khoản, phê duyệt giáo viên & phân quyền | BR-01, BR-16 | Đã triển khai — `/admin/users`, `/api/v1/admin/users/**` (duyệt/từ chối giáo viên, khóa/mở khóa chống tự khóa) |
| **UC-24** | Quản lý chương trình học (cây phân cấp) | BR-03, BR-17 | Đã triển khai — `/admin/curriculum`, `/api/v1/admin/curriculum/**` (chống vòng lặp kỹ năng tiên quyết) |
| **UC-25** | Quản lý học liệu đa phương tiện | BR-03, BR-17 | Đã triển khai — `/admin/materials`, `/api/v1/admin/materials/**` (xem trước, thứ tự bài, nối thật sang Học sinh) |
| **UC-26** | Quản lý ngân hàng bài tập | BR-04, BR-13, BR-17 | Đã triển khai — `/admin/exercises`, `/api/v1/admin/exercises/**` (kiểm định, nhân bản, lưu trữ mềm, cô lập `answer_key`) |
| **UC-27** | Quản lý danh mục lỗi & ánh xạ lỗi–kỹ năng | BR-04, BR-08, BR-17 | Đã triển khai — `/admin/errors`, `/api/v1/admin/error-types/**` (bảng `error_type_skills` V24) |
| **UC-28** | Quản lý cấu hình, chính sách & giám sát AI Tutor | BR-07, BR-18 | Đã triển khai — `/admin/ai-tutor`, `/api/v1/admin/ai-tutor-config/**` (versioning, tắt khẩn cấp, dashboard metrics) |
| **UC-32** *(Mới)* | Quản lý bộ đề đánh giá có phiên bản | BR-06, BR-14, BR-17 | Đã triển khai — `/admin/assessment-sets`, `/api/v1/admin/assessment-sets/**` |

---

## 3. Đặc tả chi tiết các Use Case có thay đổi lớn & Use Case mới bổ sung

> Các Use Case giữ nguyên luồng cơ bản (`UC-01`, `UC-02`, `UC-05`, `UC-06`, `UC-08`–`UC-18`, `UC-20`–`UC-22`) tiếp tục tuân thủ bảng mô tả ở đặc tả v1 kèm cập nhật kiến trúc ở Mục 1. Dưới đây là đặc tả chi tiết đã đồng bộ theo mã nguồn thực tế cho các UC có thay đổi lớn và 4 UC mới.

### 3.1. UC-03 — Xem nội dung học & học liệu đa phương tiện (Cập nhật)
- **Actor:** Student
- **Trigger:** Học sinh mở một bài học và chọn **"Học bài"** (`/student/lessons/:lessonId/learn`).
- **Pre-Conditions:** Đã đăng nhập Student; bài học đang ở trạng thái `PUBLISHED`.
- **Main Flow:**
  1. Hệ thống gọi `GET /api/v1/learning/lessons/{lessonId}/material`.
  2. Backend truy xuất toàn bộ học liệu ở trạng thái `APPROVED` gắn với bài học qua `lesson_materials`, sắp xếp theo `lesson_materials.order_index` và `material_components.order_index`, kèm `media_resources`.
  3. Hệ thống tự động trích xuất video chính (nhúng an toàn qua `youtube-nocookie.com/embed/{id}` đối với link YouTube hợp lệ hoặc trình phát `<video>` đối với file local).
  4. Frontend hiển thị video chính ở đầu bài và lần lượt render các thành phần nội dung (`TEXT`, `TTS` có nút **Nghe đọc**, `IMAGE` có fallback khi lỗi ảnh, `AUDIO` có transcript, `VIDEO` phụ, `EMBED`/`INTERACTIVE` mở an toàn).
  5. Học sinh có thể bấm **Quay lại bài học** hoặc **Đi tới luyện tập** (`UC-05`).
- **Exception Flow:**
  - Học liệu ở trạng thái `DRAFT` hoặc `ARCHIVED` tuyệt đối không trả về cho học sinh.
  - Đường dẫn media không bắt đầu bằng `https://`, `http://` hoặc `/` bị lọc bỏ ở cả backend lẫn frontend.
  - Nếu bài học chưa có video lẫn thành phần nội dung hợp lệ, hiển thị trạng thái trống thân thiện kèm nút chuyển sang luyện tập.

### 3.2. UC-04 — Xem và làm bài được giao (Cập nhật)
- **Actor:** Student
- **Trigger:** Học sinh mở mục **"Bài được giao"** (`/student/assignments`).
- **Main Flow:**
  1. Hệ thống tải danh sách bài giao thuộc các lớp học sinh đang tham gia.
  2. Khi học sinh mở một bài giao **Luyện tập**, hệ thống gọi `GET /api/v1/learning/assignments/{assignmentId}/exercises` và mở/tiếp tục Practice run qua `POST /api/v1/learning/assignments/{assignmentId}/practice/exercises/{exerciseId}/runs`. Nếu có lượt tự luyện tập cũ đang dở trên cùng bài tập, backend đánh dấu lượt cũ `ABANDONED` (vẫn bảo toàn lịch sử) rồi mở lượt mới.
  3. Khi học sinh mở một bài giao **Đánh giá**, hệ thống mở phiên qua `POST /api/v1/learning/assignments/{assignmentId}/assessment/sessions` gắn với bộ đề đánh giá có phiên bản (`AssignmentLearningService`).
- **Exception Flow:**
  - Nếu học sinh đang có phiên Assessment khác còn hiệu lực chưa nộp, backend từ chối mở phiên Assessment mới (chỉ tự động abandon phiên của bài giao đã hết hạn).

### 3.3. UC-07 — Tương tác với AI Tutor (Cập nhật đầy đủ)
- **Actor:** Student
- **Trigger:** Trong **Practice Mode** (`UC-05`), học sinh bấm **"Cần trợ giúp? Hỏi AI Tutor"** và chọn chip gợi ý, gõ câu hỏi hoặc bấm **Micro** nói câu hỏi tiếng Việt.
- **Pre-Conditions:** Đã đăng nhập Student; Attempt thuộc quyền sở hữu của học sinh, ở trạng thái `IN_PROGRESS` và `context = PRACTICE` (bị chặn tuyệt đối trong `ASSESSMENT`); AI Tutor đang bật và kỹ năng nằm trong phạm vi cấu hình hiệu lực (`UC-28`).
- **Main Flow:**
  1. Frontend gọi `GET /api/v1/learning/practice/runs/{runId}/ai-tutor` nạp trạng thái phiên, số lượt đã dùng và lịch sử hội thoại.
  2. Học sinh gửi yêu cầu (`HINT_REQUEST`, `STUDENT_REPLY` hoặc `NEXT_STEP`) qua bàn phím, chip gợi ý nhanh hoặc Micro (`vi-VN`).
  3. Backend kiểm tra quyền sở hữu Attempt, trạng thái Practice, cấu hình hiệu lực mới nhất (không cache cũ), giới hạn lượt và kiểm duyệt đầu vào (bỏ dấu tiếng Việt để chặn đòi đáp án trực tiếp, prompt injection, ngoài phạm vi).
  4. `AiPromptBuilder` tổng hợp ngữ cảnh công khai theo đúng dạng bài (toàn bộ 25 kỹ năng `NUM-01–16` và `OPS-01–09`, **không gửi `answer_key`**), phát hiện nếu học sinh nói *"không biết"* / *"sai"* từ 2 lần trở lên (`stuckCount >= 2`) để chống lặp câu hỏi.
  5. `TutoringStrategyEngine` quyết định chiến lược và mức hỗ trợ tối đa (`Level 1 → 3`).
  6. Backend kiểm tra chốt tắt khẩn cấp #1 (`emergency-pre`), gọi `AiTutorProvider` (Gemini API với `responseSchema` JSON có cấu trúc), rồi kiểm tra chốt tắt khẩn cấp #2 (`emergency-post`).
  7. `AiResponseValidator` kiểm tra JSON, độ dài, từ cấm, rò rỉ đáp án (cả số lẫn chữ tiếng Việt có ranh giới từ đầy đủ) và lọc `visualAid` (chặn nếu số lượng minh họa trùng đáp án).
  8. Hệ thống lưu tương tác vào `ai_tutor_interactions`, đồng bộ `hint_usages(source='AI')` (BR-05/BR-09) và trả về Frontend.
  9. Frontend tự động cuộn xuống tin nhắn mới, **tự động đọc to** phản hồi (nếu công tắc **Tự đọc** đang bật, ưu tiên giọng **HoaiMy Natural** trên Edge), và hiển thị thẻ minh họa tương tác `AiVisualAidCard` (`COUNTING_OBJECTS` chạm đếm có phát âm, `ADD_SUB_GROUPS`, `TENS_UNITS`) nếu có.
- **Alternate Flow:**
  - **7a. Học sinh tự nêu kết quả trong chat mà LLM lỡ nhắc lại đáp án:** Backend không đẩy về gợi ý tĩnh cụt lủn mà trả lời tự nhiên khích lệ bé nhập/chọn/đọc/viết kết quả lên bài tập rồi bấm **Kiểm tra**.
  - **7b. Hết lượt hỏi (`usedTurns >= maxTurns`):** Khóa ô nhập & chip gợi ý, hiển thị thông báo gọn kèm nút quay lại làm bài.
  - **7c. Attempt đã nộp (`SUBMITTED`):** Hiển thị nút 1 chạm **"Bắt đầu lượt mới để hỏi AI Tutor"** để khởi tạo lượt luyện tập mới.
- **Exception Flow:**
  - **6.1. LLM timeout / lỗi / fail validation:** Nếu cấu hình cho phép fallback, trả về **Gợi ý đã duyệt (`APPROVED_HINT_FALLBACK`)**; nếu không, trả về `AI_UNAVAILABLE` và **không trừ lượt hỏi (`turn_count`)** của học sinh.

### 3.4. UC-19 — Liên kết / hủy liên kết tài khoản Phụ huynh với Học sinh (Cập nhật)
- **Actor:** Student (tạo mã), Parent (nhập mã / hủy liên kết)
- **Main Flow:**
  1. Học sinh tạo mã liên kết 1 lần có thời hạn qua `POST /api/v1/parent/link-code` (giới hạn 8 lần/giờ).
  2. Phụ huynh mở trang liên kết, nhập mã 43 ký tự gửi lên `POST /api/v1/parent/links` (giới hạn 10 lần/15 phút).
  3. Hệ thống xác minh mã hợp lệ, chưa hết hạn, chưa dùng; tạo bản ghi liên kết phụ huynh–học sinh và trả về thông tin học sinh đã liên kết.
- **Alternate Flow:**
  - **3a. Hủy liên kết:** Phụ huynh chọn hủy liên kết qua `DELETE /api/v1/parent/children/{studentId}`; quyền xem dữ liệu của phụ huynh với học sinh đó mất hiệu lực ngay lập tức (BR-16).

### 3.5. UC-23, UC-25, UC-26, UC-27, UC-28 — Điểm cập nhật bổ sung phía Admin
- **UC-23 (Tài khoản & Phân quyền):** Bổ sung quy trình **Duyệt / Từ chối tài khoản Giáo viên chờ phê duyệt** (`PENDING` → `APPROVED`/`REJECTED`) và chặn Admin tự khóa chính mình.
- **UC-25 (Quản lý học liệu):** Bổ sung gắn **thứ tự hiển thị trong bài học** (`lesson_materials.order_index`), **Xem trước trực quan** có fallback lỗi ảnh/media, và **khóa ghi đè thành phần** nếu học liệu `APPROVED` đã được tham chiếu trong bài giao/gợi ý.
- **UC-26 (Ngân hàng bài tập):** Bổ sung **kiểm định tự động (`POST /validate`)**, **nhân bản (`POST /clone`)** bài `APPROVED`/seeded thành bản nháp mới, **lưu trữ mềm (`PATCH /archive`)**, và hiển thị chỉ đọc trạng thái xuất bản `exercise_version_publications` theo trigger bất biến V11.
- **UC-27 (Danh mục lỗi):** Bổ sung ánh xạ nhiều–nhiều lỗi–kỹ năng qua bảng `error_type_skills` (migration V24) và chặn xóa loại lỗi đã phát sinh `error_evidences`.
- **UC-28 (Cấu hình & Giám sát AI Tutor):** Bổ sung:
  - Phiên bản hóa cấu hình bất biến (`ai_tutor_config_versions`) + **optimistic locking (`expectedVersion`)**.
  - Chức năng **Tắt khẩn cấp (BR-18)** chặn cả yêu cầu đang in-flight.
  - **Dashboard giám sát chất lượng & an toàn AI Tutor** (`GET /api/v1/admin/ai-tutor-config/metrics`) hiển thị 5 KPI (Tổng phiên AI, Phản hồi hợp lệ, Tỷ lệ Fallback, Chặn an toàn / Ngoài phạm vi, Độ trễ TB) và **Top 8 kỹ năng học sinh hỏi AI nhiều nhất** (ẩn danh, không chứa PII).

---

### 3.6. Các Use Case mới bổ sung từ mã nguồn thực tế

#### UC-29 — Đăng ký tài khoản, xác thực Email OTP & Google OAuth
- **Actor:** Student, Teacher, Parent
- **Trigger:** Người dùng mở trang đăng ký hoặc chọn **"Đăng nhập với Google"**.
- **Pre-Conditions:** Email chưa tồn tại trong hệ thống (đối với đăng ký mới); dịch vụ gửi OTP / Google OAuth sẵn sàng.
- **Post-Conditions:** Tài khoản mới được tạo ở trạng thái hợp lệ; email được xác thực qua mã OTP; riêng tài khoản `TEACHER` chuyển sang trạng thái chờ Admin phê duyệt (`PENDING`) trước khi sử dụng chức năng giảng dạy.
- **Main Flow:**
  1. Người dùng nhập thông tin đăng ký (tên đăng nhập, họ tên, email, mật khẩu, vai trò) và gửi yêu cầu (`POST /api/v1/auth/register`, giới hạn 5 lần/giờ).
  2. Hệ thống kiểm tra hợp lệ, băm mật khẩu an toàn và gửi mã OTP xác thực về email.
  3. Người dùng nhập mã OTP (`POST /api/v1/auth/verify-email`).
  4. Hệ thống kích hoạt trạng thái xác thực email và chuyển về trang đăng nhập.
- **Alternate Flow:**
  - **1a. Đăng ký / đăng nhập qua Google OAuth:** Người dùng xác thực với Google, hoàn tất chọn vai trò/thông tin bổ sung (`OAuthCompleteRegistration`) và đăng nhập vào hệ thống.
  - **3a. Gửi lại mã OTP:** Người dùng yêu cầu gửi lại OTP (`POST /api/v1/auth/resend-verification-otp`).
- **Exception Flow:** Email/username trùng, OTP sai hoặc hết hạn, vượt giới hạn tần suất (429 Too Many Requests).

#### UC-30 — Quản lý mật khẩu & Xác thực hai bước (MFA) cho Admin
- **Actor:** Student, Teacher, Parent, Admin
- **Trigger:** Người dùng chọn **"Quên mật khẩu"**, **"Đổi mật khẩu"**, hoặc Admin thiết lập/nhập mã **MFA (TOTP)** khi đăng nhập.
- **Main Flow:**
  1. **Quên mật khẩu:** Người dùng nhập email → hệ thống gửi OTP đặt lại mật khẩu → người dùng nhập OTP và mật khẩu mới (`Reset`).
  2. **Đổi mật khẩu:** Người dùng đã đăng nhập nhập mật khẩu cũ và mật khẩu mới (`Change`).
  3. **Admin MFA (TOTP):** Khi đăng nhập trang quản trị, sau bước kiểm tra mật khẩu, Admin bắt buộc nhập mã TOTP 6 chữ số từ ứng dụng xác thực; mọi API `/api/v1/admin/**` đều xác minh phiên Admin đã vượt qua MFA (`auth.mfaUser(session)`).
- **Exception Flow:** Mã OTP/TOTP sai hoặc hết hạn; vượt giới hạn thử sai (rate limit); Admin chưa bật MFA không được truy cập tài nguyên quản trị.

#### UC-31 — Xem hồ sơ cá nhân, lớp học và giáo viên phụ trách
- **Actor:** Student
- **Trigger:** Học sinh mở mục **"Hồ sơ của em → Thông tin cá nhân"** (`/student/profile/info`).
- **Main Flow:**
  1. Hệ thống gọi `GET /api/v1/learning/profile/account`.
  2. Backend truy xuất thông tin tài khoản (`username`, `fullName`, `gradeName`) và danh sách cặp `(classroomName, teacherName)` từ `classroom_students` → `classrooms` → `users`.
  3. Nếu học sinh tham gia **0 hoặc 1 lớp**, giao diện hiển thị 2 thẻ gọn: `Lớp` và `Giáo viên`.
  4. Nếu học sinh tham gia **từ 2 lớp trở lên**, giao diện tự động hiển thị khối **Lớp học & Giáo viên (`N lớp`)** ghép cặp rõ từng lớp với đúng giáo viên phụ trách lớp đó.

#### UC-32 — Quản lý bộ đề đánh giá có phiên bản
- **Actor:** Admin
- **Trigger:** Quản trị viên mở mục **"Bộ đề đánh giá"** (`/admin/assessment-sets`).
- **Pre-Conditions:** Đã đăng nhập Admin (có MFA); kỹ năng, bài học và các câu hỏi đánh giá đã tồn tại.
- **Post-Conditions:** Bộ đề đánh giá (Set A/B, `version_number`) được phát hành/kích hoạt theo phiên bản, bảo toàn tuyệt đối các kết quả đánh giá cũ (BR-14).
- **Main Flow:**
  1. Admin xem danh sách các bộ đề đánh giá theo kỹ năng/bài học cùng trạng thái xuất bản và số phiên bản.
  2. Admin chọn kích hoạt hoặc ngừng kích hoạt một phiên bản bộ đề cụ thể.
  3. Hệ thống kiểm tra ràng buộc hợp lệ, cập nhật trạng thái và ghi nhật ký kiểm toán (`audit_logs`).
  4. Các lượt đánh giá mới (cả tự đánh giá lẫn bài đánh giá do Giáo viên giao ở `UC-13`) nạp đúng bộ đề hiện hành; các phiên đánh giá cũ giữ nguyên snapshot đã lưu.

---

## 4. Ghi chú phạm vi dữ liệu & kiểm chứng hiện tại
- **Phạm vi kỹ năng đã tích hợp cơ sở dữ liệu thật:** 25 kỹ năng Toán lớp 1 gồm `NUM-01`–`NUM-16` và `OPS-01`–`OPS-09` (migration `V1`–`V25`).
- **Kiểm chứng AI Tutor:** Bộ đánh giá tự động **30 test cases** (`AiTutorEvaluationTest.java`, `ai-tutor-eval-dataset.json`) đạt **30/30 PASS** trên cả `StubAiTutorProvider` lẫn live `gemini-3.5-flash-lite` (100% valid JSON, 0% rò rỉ đáp án).
- **Tài liệu kỹ thuật chi tiết liên quan:**
  - [Kiến trúc & Thiết kế AI Tutor](../ai-tutor/ai-tutor-architecture.md)
  - [Hợp đồng API AI Tutor](../ai-tutor/ai-tutor-api-contract.md)
  - [Tài liệu Module Admin](../admin/admin-module.md)
  - [Cập nhật Module Giáo viên & Phụ huynh](../teacher-parent/teacher-parent-updates.md)
