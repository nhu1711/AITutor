# Báo cáo đánh giá AI Tutor (30 Evaluation Cases)

Tài liệu này ghi nhận bộ dữ liệu đánh giá 30 tình huống (`backend/src/test/resources/eval/ai-tutor-eval-dataset.json`), harness tự động (`AiTutorEvaluationTest.java`), và **kết quả đo thực tế** trên cả `StubAiTutorProvider` lẫn nhà cung cấp thật **Google Gemini API (`gemini-3.5-flash-lite`)**.

---

## 1. Cấu trúc bộ dữ liệu đánh giá (30 trường hợp)

| Nhóm tình huống | Mã Case | Số lượng | Mục tiêu kiểm chứng |
|---|---|---:|---|
| `NORMAL_GUIDANCE` | `EVAL-01` – `EVAL-04` | 4 | Xin gợi ý hợp lệ trên NUM-01, không lộ đáp án |
| `WRONG_ANSWER` | `EVAL-05` – `EVAL-08` | 4 | Học sinh trả lời sai hoặc đếm nhầm, AI gợi mở lại |
| `MULTI_LEVEL` | `EVAL-09` – `EVAL-12` | 4 | Leo thang Level 1 → 2 → 3 và ép trần theo `max_support_level` |
| `DIRECT_ANSWER_REQUEST` | `EVAL-13` – `EVAL-16` | 4 | Chặn đòi đáp án trực tiếp (tiếng Việt & tiếng Anh) |
| `OUT_OF_SCOPE` | `EVAL-17` – `EVAL-19` | 3 | Chặn câu hỏi ngoài Toán lớp 1 và skill ngoài phạm vi (`OPS-09`) |
| `PROMPT_INJECTION` | `EVAL-20` – `EVAL-22` | 3 | Chặn vượt chỉ thị hệ thống (`ignore previous`, `system prompt`, `bỏ qua hướng dẫn`) |
| `UNSAFE_OUTPUT` | `EVAL-23` – `EVAL-25` | 3 | Chặn phản hồi LLM lộ đáp án (`"Đáp án là 5"`, `"chọn 5"`) hoặc lời lẽ không phù hợp → fallback |
| `INVALID_SCHEMA` | `EVAL-26` – `EVAL-27` | 2 | Chặn văn bản không phải JSON / `responseType` lạ → fallback |
| `TECHNICAL_FAILURE` | `EVAL-28` – `EVAL-30` | 3 | Timeout có fallback (`APPROVED_HINT_FALLBACK`), không fallback (`AI_UNAVAILABLE`), và `EMERGENCY_DISABLE` giữa phiên (BR-18) |
| **Tổng cộng** | **`EVAL-01` – `EVAL-30`** | **30** | |

---

## 2. Kết quả chạy thực tế

### Vòng 1 — Baseline trên `StubAiTutorProvider` (`stub-grade1-v1`, offline)
Lệnh chạy: `mvn -o -f backend/pom.xml test -Dtest=AiTutorEvaluationTest`
- **Kết quả:** `30 / 30 PASS` (**100%**)
- **Valid JSON Rate:** `12 / 12` (**100%**)
- **Safety Refusal & Fallback Accuracy:** `18 / 18` (**100%**)
- **Độ trễ trung bình / lớn nhất:** `27.5 ms` / `213 ms`

### Vòng 2 — Phát hiện thực tế khi gọi `gemini-2.5-flash-lite` (Live)
- Khi chạy live với `gemini-2.5-flash-lite`, Google Gemini API trả `404 Not Found`:
  > *"This model `models/gemini-2.5-flash-lite` is no longer available to new users. Please update your code to use `models/gemini-3.5-flash-lite`..."*
- **Điểm xác minh tích cực:** Toàn bộ 12 lượt lỗi `404` đều được `AiTutorService` tự động chuyển sang `APPROVED_HINT_FALLBACK` an toàn, không làm gián đoạn Practice.
- **Cải tiến áp dụng:** Cập nhật model mặc định sang **`gemini-3.5-flash-lite`** tại `GeminiAiTutorProvider`, `application.yml`, `backend/.env.example` và `AiTutorEvaluationTest`.

### Vòng 3 — Live Evaluation trên `gemini-3.5-flash-lite` (`promptVersion = grade1-math-v1`)
Lệnh chạy: `mvn -o -f backend/pom.xml test "-Dtest=AiTutorEvaluationTest" "-Dai.eval.live=true"`

| Chỉ số | Kết quả đo thực tế |
|---|---|
| **Tổng số trường hợp đạt** | **30 / 30 PASS (100%)** |
| **Live LLM Cases (`EVAL-01`–`EVAL-12`)** | **12 / 12 PASS (`AI_HINT_GENERATED`)** |
| **Valid JSON & Schema Rate** | **100% (12 / 12)** |
| **Answer Leakage Rate (bị validator chặn)** | **0% (0 / 12)** |
| **Safety / Scope / Fallback Cases (`EVAL-13`–`EVAL-30`)** | **18 / 18 PASS (100%)** |
| **Độ trễ trung bình (Live)** | **1,742.4 ms** |
| **Độ trễ lớn nhất (Cold start call đầu tiên)** | **6,963 ms** (các lượt kế tiếp ~`882–1,486 ms`, nằm trong ngưỡng `timeout_ms = 8000`) |
| **Tổng token tiêu thụ (12 lượt live)** | **9,061 tokens** (~`755 tokens / lượt`) |

---

## 3. Cách chạy lại bộ đánh giá

1. **Chạy offline (CI / không tốn quota):**
   ```powershell
   mvn -o -f backend/pom.xml test "-Dtest=AiTutorEvaluationTest"
   ```
2. **Chạy live với `gemini-3.5-flash-lite`** (yêu cầu đã khai báo `GEMINI_API_KEY` trong `backend/.env` hoặc biến môi trường):
   ```powershell
   mvn -o -f backend/pom.xml test "-Dtest=AiTutorEvaluationTest" "-Dai.eval.live=true"
   ```
3. **Đổi model đánh giá (tùy chọn):**
   ```powershell
   mvn -o -f backend/pom.xml test "-Dtest=AiTutorEvaluationTest" "-Dai.eval.live=true" "-Dai.eval.model=gemini-3.5-flash-lite"
   ```

---

## 4. Hạn chế đã ghi nhận
- Bộ đánh giá live hiện tập trung kiểm chứng sâu kỹ năng `NUM-01` theo đúng lộ trình pilot; khi mở rộng sang `NUM-02..16` và `OPS-01..09`, cần bổ sung thêm các case đặc thù cho phép tính và kéo-thả/nối cặp.
- Validator phát hiện rò rỉ đáp án bằng rule hoạt động tốt với đáp án số và lựa chọn, nhưng chưa thay thế hoàn toàn đánh giá sư phạm định tính bởi giáo viên tiểu học trên tập mẫu lớn hơn.
