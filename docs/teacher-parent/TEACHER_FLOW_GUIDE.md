# Luồng hoạt động của Teacher và mối nối với Student / Parent

_18/12/2026, cập nhật 26/12/2026 · Viết từ code thật trên `feat/supabase-database` và bảng UC-10→UC-22 của Final Report. Từ 26/12, "mã lỗi theo kỹ năng" được thay bằng "câu đang sai" (mục 2.2, 2.4, 2.5). Dành cho Kha và cho AI trước khi sửa các trang Teacher._

---

## 1. Bức tranh tổng thể (một vòng đời)

```
Admin  ── duyệt tài khoản giáo viên, soạn & xuất bản Chương trình / Học liệu / Bài tập / Bộ đề
  │
Teacher ── tạo lớp ─► thêm học sinh (username) ─► giao bài (Luyện tập hoặc Đánh giá)
  │                                                    │
Student ◄──────────────── thấy ở "Bài được giao" ◄──────┘
  │   làm bài: mỗi câu được chấm tự động ngay (đúng/sai), có thể xin gợi ý / hỏi AI Tutor
  │   ├─ Luyện tập (PRACTICE): lưu lượt làm (đúng/sai, gợi ý); câu sai là "câu đang sai" cho đến khi em làm đúng lại
  │   └─ Đánh giá (ASSESSMENT): làm đủ bộ 5 câu (hoặc 11) → tính lại MASTERY của kỹ năng
  ▼
Teacher ── Báo cáo (tiến độ) ─► Hỗ trợ học sinh (câu đang sai) ─► Đề xuất ôn tập ─► duyệt → tạo bài luyện tập mới cho HS
  │
Parent  ── chỉ XEM: mastery, luyện tập/gợi ý/đánh giá, bài được giao của con (không sửa gì)
```

Mọi thứ Teacher thấy đều là **dữ liệu thật** do học sinh làm bài sinh ra. Teacher không tự nhập điểm. Hệ thống không có Lịch dạy, Điểm danh, Chấm tay hay Thông báo.

---

## 2. Trả lời từng câu hỏi của Kha

### 2.1. Teacher liên kết với Student như thế nào?
- Teacher tạo **lớp** (tên, khối lớp, năm học). Mỗi lớp có **mã lớp**.
- Teacher **thêm học sinh bằng tên đăng nhập (username)**. Học sinh phải đang hoạt động và đã xác minh email. Học sinh **không cần bấm chấp nhận**: thêm xong là em đó vào lớp.
- Bỏ học sinh khỏi lớp: **bị chặn nếu em còn bài được giao chưa xong**.
- Từ lúc vào lớp, mọi bài Teacher giao cho em sẽ hiện ở trang **"Bài được giao"** của Student. Dữ liệu làm bài của em (kể cả luyện tập tự do ngoài bài được giao) được dùng cho Báo cáo, Hỗ trợ học sinh và Đề xuất của lớp đó.
- Parent không đi qua Teacher. Parent liên kết với con bằng **mã một lần do chính học sinh tạo** (hết hạn sau 15 phút).

### 2.2. Tiêu chí chấm đúng/sai và "lỗi" là gì?
- **Chấm đúng/sai:** mỗi câu so sánh **chính xác** với đáp án đã duyệt, không có điểm từng phần. Ví dụ: điền số phải đúng số; nối cặp phải đúng **tất cả** cặp; sắp xếp phải đúng **toàn bộ** thứ tự; giá trị theo vị trí phải đúng cả chục lẫn đơn vị. Một câu chỉ có 1 điểm (đúng) hoặc 0 điểm (sai).
- **Có 12 dạng câu hỏi:**
  - Trắc nghiệm, Chạm để đếm, Kéo thả
  - Điền số, Nối, Phân loại, Sắp thứ tự, Chục–đơn vị
  - Hoạt động phép tính, Nói số, Viết số
  - Text
