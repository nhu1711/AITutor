# Quản lý cấu hình & Chính sách AI Tutor (UC-28 · BR-18)

## 1. Cấu hình mặc định an toàn (V25 seed)
Khi hệ thống khởi tạo lần đầu, phiên bản `v1` được seed tự động với các giới hạn an toàn:
- `enabled = FALSE` (`disable_mode = 'NORMAL_DISABLE'`) — AI mặc định tắt cho tới khi Admin chủ động bật.
- `allowed_grade_ids = [Grade 1]`, `allowed_topic_ids = []` (mọi chủ đề thuộc lớp đã chọn), `allowed_skill_codes = ["NUM-01"]`.
- `max_support_level = 3` (Level 1: Câu hỏi gợi mở, Level 2: Gợi ý tập trung, Level 3: Hướng dẫn từng bước).
- `max_turns_per_attempt = 6`, `max_student_message_chars = 300`, `timeout_ms = 8000`.
- `allow_approved_hint_fallback = TRUE`.

## 2. Cơ chế Versioning & Chống ghi đè đồng thời
- Mọi thao tác lưu (`PUT /`), khôi phục mặc định (`POST /restore-defaults`) hoặc tắt khẩn cấp (`POST /emergency-disable`) đều **không sửa đè bản ghi lịch sử** mà tạo dòng mới trong `ai_tutor_config_versions` với `version_number = current + 1`.
- Trước khi ghi, backend khóa dòng `ai_tutor_active_config` (`FOR UPDATE`) và so sánh `expectedVersion` với `active_version_number`. Nếu hai Admin cùng chỉnh sửa, người lưu sau nhận thông báo lỗi rõ ràng và phải tải lại phiên bản mới nhất.
- Mọi thao tác ghi đều tạo bản ghi trong `aitutor.audit_logs` (`ADMIN_AI_TUTOR_CONFIG_UPDATED`, `ADMIN_AI_TUTOR_CONFIG_RESTORED`, `ADMIN_AI_TUTOR_EMERGENCY_DISABLED`).

## 3. Hiệu lực cấu hình theo BR-18 (`NORMAL_DISABLE` vs `EMERGENCY_DISABLE`)
- **Đọc trực tiếp từ DB:** Yêu cầu AI mới luôn đọc cấu hình từ `ai_tutor_active_config`, không giữ cache cấu hình cũ trong RAM.
- **Tắt thông thường (`NORMAL_DISABLE`):** Yêu cầu mới bị chặn và trả thông báo thân thiện (`AI_UNAVAILABLE`); yêu cầu đã nạp cấu hình và đang gọi provider được phép hoàn tất.
- **Tắt khẩn cấp (`EMERGENCY_DISABLE`):** Cập nhật ngay cờ `emergency_disabled = TRUE`. Trong `AiTutorService.interact(...)`, backend kiểm tra `isEmergencyDisabled()` **2 lần**:
  1. Ngay trước khi gọi `AiTutorProvider.generate(...)`.
  2. Ngay sau khi `AiTutorProvider.generate(...)` trả về, trước khi lưu và gửi phản hồi cho học sinh. Nếu cờ đã bật, phản hồi LLM bị hủy bỏ và trả `AI_UNAVAILABLE`.

## 4. Guardrail bất biến (Admin không thể tắt)
1. `PRACTICE_ONLY` — Chỉ hoạt động trong Practice Mode, vô hiệu hóa tuyệt đối trong Assessment (BR-06).
2. `NO_FIRST_TURN_ANSWER` — Không tiết lộ đáp án hoàn chỉnh ở lượt đầu (BR-07).
3. `ANSWER_KEY_ISOLATED` — Không gửi `answer_key` sang LLM; chỉ dùng nội bộ ở validator backend.
4. `NO_MASTERY_MUTATION` — Không chấm điểm, không ghi Mastery hay sửa Assessment Result Snapshot (BR-09, BR-14, BR-17).
5. `OWNERSHIP_AND_PRIVACY` — Kiểm tra sở hữu Attempt ở backend, không gửi PII trẻ em sang LLM.
