# AI Tutor — CSDL MVP, mở rộng từ **Class Diagram v1**

## Phạm vi

Giữ nguyên **5 vùng của sơ đồ gốc**: User & Classroom, Curriculum, Learning Domain, Student Model & Personalization, Assessment. Bổ sung đúng các chức năng chuẩn bị lập trình: đăng nhập/phân quyền, chọn môn → chủ đề → bài học, kỹ năng, bài giảng đa phương tiện (kể cả video và giọng đọc), dạng bài luyện tập phong phú, hint nhiều mức, bài kiểm tra, lịch sử làm bài và theo dõi kỹ năng. **Không có module game**.

CSDL chọn **PostgreSQL 15+**. Schema `aitutor`. File SQL không chạy trực tiếp bằng SQLite/MySQL. Nếu sử dụng Supabase, cần tích hợp `auth.users` và chính sách RLS/role cho môi trường production, không chỉ dùng bảng `aitutor.users`.

## Các file

- `01_schema.sql`: Tạo toàn bộ bảng, khóa chính/ngoại, CHECK, indexes và trigger cơ bản.
- `02_seed_math1.sql`: Dữ liệu khởi tạo Toán 1. Có 23 mã yêu cầu cần đạt lấy từ Tài liệu 1, 59 kỹ năng đề xuất lấy từ Tài liệu 2; **6 bài học ví dụ do nhóm thiết kế**, 8 câu hỏi minh họa ở 8 dạng tương tác, 1 học liệu có text/TTS/ảnh/vị trí video, 6 gợi ý 3 cấp.
- `03_check.sql`: Các truy vấn kiểm tra và luồng dữ liệu.
- `AI_Tutor_Class_Diagram_V1_Mo_Rong.drawio`: Sơ đồ chỉnh sửa được, 3 trang. Các hình PNG tương ứng để xem nhanh.

## Chạy ngay

```bash
createdb ai_tutor
psql -v ON_ERROR_STOP=1 -d ai_tutor -f 01_schema.sql
psql -v ON_ERROR_STOP=1 -d ai_tutor -f 02_seed_math1.sql
psql -v ON_ERROR_STOP=1 -d ai_tutor -f 03_check.sql
```

Nếu chạy trên Supabase SQL Editor, chạy lần lượt `01_schema.sql`, `02_seed_math1.sql`, `03_check.sql` (không chạy câu `createdb`). Tài khoản `gv_demo` và `hs_demo` là **dữ liệu nghiệp vụ giả lập**: không có mật khẩu đăng nhập thực và không được coi là authentication sẵn có. Backend cần liên kết phiên xác thực, xác minh role và định danh người dùng.

## Mô hình màn hình học sinh và các bảng

| Màn hình/hoạt động | Bảng nên đọc/ghi |
|---|---|
| Đăng nhập | `users` + external auth/session |
| Chọn môn theo lớp | `grades`, `grade_subjects`, `subjects` |
| Chọn chủ đề | `topics` theo `grade_id`, `subject_id` |
| Chọn bài và xem kỹ năng | `lessons`, `lesson_skills`, `skills` |
| Đọc bài/Video/TTS | `learning_materials`, `lesson_materials`, `material_components`, `media_resources` |
| Luyện tập nhiều dạng | `lesson_exercises`, `exercises`, `exercise_versions` |
| Gợi ý cấp 1 → 2 → 3 | `exercise_hints`, `hint_usages`, `attempts`, `ai_generations` |
| Nộp câu trả lời | `attempts`, `learning_events`; chấm điểm ở backend |
| Kiểm tra | `assessments`, `assessment_exercises`, `attempts`; mặc định không hint |
| Tiến độ kỹ năng | `mastery`, `recommendations`, `error_evidences` |
| Giáo viên chọn và giao | `assignments`, `assignment_items`, `assignment_students` |

### 12 `exercise_type` hỗ trợ về mặt hợp đồng dữ liệu

`MULTIPLE_CHOICE`, `MULTI_SELECT`, `DRAG_DROP`, `MATCHING`, `ORDERING`, `FILL_BLANK`, `SORTING`, `NUMBER_LINE`, `TEN_FRAME`, `GROUP_SPLIT`, `CLOCK_INTERACTION`, `MEASUREMENT`.

**Lưu ý:** CSDL chấp nhận 12 dạng, nhưng frontend cần component hiển thị và validator riêng cho từng dạng. Seed mới chứa 8 dạng, không đồng nghĩa 12 dạng đã có code giao diện. `question_data`, `answer_key`, `grading_rule` là JSONB để mỗi loại có dữ liệu khác nhau. Khi chấm phải tra phiên bản `exercise_versions.id`, không dựa vào đáp án do client tự báo.