- **"Câu đang sai" (current error)** thay cho mã lỗi theo kỹ năng (đã bỏ từ 26/12, Kha và Như thống nhất). Với **mỗi câu hỏi**, hệ thống chỉ nhìn **lần làm hợp lệ gần nhất** của em (Luyện tập đã nộp, hoặc Đánh giá thuộc phiên đã hoàn tất). Nếu lần đó **sai** thì câu đó đang sai; lần sau làm **đúng** thì câu đó hết sai.
  - Ví dụ: lần 1 An sai câu 1, đúng câu 2 → chỉ câu 1 đang sai. Lần 2 An đúng câu 1, sai câu 2 → chỉ còn câu 2 đang sai, đề xuất đổi theo câu 2.
  - Không còn danh mục mã lỗi (`error_types`, `error_evidences`) trong luồng Teacher, không còn quy tắc "lặp từ 2 lần" (BR-08) và không còn `STABLE_PATTERN` / `POTENTIAL_DIFFICULTY`. Mọi dạng câu hỏi và mọi kỹ năng đều có "câu đang sai", không riêng NUM-01.
  - Nguồn dữ liệu: `GET /teacher/classes/{id}/current-errors` (mỗi dòng là một câu, kèm bài học, kỹ năng, lần làm gần nhất).

### 2.3. Có phải làm hết thì mới tính là "đã làm"?
- **Bài Luyện tập được giao:**
  - Em mở bài thì trạng thái chuyển sang **Đang làm** (`IN_PROGRESS`).
  - Bài chỉ thành **Đã xong** (`COMPLETED`) khi **mỗi bài tập trong bài giao đã được nộp ít nhất 1 lần**. **Nộp sai vẫn tính là đã làm**, không bắt phải đúng.
  - Làm được 3/5 bài tập thì trạng thái vẫn là Đang làm.
- **Bài Đánh giá được giao:**
  - Phải làm **trọn một phiên** (5 câu; NUM-02/03 dùng đề 11 câu). Hoàn tất phiên thì bài được tính Đã xong, đồng thời **mastery được tính lại**.
  - Mỗi bài đánh giá được giao chỉ làm **1 lần**.
- **Hạn nộp:** quá hạn thì em không mở hay nộp tiếp được nữa. Bài bị **Ngừng giao** thì em chỉ được nộp nốt lượt đang dở, và chỉ khi còn trong hạn.
- **Câu đang sai** lấy từ **từng lượt đã nộp** (`SUBMITTED`), **không cần làm xong cả bài**. Riêng lượt thuộc bài Đánh giá thì chỉ tính khi **phiên đánh giá đã hoàn tất**.

### 2.4. "Câu đang sai" hiện ở đâu?
Chỉ tính học sinh trong lớp đang chọn. Trang **Hỗ trợ học sinh** (`/teacher/errors`) có 2 góc nhìn trên cùng một dữ liệu:
1. **Theo bài học (UC-17):** mỗi thẻ là một bài học có em còn câu sai: số em cần giúp, % lớp, số câu đang sai, câu nhiều em cùng sai. "Xem nhóm" mở danh sách các em để **giao ôn tập cho cả nhóm**.
2. **Theo học sinh (UC-16):** mỗi thẻ là một em. Trang của em (`/teacher/errors/students/:id`) liệt kê **từng câu đang sai** (nhãn Kiểm tra/Luyện tập, mã câu, lần làm gần nhất). Bấm một câu để xem **em đã trả lời gì** và đáp án đúng.
- Mở trang là hệ thống tự cập nhật đề xuất từ bài làm mới nhất; nút "Cập nhật" làm lại khi cần.
- Hồ sơ học tập của em (`/teacher/students/:id/learning`) hiện **hai tín hiệu tách bạch cho từng kỹ năng**: "Mức thành thạo" (mục 2.7) và "Câu đang sai". Bấm một kỹ năng để xem lịch sử kiểm tra và luyện tập của kỹ năng đó.

### 2.5. Đề xuất ôn tập dựa trên cái gì?
- Đề xuất tự cập nhật khi giáo viên mở trang Hỗ trợ học sinh hoặc bấm **"Cập nhật"**. Hệ thống **không tự giao bài**.
- Với mỗi (giáo viên, lớp, học sinh, kỹ năng) có ít nhất một câu đang sai, hệ thống giữ **một đề xuất đang chờ** (`PENDING`). Khóa đề xuất gắn với lần làm sai gần nhất: khi em làm lại, đề xuất đang chờ được thay bằng đề xuất theo câu sai hiện tại; đề xuất đã duyệt hoặc đã bỏ qua thì không bị đổi.
- **Bài gợi ý** là **chính câu em đang sai** (bài tập đã duyệt đó), em làm lại đúng câu đã sai. Giáo viên có thể đổi sang bài khác cùng kỹ năng.
- **Phần giải thích** gồm: số câu đang sai, mức thành thạo hiện tại, lần làm gần nhất. Đây là yêu cầu NFR Explainability.
- **Giáo viên quyết định (BR-10):**
  - **Giao ôn tập** (chấp nhận): mỗi bài gợi ý khác nhau tạo một **bài luyện tập**; các em cùng bài gợi ý được gộp vào một bài.
  - **Đổi bài ôn rồi giao** (sửa): một bài do giáo viên chọn cho cả nhóm đã tick.
  - **Bỏ qua** (từ chối): không tạo bài.
  - Nếu bài sắp tạo **trùng** với bài vừa giao, hệ thống cảnh báo theo **BR-19**.
