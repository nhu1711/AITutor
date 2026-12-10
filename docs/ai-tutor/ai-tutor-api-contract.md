# Hợp đồng API AI Tutor (UC-07 & UC-28)

Tất cả endpoint sử dụng tiền tố `/api/v1`, phiên cookie `JSESSIONID` và CSRF token (`X-XSRF-TOKEN`) theo chuẩn hiện có của dự án.

---

## 1. Student API — UC-07 (`/api/v1/learning/practice/runs/{runId}/ai-tutor`)

Yêu cầu đăng nhập vai trò `STUDENT` và sở hữu `runId` (`attempt-<id>`) ở trạng thái `PRACTICE` + `IN_PROGRESS`. Mọi `attempt` thuộc `ASSESSMENT` đều bị từ chối.

### `GET /api/v1/learning/practice/runs/{runId}/ai-tutor`
Lấy trạng thái khả dụng của AI Tutor và lịch sử tương tác hiện có cho lượt luyện tập.

**Response (`200 OK`):**
```json
{
  "available": true,
  "enabled": true,
  "emergencyDisabled": false,
  "unavailableReason": null,
  "skillCode": "NUM-01",
  "maxSupportLevel": 3,
  "currentSupportLevel": 1,
  "maxTurns": 6,
  "usedTurns": 1,
  "sessionStatus": "ACTIVE",
  "quickReplies": ["Gợi ý cho em", "Em chưa hiểu đề"],
  "messages": [
    {
      "id": 901,
      "turnNumber": 1,
      "role": "AI_TUTOR",
      "requestType": "HINT_REQUEST",
      "responseType": "GUIDING_QUESTION",
      "supportLevel": 1,
      "message": "Em thử chỉ tay vào từng quả táo rồi đếm chậm từ 1 nhé!",
      "outcome": "AI_HINT_GENERATED",
      "createdAt": "2026-12-06T16:40:00Z"
    }
  ]
}
```

### `POST /api/v1/learning/practice/runs/{runId}/ai-tutor/interact`
Gửi yêu cầu xin gợi ý hoặc trả lời AI trong phiên luyện tập.

**Request Body:**
```json
{
  "requestType": "HINT_REQUEST | STUDENT_REPLY | NEXT_STEP",
  "studentMessage": "Em đếm được 4 quả táo nhưng máy bảo sai"
}
```

**Response (`200 OK`):**
```json
{
  "outcome": "AI_HINT_GENERATED | APPROVED_HINT_FALLBACK | AI_UNAVAILABLE | SAFETY_BLOCKED | OUT_OF_SCOPE",
  "responseType": "GUIDING_QUESTION",
  "supportLevel": 1,
  "message": "Mình cùng đếm chậm lại từ trái sang phải, mỗi quả táo chỉ chạm một lần thôi nhé!",
  "requiresStudentResponse": true,
  "quickReplies": ["Em đếm lại nhé", "Gợi ý thêm cho em"],
  "usedTurns": 1,
  "maxTurns": 6,
  "sessionStatus": "ACTIVE",
  "interaction": { "...": "..." }
}
```

### `POST /api/v1/learning/practice/runs/{runId}/ai-tutor/end`
Kết thúc phiên AI Tutor (không kết thúc Practice Attempt). Trả về `AiTutorStateResponse`.

---

## 2. Admin API — UC-28 (`/api/v1/admin/ai-tutor-config`)

Bắt buộc phiên Admin đã xác thực MFA (`auth.mfaUser(session)` + `activeAdmin(actorId)`). Không trả bất kỳ API key hay secret nào trong response.

| Method & Path | Mô tả |
|---|---|
| `GET /api/v1/admin/ai-tutor-config/current` | Cấu hình đang áp dụng, cờ `emergencyDisabled`, danh sách `grades`/`topics`/`skills`, `supportedStrategies` và 5 `mandatoryGuardrails`. |
| `GET /api/v1/admin/ai-tutor-config/history` | Lịch sử tất cả phiên bản cấu hình theo thứ tự mới nhất trước. |
| `GET /api/v1/admin/ai-tutor-config/versions/{versionNumber}` | Xem chi tiết một phiên bản cấu hình cụ thể. |
| `PUT /api/v1/admin/ai-tutor-config` | Tạo phiên bản cấu hình mới (bắt buộc truyền `expectedVersion` chống ghi đè đồng thời). |
| `POST /api/v1/admin/ai-tutor-config/restore-defaults` | Tạo phiên bản mới khôi phục cấu hình mặc định an toàn (AI tắt, Lớp 1, `NUM-01`, xóa cờ tắt khẩn cấp). |
| `POST /api/v1/admin/ai-tutor-config/emergency-disable` | Kích hoạt `EMERGENCY_DISABLE` ngay lập tức, tạo phiên bản mới và ghi `audit_logs`. |

**Request Body mẫu cho `PUT /api/v1/admin/ai-tutor-config`:**
```json
{
  "expectedVersion": 1,
  "enabled": true,
  "allowedGradeIds": [1],
  "allowedTopicIds": [],
  "allowedSkillCodes": ["NUM-01"],
  "maxSupportLevel": 3,
  "allowedStrategies": ["DIAGNOSTIC_QUESTION", "GUIDING_QUESTION", "FOCUSED_HINT", "STEP_BY_STEP_SCAFFOLDING"],
  "maxTurnsPerAttempt": 6,
  "maxStudentMessageChars": 300,
  "timeoutMs": 8000,
  "allowApprovedHintFallback": true,
  "changeSummary": "Bật AI Tutor thử nghiệm cho NUM-01"
}
```
