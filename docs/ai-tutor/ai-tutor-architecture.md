# Kiến trúc AI Tutor (UC-07 & UC-28)

Tài liệu mô tả kiến trúc tổng thể cho hai use case **UC-07 (Tương tác với AI Tutor – Học sinh)** và **UC-28 (Quản lý cấu hình & chính sách AI Tutor – Quản trị)** trong hệ thống AI Tutor (Toán lớp 1).

---

## 1. Luồng xử lý End-to-End (Data Flow)

```mermaid
flowchart LR
  UI["Student Practice UI\n(AiTutorPanel)"] --> API["AiTutorController\n/api/v1/learning/practice/runs/{runId}/ai-tutor"]
  API --> AUTH["Student Auth &\nAttempt Ownership"]
  AUTH --> CFG["AdminAiTutorConfigService\n(Active Version + BR-18)"]
  CFG --> CTX["AiTutorRepository\n(Structured DB Context)"]
  CTX --> STRAT["TutoringStrategyEngine\n(Level 1-3 & Strategy)"]
  STRAT --> PROMPT["AiPromptBuilder\n(grade1-math-v1)"]
  PROMPT --> PROV["AiTutorProvider\n(Stub / Gemini 2.5 Flash-Lite)"]
  PROV --> EMERG["BR-18 Post-Call\nEmergency Check"]
  EMERG --> VAL["AiResponseValidator\n(JSON + Safety + Answer Leakage)"]
  VAL -->|Valid| SAVE["AiTutorRepository\n(ai_tutor_interactions +\nhint_usages source='AI')"]
  VAL -->|Invalid / Error| FB["Approved Editorial Hint\nFallback / AI_UNAVAILABLE"]
  SAVE --> UI
  FB --> UI
```

---

## 2. Các thành phần Backend chính

### Phân hệ UC-28 (`com.aitutor.modules.admin`)
- `AdminAiTutorConfigController` (`/api/v1/admin/ai-tutor-config`): Cổng REST quản trị cấu hình, bảo vệ bởi phiên Admin MFA.
- `AdminAiTutorConfigService`: Quản lý tạo phiên bản mới, optimistic concurrency (`expectedVersion`), `NORMAL_DISABLE` vs `EMERGENCY_DISABLE`, khôi phục mặc định và ghi `audit_logs`.
- `AdminAiTutorConfigRepository`: Đọc/ghi `ai_tutor_config_versions` và bảng con trỏ nguyên tử `ai_tutor_active_config`.

### Phân hệ UC-07 (`com.aitutor.modules.aitutor`)
- `AiTutorController` (`/api/v1/learning/practice/runs/{runId}/ai-tutor`): Cổng REST cho học sinh trong Practice Mode.
- `AiTutorService`: Điều phối toàn bộ chu trình kiểm tra quyền, phạm vi, input guard, chiến lược, gọi provider, hậu kiểm BR-18, output validation, fallback và lưu lịch sử.
- `TutoringStrategyEngine`: Quyết định mức hỗ trợ (`supportLevel` 1–3) và chiến lược sư phạm (`DIAGNOSTIC_QUESTION`, `GUIDING_QUESTION`, `FOCUSED_HINT`, `STEP_BY_STEP_SCAFFOLDING`, `CONCEPTUAL_EXPLANATION`) hoàn toàn ở backend — không cho LLM tự leo thang.
- `AiPromptBuilder`: Nạp prompt có phiên bản từ `backend/src/main/resources/prompts/ai-tutor-grade1-v1.txt`, ghép ngữ cảnh công khai từ PostgreSQL (chưa cần RAG) và bọc tin nhắn học sinh trong thẻ `<student_message>` để chống override chỉ thị hệ thống.
- `AiTutorProvider`: Interface độc lập nhà cung cấp với 2 bản cài đặt:
  - `StubAiTutorProvider` (`app.ai.provider=stub`, mặc định cho dev/CI).
  - `GeminiAiTutorProvider` (`app.ai.provider=gemini`, mặc định model `gemini-3.5-flash-lite`, dùng Spring `RestClient` + Native Structured Output `responseMimeType: application/json` + `responseSchema`).
- `AiResponseValidator`: Kiểm tra đầu vào (độ dài, prompt injection, ngoài phạm vi, đòi đáp án trực tiếp) và hậu kiểm đầu ra (JSON hợp lệ, `responseType`, ép `supportLevel`, độ dài `message <= 280`, từ khóa không phù hợp, và đối chiếu rò rỉ đáp án bằng `answer_key` nội bộ phía backend).

---

## 3. Lựa chọn Model & Nhà cung cấp AI

| Tiêu chí | Quyết định: `gemini-3.5-flash-lite` |
|---|---|
| **Tiếng Việt lớp 1** | Tự nhiên, ngắn gọn, dễ định hướng giọng điệu thân thiện trẻ 6–7 tuổi. |
| **Toán lớp 1** | Xử lý tốt các bài đếm, so sánh, cộng trừ trong phạm vi 100 khi đi kèm structured context. |
| **Structured Output** | Hỗ trợ native `responseMimeType: "application/json"` + `responseSchema`, giảm lỗi parse JSON. |
| **Độ trễ & Chi phí** | Độ trễ thấp (phù hợp trẻ nhỏ không chờ lâu), chi phí rất thấp và dễ kiểm soát trong phạm vi đồ án. |
| **Khả năng thay thế** | Tách sau interface `AiTutorProvider`, có thể đổi model qua `APP_AI_GEMINI_MODEL` hoặc thay provider mà không sửa nghiệp vụ. |

---

## 4. Schema Database (`V25__add_ai_tutor_config_and_sessions.sql`)

- `aitutor.ai_tutor_config_versions`: Lịch sử cấu hình bất biến theo `version_number`.
- `aitutor.ai_tutor_active_config`: Con trỏ 1 dòng duy nhất (`singleton_key = TRUE`) giữ `active_version_id` và cờ `emergency_disabled` (đọc trực tiếp từ DB, không cache cũ).
- `aitutor.ai_tutor_sessions`: Mỗi Practice Attempt có tối đa 1 phiên AI Tutor (`UNIQUE(attempt_id)`), gắn `config_version_id`, `current_support_level`, `turn_count`.
- `aitutor.ai_tutor_interactions`: Lưu từng lượt tương tác (`STUDENT`, `AI_TUTOR`, `SYSTEM`), `outcome`, `prompt_version`, `config_version_id`, `provider_model`, `latency_ms`, `token_usage` (không lưu raw prompt hay API key).
- Đồng bộ `aitutor.hint_usages`: Ghi `source = 'AI'` (hoặc `'EDITORIAL'` khi fallback) với `ON CONFLICT (attempt_id, level) DO NOTHING` để `attempts.hint_count` phản ánh đúng mức hỗ trợ theo BR-05/BR-09 mà không can thiệp Mastery hay Assessment.