- Hệ quả: một em có mức thành thạo thấp nhưng **không còn câu sai** thì không có đề xuất; mức thành thạo chỉ đổi khi làm bài Đánh giá lại.

### 2.6. Kho học liệu là gì?
- Kho học liệu là **nội dung do Admin soạn và xuất bản**: Môn → Chủ đề → **Bài học** → **Học liệu** (văn bản, ảnh, video, âm thanh, tương tác) và **Bài tập / Bộ đề đánh giá** gắn với **kỹ năng**.
- Teacher chỉ được **xem**: tra cứu theo chủ đề, tìm kiếm, lọc, xem trước học liệu. Teacher **không tạo hay sửa học liệu**.
- Teacher dùng kho này để **chọn nội dung khi giao bài**. Hiện có khoảng 25 bài học đã xuất bản.

### 2.7. "NUM-01…", "OPS-01…" và các số 0–1 là gì?
- Đây là **mã kỹ năng** trong khung chương trình Toán lớp 1:
  - **NUM-01 → NUM-16** là nhóm **Số**:
    - NUM-01 Đếm đồ vật trong phạm vi 10, NUM-02 Đọc số 0–10, NUM-03 Viết/chọn số 0–10, NUM-04 Sắp thứ tự trong phạm vi 10
    - NUM-05→07 là đếm, đọc, viết trong phạm vi 20; NUM-08 Một nhóm mười; NUM-09 Số tròn chục; NUM-10 Chục và đơn vị
    - NUM-11→13 là đếm, đọc, viết trong phạm vi 100; NUM-14/15 So sánh trong phạm vi 10/100; NUM-16 Sắp xếp tối đa 4 số
  - **OPS-01 → OPS-09** là nhóm **Phép tính**: nhận biết tình huống gộp/bớt, liên hệ với phép tính, cộng/trừ bằng đồ vật, cộng/trừ nhẩm trong phạm vi 10, cộng/trừ với 0.
- Nếu ý anh là các **số từ 0 đến 1**: đó là **mastery score** = số câu đúng ÷ tổng số câu của **lần đánh giá gần nhất**. Ví dụ 4/5 = 0,8.
- **Mức Mastery** do từng kỹ năng có luật riêng (policy). Ví dụ:
  - NUM-04: đúng ≥ 4/5 và có ≥ 2 cách biểu diễn thì đạt `MASTERED` (Thành thạo); đúng ≥ 3 thì `NEARLY_MASTERED` (Gần thành thạo); còn lại là `DEVELOPING` (Đang phát triển).
  - NUM-01 còn đòi thêm ≥ 2 lần thao tác trực tiếp đúng.
  - Chưa làm đánh giá nào thì là `NOT_STARTED`.
- **Chỉ bài Đánh giá mới thay đổi Mastery. Luyện tập không thay đổi Mastery**: luyện tập chỉ ghi lượt làm, đúng/sai, gợi ý và câu đang sai.
- **Mức thành thạo của một kỹ năng = kết quả bài Đánh giá độc lập gần nhất của kỹ năng đó** ("lần gần nhất thắng", BR-09). Hồ sơ học sinh đặt cạnh nó tín hiệu thứ hai là **"Câu đang sai"** (lần làm gần nhất của từng câu, cả Luyện tập lẫn Đánh giá). Hai tín hiệu đo hai việc khác nhau nên không gộp thành một con số:
  - Thành thạo nhưng còn câu đang sai: em đạt kiểm tra trước đây, gần đây làm sai một câu → cô nên nhắc ôn.
  - Đang phát triển nhưng không còn câu sai: em đã sửa hết câu sai khi luyện, nhưng mức thành thạo chỉ đổi khi em làm lại bài Đánh giá.

