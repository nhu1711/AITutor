# Luồng hoạt động của Teacher và mối nối với Student / Parent

_18/12/2026 · Viết từ code thật trên `feat/teacher-parent-ui` (backend giống `feat/supabase-database`) và bảng UC-10→UC-22 của Final Report. Dành cho Kha và cho Codex trước khi thiết kế lại các trang Teacher._

---

## 1. Bức tranh tổng thể (một vòng đời)

```
Admin  ── duyệt tài khoản giáo viên, soạn & xuất bản Chương trình / Học liệu / Bài tập / Bộ đề
  │
Teacher ── tạo lớp ─► thêm học sinh (username) ─► giao bài (Luyện tập hoặc Đánh giá)
  │                                                    │
Student ◄──────────────── thấy ở "Bài được giao" ◄──────┘
  │   làm bài: mỗi câu được chấm tự động ngay (đúng/sai), có thể xin gợi ý / hỏi AI Tutor
  │   ├─ Luyện tập (PRACTICE): lưu lượt làm, nếu sai và có mã lỗi → ghi "bằng chứng lỗi"
  │   └─ Đánh giá (ASSESSMENT): làm đủ bộ 5 câu (hoặc 11) → tính lại MASTERY của kỹ năng
  ▼
Teacher ── Báo cáo (tiến độ) ─► Phân tích lỗi ─► Đề xuất ôn tập ─► duyệt → tạo bài luyện tập mới cho HS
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
- Từ lúc vào lớp, mọi bài Teacher giao cho em sẽ hiện ở trang **"Bài được giao"** của Student. Dữ liệu làm bài của em (kể cả luyện tập tự do ngoài bài được giao) được dùng cho Báo cáo, Phân tích lỗi và Đề xuất của lớp đó.
- Parent không đi qua Teacher. Parent liên kết với con bằng **mã một lần do chính học sinh tạo** (hết hạn sau 15 phút).

### 2.2. Tiêu chí chấm đúng/sai và "lỗi" là gì?
- **Chấm đúng/sai:** mỗi câu so sánh **chính xác** với đáp án đã duyệt, không có điểm từng phần. Ví dụ: điền số phải đúng số; nối cặp phải đúng **tất cả** cặp; sắp xếp phải đúng **toàn bộ** thứ tự; giá trị theo vị trí phải đúng cả chục lẫn đơn vị. Một câu chỉ có 1 điểm (đúng) hoặc 0 điểm (sai).
- **Có 12 dạng câu hỏi:**
  - Trắc nghiệm, Chạm để đếm, Kéo thả
  - Điền số, Nối, Phân loại, Sắp thứ tự, Chục–đơn vị
  - Hoạt động phép tính, Nói số, Viết số
  - Text
- **"Bằng chứng lỗi" (error evidence)** chỉ được ghi khi câu trả lời **sai** và bộ chấm nhận ra được **kiểu sai quan sát được**. Hiện hệ thống chỉ có **3 mã lỗi**, và cả 3 đều thuộc kỹ năng **NUM-01 (đếm đồ vật)**:
  - `OBJECT_SELECTION_INCOMPLETE`: chưa chạm đủ số đồ vật.
  - `QUANTITY_CHOICE_MISMATCH`: số em chọn khác với số đồ vật em đã chạm.
  - `TARGET_COUNT_MISMATCH`: số đồ vật trong khay khác với số yêu cầu.
- **⚠ Điểm quan trọng:** các dạng câu mới (Điền số, Nối, Sắp thứ tự, Phép tính, …) **chấm đúng/sai nhưng không ghi mã lỗi**. Vì vậy hiện tại **Phân tích lỗi và Đề xuất chỉ có dữ liệu ở NUM-01**. Học sinh sai nhiều ở các kỹ năng khác thì vẫn hiện trong Báo cáo (độ chính xác, mastery), nhưng không hiện trong Phân tích lỗi. Muốn mở rộng thì cần **thêm mã lỗi ở backend** (việc của Capstone, không phải việc giao diện).
- Mã lỗi chỉ mô tả **điều quan sát được**, không phải chẩn đoán vì sao em sai. Code ghi rõ điều này.

### 2.3. Có phải làm hết thì mới tính là "đã làm"?
- **Bài Luyện tập được giao:**
  - Em mở bài thì trạng thái chuyển sang **Đang làm** (`IN_PROGRESS`).
  - Bài chỉ thành **Đã xong** (`COMPLETED`) khi **mỗi bài tập trong bài giao đã được nộp ít nhất 1 lần**. **Nộp sai vẫn tính là đã làm**, không bắt phải đúng.
  - Làm được 3/5 bài tập thì trạng thái vẫn là Đang làm.
- **Bài Đánh giá được giao:**
  - Phải làm **trọn một phiên** (5 câu; NUM-02/03 dùng đề 11 câu). Hoàn tất phiên thì bài được tính Đã xong, đồng thời **mastery được tính lại**.
  - Mỗi bài đánh giá được giao chỉ làm **1 lần**.
- **Hạn nộp:** quá hạn thì em không mở hay nộp tiếp được nữa. Bài bị **Ngừng giao** thì em chỉ được nộp nốt lượt đang dở, và chỉ khi còn trong hạn.
- **Phân tích lỗi** lấy từ **từng lượt đã nộp** (`SUBMITTED`), **không cần làm xong cả bài**. Riêng lượt thuộc bài Đánh giá thì chỉ tính khi **phiên đánh giá đã hoàn tất**.

### 2.4. Phân tích lỗi lấy từ đâu?
Có 2 góc nhìn, cùng dựa trên bằng chứng lỗi ở mục 2.2, chỉ tính học sinh trong lớp đang chọn.
1. **Nhóm lỗi thường gặp (UC-16):**
   - Gom theo **kỹ năng + mã lỗi**: bao nhiêu lần ghi nhận, bao nhiêu em mắc.
   - Bấm vào từng em để xem đến từng lượt làm: bài nào, phiên bản bài, thời điểm, luyện tập hay đánh giá.
   - **Quy tắc BR-08:** một lỗi chỉ coi là **lặp lại** khi cùng mã lỗi xuất hiện ở **ít nhất 2 lượt làm khác nhau**. Một lần sai đơn lẻ không chứng minh em gặp khó khăn.
2. **Nhóm học sinh theo khó khăn (UC-17):**
   - Gom theo **bài học + mã lỗi**, có 2 trạng thái:
     - `STABLE_PATTERN`: lỗi ổn định, gặp ở ≥ 2 lượt và ≥ 2 kỹ năng liên quan.
     - `POTENTIAL_DIFFICULTY`: mới có dấu hiệu.
   - Danh sách các em trong từng nhóm được dùng để **giao bài nhanh cho cả nhóm**.

### 2.5. Đề xuất ôn tập dựa trên cái gì?
- Đề xuất chỉ được tạo khi giáo viên bấm **"Cập nhật từ dữ liệu thật"**, hệ thống không tự chạy.
- Hệ thống xét từng cặp **(học sinh, kỹ năng của khối lớp)**. Một đề xuất loại **REVIEW** được tạo khi đủ **cả hai** điều kiện:
  1. Em có **một mã lỗi lặp lại ở ≥ 2 lượt làm khác nhau** trong kỹ năng đó (BR-08). Lấy mã lỗi xuất hiện nhiều nhất.
  2. **Mastery** của em ở kỹ năng đó **chưa đạt MASTERED**.
- **Bài gợi ý** là bài tập đã duyệt đầu tiên của kỹ năng đó, nằm trong một bài học đã xuất bản. Giáo viên được chọn bài khác cùng kỹ năng.
- **Phần giải thích** gồm: lý do, số lượt có lỗi, mức mastery hiện tại, lần quan sát gần nhất. Đây là yêu cầu NFR Explainability.
- **Giáo viên quyết định (BR-10):**
  - **Duyệt:** tạo một **bài luyện tập** cho em, có thể đặt hạn.
  - **Sửa rồi giao:** đổi bài tập hoặc tiêu đề rồi tạo bài luyện tập.
  - **Từ chối:** không tạo bài.
  - Có thể duyệt **theo nhóm**: nhiều đề xuất cùng kỹ năng thì gộp thành một bài cho nhiều em.
  - Nếu bài sắp tạo **trùng** với bài vừa giao, hệ thống cảnh báo theo **BR-19**.
- Hệ quả của mục 2.2: hiện **chỉ NUM-01 sinh được đề xuất**.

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
- **Chỉ bài Đánh giá mới thay đổi Mastery. Luyện tập không thay đổi Mastery**: luyện tập chỉ ghi lượt làm, đúng/sai, gợi ý và lỗi.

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
5. **Hồ sơ học sinh (UC-15)** gồm: mastery từng kỹ năng, luyện tập + gợi ý + AI, kết quả đánh giá, lỗi đã ghi nhận, lọc được theo khoảng thời gian. Theo đặc tả, phải mở được hồ sơ **từ danh sách lớp** và **từ kết quả phân tích**. Hiện mới mở được từ Báo cáo.
6. **Giáo viên chờ duyệt:** tài khoản giáo viên mới đăng ký ở trạng thái chờ, Admin phải duyệt. Trong lúc chờ, mọi trang Teacher chỉ hiện thông báo chờ duyệt.
7. **Ranh giới với phần của Như:**
   - Teacher **không đụng** trang Student/Admin.
   - Dữ liệu Teacher đọc do luồng Student của Như ghi ra: lượt làm, gợi ý, AI Tutor, phiên đánh giá.
   - Thiết kế lại giao diện Teacher **không thay đổi** luồng Student.

---

## 4. Bản đồ trang Teacher hiện tại (cho Codex)

| Route | Trang | UC | Nguồn API chính |
|---|---|---|---|
| `/teacher` | Tổng quan (đã ổn, giữ) | – | assignments, recommendations, difficulty-groups, progress |
| `/teacher/classes` | Lớp học | UC-10 | `GET/POST/PATCH /teacher/classes` |
| `/teacher/students` | Học sinh (danh sách lớp) | UC-10 | `/classes/{id}/students`, enroll/remove |
| `/teacher/assignments` | Bài tập + Giao bài | UC-12, 13 | `/classes/{id}/assignments`, `/assignments/{id}/students`, create/update/close |
| `/teacher/library` | Kho học liệu | UC-11 | `/classes/{id}/curriculum`, `/content`, material preview |
| `/teacher/reports` | Báo cáo tiến độ + hồ sơ HS | UC-14, 15 | `/classes/{id}/progress`, `/students/{id}/learning`, `/skills/{code}/history` |
| `/teacher/errors` | Phân tích lỗi | UC-16, 17 | `/evidence-groups`, `/difficulty-groups`, evidence occurrences |
| `/teacher/recommendations` | Đề xuất ôn tập | UC-18 | `/recommendations`, refresh, review, review-batch |

**Code:**
- Khung và Tổng quan: `frontend/src/features/teacher/campus/`. CSS thiết kế V4 nằm trong `assets/*.scoped.css`, bọc dưới `.teacher-campus`. Phần cầu nối nằm ở `teacherCampus.css`.
- Lớp đang chọn dùng chung qua `TeacherClassContext` (`useTeacherCampus()`).
- Các trang còn lại hiện vẫn tái dùng `TeacherCorePage` / `TeacherAnalyticsPage` với prop `section`. Đây là chỗ "còn xấu", nên tách thành trang riêng theo phong cách Tổng quan.
- Gọi API qua `features/teacher/api/teacherApi.ts`, đã có Zod.

**Ràng buộc khi code tiếp:**
- Không sửa backend, DB, API.
- Không dùng dữ liệu giả.
- Không đụng Student/Admin và phần Student trong `components/layout/Layouts.tsx`.
- Giữ nguyên các xác nhận BR-19 (`confirmSimilarAssignment`), BR-10 (Duyệt/Sửa/Từ chối) và thông báo "Mastery hiện tại".
- Các class `.nav`, `.hero`, `.grid`, `.stack` trùng tên với CSS toàn cục `styles/index.css`. Khi dùng phải đặt trong `.teacher-campus`.

---

## 5. Làm rõ thêm (18/12) và đánh giá tính hợp lý

### Mã lỗi từ đâu ra?
- **Danh mục lỗi** (`error_types`) do Admin quản lý ở `/admin/errors` (UC-27, phần của Như). Mỗi loại lỗi có thể ánh xạ tới một hay nhiều kỹ năng.
- **Bằng chứng lỗi** (`error_evidences`) thì do **bộ chấm tự ghi** khi học sinh làm sai. Hiện chỉ bộ chấm của 3 dạng câu cũ (Trắc nghiệm, Chạm để đếm, Kéo thả, đều thuộc NUM-01) là biết nhận ra kiểu sai, và nhận ra đúng 3 mã viết sẵn trong code (`Num01Evidence`). Các dạng câu mới thì luôn trả danh sách lỗi rỗng.
- Hệ quả: Admin tạo thêm loại lỗi mới thì vẫn **không bao giờ có bằng chứng**, vì không có quy tắc nào nối câu trả lời sai với loại lỗi đó.

### Đề xuất có phải là bài mẫu cho từng mã lỗi?
- **Không.** Bài gợi ý là **bài tập đã duyệt có id nhỏ nhất** của kỹ năng đó, nằm trong bài học đã xuất bản.
- Bài gợi ý giống nhau với mọi mã lỗi và mọi học sinh. Nó có thể trùng chính bài em vừa làm sai.
- Giáo viên được đổi sang bài khác cùng kỹ năng (Sửa rồi giao).

### Học liệu là gì, Kho học liệu dùng thế nào?
- **Học liệu** (learning material) là **nội dung để học**, không chấm điểm: văn bản, ảnh, video, âm thanh, tương tác, gắn vào **bài học**.
- **Bài tập** là nội dung **có chấm** đúng/sai.
- Cả hai đều do Admin soạn và xuất bản.
- Chương trình của lớp đi **tự động theo khối lớp**. Học sinh tự học mọi bài học đã xuất bản ở mục "Học bài", không cần giáo viên "đưa vào lớp".
- Giáo viên dùng Kho học liệu để **xem trước** và **chọn bài tập hoặc bộ đề để giao**. **Không giao được học liệu hay bài học**: API chỉ nhận bài tập (Luyện tập) hoặc bộ đề (Đánh giá).

### Đánh giá logic
- **Hợp lý:**
  - Chấm chính xác, không có điểm từng phần, phù hợp lớp 1.
  - Ngưỡng ≥ 2 lượt để coi là lỗi lặp lại (BR-08).
  - Giáo viên quyết định cuối cùng (BR-10).
  - Mastery chỉ tính từ bài đánh giá độc lập, nên tách được bằng chứng "có hỗ trợ" với "độc lập".
  - Luyện tập tự do cũng được tính vào phân tích.
- **Chưa hợp lý hoặc cần nói rõ:**
  1. Phát hiện lỗi chỉ có ở NUM-01, nên Phân tích lỗi và Đề xuất gần như trống ở các kỹ năng khác. Danh mục lỗi của Admin cũng chưa có tác dụng với dạng câu mới.
  2. Đề xuất chỉ sinh ra khi có mã lỗi. Một em có Mastery "Đang phát triển" sau bài đánh giá nhưng không có mã lỗi thì **không bao giờ** được đề xuất ôn tập.
  3. Bài gợi ý chọn theo id nhỏ nhất, không theo mã lỗi hay độ khó.
  4. Luyện tập nộp sai vẫn tính "Đã xong". Hợp lý nếu hiểu là "đã làm", nhưng giao diện nên luôn kèm số câu đúng.
  5. Luyện tập không đổi Mastery. Em luyện nhiều mà chưa làm đánh giá thì vẫn hiện "Chưa bắt đầu", nên giao diện cần giải thích.
- **Hướng sửa (backend, Capstone):**
  - Gắn mã lỗi vào các phương án sai trong đáp án của bài tập (distractor → error code) cho các dạng câu mới.
  - Cho đề xuất sinh ra cả từ Mastery thấp.
  - Chọn bài gợi ý theo mã lỗi hoặc bài em chưa làm.