### Hint 3 cấp đề xuất

1. **Gợi mở:** đặt câu hỏi xác định hướng suy nghĩ, chưa cho kết quả.
2. **Định hướng:** chia nhỏ thao tác/đếm, nhận diện lỗi.
3. **Trực quan:** minh họa trực tiếp hoặc hướng dẫn phần thao tác; vẫn để trẻ hoàn tất.

`exercise_hints` chứa **mẫu** theo một phiên bản bài tập; `hint_usages` lưu **bản chụp nội dung đã hiển thị** cho một `attempt` cụ thể. Với AI sinh hint, `hint_usages.exercise_hint_id` có thể `NULL`, `source='AI'`, nội dung được lưu ở `displayed_content` và metadata ở `ai_generations`.

Mỗi attempt chỉ có tối đa một hint ở mỗi cấp. Backend phải cấp theo thứ tự, quyết định khi nào tăng mức và kiểm tra tính đúng đắn/độ tuổi. Trigger đảm bảo `hint_count` khớp với log; cấm gợi ý trong assessment có `hints_allowed=false`.

### Ví dụ request/response cho API (đề xuất; không phải API đã triển khai)

```json
{
  "endpoint": "POST /api/attempts/123/hints/next",
  "context": {"exerciseVersionId": 5, "nextLevel": 2},
  "response": {
    "level": 2,
    "hintType": "AUDIO",
    "content": {"text": "Có ba quả ban đầu. Em đếm tiếp..."},
    "source": "EDITORIAL"
  }
}
```

```json
{
  "endpoint": "POST /api/attempts/123/submit",
  "body": {"answerData": {"addedCount": 2, "total": 5}},
  "response": {
    "isCorrect": true,
    "score": 1.0,
    "hintsUsed": 2,
    "masteryUpdated": true
  }
}
```

Các giá trị ID trong ví dụ là giả định. Không tin `isCorrect`, `score`, `hintsUsed` hay `masteryUpdated` từ client; backend tự tính bằng `answer_key`, log hint và chính sách Mastery.

## Cần làm khi bắt đầu lập trình backend

1. Tích hợp **authentication** thật (mật khẩu hash an toàn hoặc Supabase Auth); phân quyền STUDENT/TEACHER/ADMIN và RLS cho dữ liệu học sinh. Tránh lưu mật khẩu dạng plaintext.
2. Tạo API danh mục môn/chủ đề/bài; chỉ trả bài/học liệu đã xuất bản.
3. Cài **validator** riêng cho từng dạng bài, không trả `answer_key` cho trình duyệt trước khi học sinh nộp bài. **Điều quan trọng:** JSONB chỉ là nơi lưu dữ liệu; hãy dùng JSON Schema hoặc validator phía server để bảo đảm cấu trúc chính xác.
4. Dựng hint engine: chọn gợi ý chuẩn; nếu AI sinh thì kiểm tra an toàn/nội dung, lưu bản chụp gợi ý; không lộ đáp án ngay cấp 1.
5. Tính Mastery bằng nhiều bằng chứng độc lập, có xét số hint; thuật toán và ngưỡng là đề xuất cần kiểm chứng với giáo viên, **không phải quy định TT32**.
6. Video dùng `media_resources.storage_url`, `transcript` và phụ đề phù hợp; TTS lưu text đọc và mã ngôn ngữ trong component. Seed để video **placeholder** (không tự ý dùng video SGK có bản quyền).
7. Triển khai giới hạn ghi log hành vi hợp lý, thời gian lưu, bảo vệ thông tin trẻ em. Không ghi âm giọng nói mặc định nếu không cần thiết.

## Giới hạn đã biết

- `Lesson` vẫn được tổ chức trong `Topic` như v1; `Lesson ↔ Skill` dùng bảng N:N để nhiều bài có thể củng cố cùng kỹ năng.
- `LearningMaterial` và `Exercise` độc lập, tái sử dụng; không có `LessonSession`.
- `learning_outcomes` lấy nguyên yêu cầu TT32 theo Tài liệu 1; mã nội bộ và 59 kỹ năng là thiết kế dự án. SGK/SGV chỉ là nguồn tham khảo sư phạm.
- Chưa có backend, hệ thống sinh AI, thuật toán Mastery được kiểm định, nội dung video thật hoặc module game.
- Các trigger chỉ bảo vệ một số bất biến. Vẫn cần middleware xác thực/phân quyền; chưa có RLS chính sách riêng cho một nhà cung cấp xác thực cụ thể.