---

## 3. Những điều nên hiểu thêm trước khi thiết kế

1. **Mastery luôn là "hiện tại".**
   - Lọc theo ngày chỉ lọc lượt làm và bài giao, còn Mastery vẫn là mức mới nhất.
   - Lịch sử Mastery chỉ có ở các mốc sau từng lần đánh giá (bảng snapshot).
   - Vì vậy giao diện phải ghi rõ "mức hiện tại".
2. **Luyện tập "có hỗ trợ" khác Đánh giá "độc lập".**
   - Luyện tập cho phép **gợi ý (hint)** và **hỏi AI Tutor**.
   - Số lần dùng AI được đếm riêng (`aiSupportUses`) nhưng **vẫn nằm trong tổng gợi ý**.
   - Đặc tả yêu cầu hiển thị tách 2 loại dữ liệu này (UC-14 bước 4).
3. **Hai loại bài giao (UC-12, UC-13).**
   - **Luyện tập:** chọn ≥ 1 bài tập, hạn không bắt buộc, sửa được sau khi giao.
   - **Đánh giá:** chọn bộ đề có sẵn hoặc tự ghép 5 câu cùng 1 kỹ năng. Hạn **bắt buộc**. Bộ đề giữ cố định phiên bản, nên Admin sửa bài sau đó cũng không làm đổi đề đã giao.
4. **Trạng thái bài giao:**
   - Bài: `PUBLISHED` (đang giao) và `CLOSED` (ngừng giao).
   - Từng em: `ASSIGNED` (chưa làm), `IN_PROGRESS` (đang làm), `COMPLETED` (đã xong).
5. **Hồ sơ học sinh (UC-15)** gồm: mastery từng kỹ năng, luyện tập + gợi ý + AI, kết quả đánh giá, câu đang sai, lọc được theo khoảng thời gian. Theo đặc tả, phải mở được hồ sơ **từ danh sách lớp** và **từ kết quả phân tích**. Hiện mở được từ Báo cáo, từ trang Học sinh và từ trang của từng em trong Hỗ trợ học sinh (nút "Hồ sơ học tập").
6. **Giáo viên chờ duyệt:** tài khoản giáo viên mới đăng ký ở trạng thái chờ, Admin phải duyệt. Trong lúc chờ, mọi trang Teacher chỉ hiện thông báo chờ duyệt.
7. **Ranh giới với phần của Như:**
   - Teacher **không đụng** trang Student/Admin.
   - Dữ liệu Teacher đọc do luồng Student của Như ghi ra: lượt làm, gợi ý, AI Tutor, phiên đánh giá.
   - Thiết kế lại giao diện Teacher **không thay đổi** luồng Student.

---

## 4. Bản đồ trang Teacher hiện tại (cho Codex)

| Route | Trang | UC | Nguồn API chính |
|---|---|---|---|
| `/teacher` | Tổng quan (bản mẫu thiết kế, giữ) | – | assignments, assignment status, current-errors |
| `/teacher/classes` | Lớp học | UC-10 | `GET/POST /teacher/classes`, `PUT /teacher/classes/{id}` |
| `/teacher/students` | Học sinh (danh sách lớp) | UC-10 | `/classes/{id}/students`, enroll/remove |
| `/teacher/students/:id/learning` | Hồ sơ học tập của em (tab Tổng quan, Lịch sử làm bài; `?skill=NUM-01` mở lịch sử một kỹ năng) | UC-15 | `/students/{id}/learning`, `/skills/{code}/history`, current-errors |
| `/teacher/assignments` | Bài tập + Giao bài | UC-12, 13 | `/classes/{id}/assignments`, `/assignments/{id}/students`, create/update/close |
| `/teacher/library` | Kho học liệu | UC-11 | `/classes/{id}/curriculum`, `/content`, material preview |
| `/teacher/reports` | Báo cáo lớp: tiến độ, kỹ năng thành thạo, thẻ từng em | UC-14 | `/classes/{id}/progress`, `/classes/{id}/skill-mastery`, current-errors |
| `/teacher/errors` | **Hỗ trợ học sinh** (thẻ bài học gom theo Chủ đề → nhóm học sinh kèm mức thành thạo → giao ôn tập cho nhóm) | UC-16, 17, 18 | `/classes/{id}/current-errors`, `/classes/{id}/recommendations`, `…/recommendations/review-batch` |
| `/teacher/errors/students/:id` | Hỗ trợ một em: "Nên ôn ngay" (mỗi câu sai một gợi ý, có ảnh bài ôn, đổi bài ôn bằng bộ chọn ảnh), "Câu đang sai" tách khối Kiểm tra / Luyện tập, xem em đã trả lời gì | UC-16, 18 | current-errors, recommendations, `/classes/{id}/students/{id}/attempts/{id}/review` |

