# Bảo mật & Quyền riêng tư AI Tutor (UC-07 & UC-28)

## 1. Quản lý Secret & API Key
- `GEMINI_API_KEY` chỉ được cấu hình tại backend qua biến môi trường hoặc `backend/.env` (đã nằm trong `.gitignore`), tuyệt đối không hardcode, không lưu database và không đưa sang React frontend.
- Frontend không bao giờ gọi trực tiếp API của nhà cung cấp LLM; mọi yêu cầu đi qua backend `/api/v1/learning/practice/runs/{runId}/ai-tutor/**`.

## 2. Phân quyền & Cách ly ngữ cảnh
- **Student (UC-07):** Backend xác thực phiên `STUDENT` qua `curriculum.student(session)` và truy vấn `attempts` với điều kiện `a.id = ? AND a.student_id = ?`. Học sinh không thể truyền `studentId` hay ngữ cảnh bài tập từ client.
- **Admin (UC-28):** Bắt buộc phiên Admin đã xác thực MFA (`auth.mfaUser(session)` + `repo.activeAdmin(actorId)`).
- **Bảo vệ Assessment (BR-06):** `AiTutorService` từ chối mọi `attempt` có `context <> 'PRACTICE'` hoặc `assessment_id IS NOT NULL`, đồng thời UI không gắn `AiTutorPanel` vào `AssessmentPage`.

## 3. Defense-in-Depth chống Prompt Injection & Lộ đáp án
- **Cô lập dữ liệu không tin cậy:** Tin nhắn của học sinh được kiểm tra độ dài, từ khóa prompt injection, từ khóa ngoài phạm vi và yêu cầu đòi đáp án trực tiếp ở backend trước khi gọi LLM; khi đưa vào prompt được bọc trong `<student_message>...</student_message>`.
- **Không gửi `answer_key` cho LLM:** `AiPromptBuilder` chỉ đọc `question_data` công khai.
- **Kiểm tra rò rỉ đáp án bằng code:** `AiResponseValidator` sử dụng `answer_key` nội bộ phía backend để kiểm tra phản hồi LLM ở Level 1–2. Nếu phát hiện mẫu tiết lộ đáp án (ví dụ *"đáp án là 5"*, *"chọn 5"*, *"kết quả là..."*) hoặc từ ngữ không phù hợp trẻ em, phản hồi bị loại bỏ và chuyển sang `APPROVED_HINT_FALLBACK` (gợi ý biên tập đã duyệt).
- **Giới hạn khẳng định:** Validator bằng rule giúp giảm thiểu rủi ro theo nguyên tắc phòng thủ nhiều lớp nhưng không khẳng định phát hiện 100% mọi biến thể ngôn ngữ; vì vậy hệ thống kết hợp giới hạn lượt hỏi, phạm vi kỹ năng, Structured Output và cơ chế `EMERGENCY_DISABLE`.

## 4. Quyền riêng tư dữ liệu trẻ em & Logging an toàn
- Không gửi `username`, `email`, `full_name` hay hồ sơ học tập toàn diện của trẻ sang LLM.
- Log quan sát (`SLF4J`) chỉ ghi: `requestId`, `configVersion`, `promptVersion`, `model`, `latencyMs`, `outcome`. Không log API key, không log raw prompt và không log PII trẻ em.
- Dữ liệu tương tác gắn `ON DELETE CASCADE` theo `attempts(id)` để đảm bảo nhất quán vòng đời dữ liệu khi áp dụng chính sách lưu giữ/xóa sau này.