`/teacher/recommendations` và `/teacher/analytics` chỉ còn là đường dẫn cũ, tự chuyển sang `/teacher/errors` và `/teacher/reports`.

**Gợi ý ôn tập (cập nhật 26/12):**
- Mỗi **câu đang sai** có đúng một gợi ý "Nên ôn ngay", **tính lúc đọc** từ lần làm gần nhất (không có endpoint `refresh`, không lưu gợi ý đang mở). Bảng `recommendations` chỉ lưu **quyết định của giáo viên** (giao / đổi bài / bỏ qua) với khóa `t{teacher}:c{lớp}:s{em}:q{bài}:a{lượt}`, nên không đổi schema.
- Bài ôn gợi ý: chính bài sai nếu là bài luyện tập giao được; nếu câu sai nằm trong bộ kiểm tra thì lấy bài luyện tập cùng tên, rồi cùng kỹ năng gần tên nhất. `GET …/recommendations` trả `suggestedExerciseId/Title` cho từng gợi ý.
- `POST …/recommendations/review-batch` nhận `items` (em + câu + lượt, có thể đổi `assignExerciseId`) và tạo một bài PRACTICE cho mỗi em. Bài này mang cờ `review` (có dòng `recommendations.assignment_id`), nên màn **Bài tập đã giao** có tab **Ôn tập** riêng và Parent thấy nhãn "Ôn tập".
- Màn **Giảng dạy → Bài tập đã giao** gom bài theo **Chủ đề** và cho biết bài học nào của chủ đề đã được giao Luyện tập / Kiểm tra (bài bị Ngừng giao không tính).
- Trang Báo cáo không cộng "bài đã giao" của cả lớp nữa mà đếm **số em nộp đủ bài được giao**.

**Code:**
- Khung và Tổng quan: `frontend/src/features/teacher/campus/`. CSS thiết kế V4 nằm trong `assets/*.scoped.css`, bọc dưới `.teacher-campus`. Phần cầu nối nằm ở `teacherCampus.css`.
- Lớp đang chọn dùng chung qua `TeacherClassContext` (`useTeacherCampus()`).
- Trang riêng theo phong cách Tổng quan: `TeacherSupportPage`, `TeacherSupportStudentPage`, `TeacherReportsPage`, `TeacherStudentProfilePage`, `TeacherSkillHistoryPage`. Lớp học, Học sinh, Bài tập và Kho học liệu vẫn nằm trong `TeacherCorePage` (prop `section`).
- Quy tắc "câu đang sai" nằm ở backend (`TeacherInsightsRepository`, CTE `LATEST_ANSWERS`); phía frontend chỉ nhóm lại để hiển thị (`campus/currentErrors.ts`, `campus/skillMastery.ts`).
- Gọi API qua `features/teacher/api/teacherApi.ts`, đã có Zod.

**Ràng buộc khi code tiếp:**
- Không sửa backend, DB, API.
- Không dùng dữ liệu giả.
- Không đụng Student/Admin và phần Student trong `components/layout/Layouts.tsx`.
- Giữ nguyên các xác nhận BR-19 (`confirmSimilarAssignment`), BR-10 (Giao ôn tập / Đổi bài ôn / Bỏ qua) và thông báo "Mastery hiện tại".
- Các class `.nav`, `.hero`, `.grid`, `.stack` trùng tên với CSS toàn cục `styles/index.css`. Khi dùng phải đặt trong `.teacher-campus`.

---

## 5. Làm rõ thêm (18/12) và đánh giá tính hợp lý

### Còn "mã lỗi" nữa không?
- **Không còn trong luồng Teacher** (Kha và Như thống nhất 26/12). Không cần danh mục loại lỗi, không cần bộ chấm nhận ra kiểu sai, không cần luật "lặp từ 2 lần": chỉ cần biết **câu nào, lần làm gần nhất, đúng hay sai**.
- Vì vậy mọi dạng câu hỏi và mọi kỹ năng đều có "câu đang sai", không riêng NUM-01.
- Báo cáo (Final Report), UC-16/17/27 và các sơ đồ vẫn còn mô tả mã lỗi, BR-08. Đó là tài liệu chung của nhóm, **chưa sửa theo mô hình mới**.
- Phía Như: link "Error Taxonomy" đã bị ẩn khỏi menu Admin, nhưng trang `/admin/errors`, API và các bảng `error_types`, `error_evidences` **vẫn còn** trên nhánh (bộ chấm vẫn ghi `error_evidences`). Teacher không còn đọc các bảng này để tính câu đang sai.

### Đề xuất có phải là bài mẫu cho từng câu sai?
- **Có.** Bài gợi ý là **chính bài tập em đang sai**, nên em làm lại đúng câu đó, không còn là "bài đầu tiên của kỹ năng".
- Nhiều em sai cùng một câu thì gộp thành **một bài ôn**. Em sai câu khác thì có bài riêng.
- Giáo viên được đổi sang bài khác cùng kỹ năng (Đổi bài ôn rồi giao).

### Học liệu là gì, Kho học liệu dùng thế nào?
- **Học liệu** (learning material) là **nội dung để học**, không chấm điểm: văn bản, ảnh, video, âm thanh, tương tác, gắn vào **bài học**.
- **Bài tập** là nội dung **có chấm** đúng/sai.
- Cả hai đều do Admin soạn và xuất bản.
- Chương trình của lớp đi **tự động theo khối lớp**. Học sinh tự học mọi bài học đã xuất bản ở mục "Học bài", không cần giáo viên "đưa vào lớp".
- Giáo viên dùng Kho học liệu để **xem trước** và **chọn bài tập hoặc bộ đề để giao**. **Không giao được học liệu hay bài học**: API chỉ nhận bài tập (Luyện tập) hoặc bộ đề (Đánh giá).

### Đánh giá logic
- **Hợp lý:**
  - Chấm chính xác, không có điểm từng phần, phù hợp lớp 1.
  - "Câu đang sai" tính ngay từ lần làm gần nhất, không chờ lặp lại: em sửa được câu nào thì câu đó biến mất khỏi danh sách và đề xuất đổi theo.
  - Mọi dạng câu và mọi kỹ năng đều có phân tích, không phụ thuộc bộ chấm riêng của từng dạng câu.
  - Giáo viên quyết định cuối cùng (BR-10); hệ thống không tự giao bài.
  - Mastery chỉ tính từ bài đánh giá độc lập, nên tách được bằng chứng "có hỗ trợ" với "độc lập".
  - Luyện tập tự do cũng được tính vào "câu đang sai".
- **Còn cần nói rõ khi trình bày:**
  1. Một lần sai đơn lẻ cũng hiện ngay là "câu đang sai" (không còn ngưỡng ≥ 2 lượt). Đổi lại, câu hết sai ngay khi em làm đúng lại, nên danh sách luôn phản ánh tình trạng hiện tại.
  2. Mức thành thạo có thể **trễ**: em đã sửa hết câu sai khi luyện nhưng vẫn "Đang phát triển" cho đến lần Đánh giá kế tiếp (luyện tập không đổi Mastery, BR-09).
  3. Em có Mastery thấp nhưng chưa từng sai câu nào (hoặc đã sửa hết) thì không có đề xuất. Giáo viên vẫn thấy mức thành thạo ở hồ sơ để tự quyết định giao Đánh giá lại.
  4. Luyện tập nộp sai vẫn tính "Đã xong". Hợp lý nếu hiểu là "đã làm", nên giao diện luôn kèm số câu đúng.
  5. Em luyện nhiều mà chưa làm đánh giá thì vẫn hiện "Chưa bắt đầu", nên giao diện cần giải thích.
  6. Báo cáo, UC-16/17/27 và sơ đồ chưa cập nhật mô hình mới (xem "Còn mã lỗi nữa không?").
- **Hướng mở rộng (ngoài phạm vi demo):**
  - Cho đề xuất sinh ra cả từ Mastery thấp (gợi ý Đánh giá lại).
  - Gom các câu sai cùng khái niệm để đề xuất một bài ôn chung thay vì từng câu.
