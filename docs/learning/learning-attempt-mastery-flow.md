# Learning attempt, assessment, and mastery flow

## Current implementation boundary

This document began as the Phase 2 mock learning contract. In development with the mock API mode, MSW handlers call the in-memory store in frontend/src/mocks/learningStore.ts; those records are held per studentId and are not PostgreSQL records. In VITE_API_MODE=real (and production), NUM-01–NUM-16 and OPS-01–OPS-09 route to the Spring backend; other skill routes still use mock data in development. Mock-specific behavior below describes that mock path and is not evidence of database support for every Skill.

The TypeScript contracts in `frontend/src/types/learning.ts` are the intended API boundary. React pages call `features/learning/api/learningApi.ts`; question components do not calculate correct answers or mastery.

## Flow overview

```text
Open question
  -> create/find IN_PROGRESS Attempt
  -> learner changes answer, taps, drags, requests hint (same Attempt)
  -> Practice: learner presses Check; grade and update preliminary progress

Assessment
  -> create immutable IN_PROGRESS AssessmentSession + selected question set
  -> create one Attempt per session question
  -> save or edit a draft for each question while IN_PROGRESS
  -> submit the whole session; grade each answer once and mark SUBMITTED
  -> evaluate that session only for mastery confirmation
```

## Exercise data used by the UI

`Exercise` fields define what the frontend may render:

| Field | Meaning |
| --- | --- |
| `id`, `versionId` | Logical exercise and the exact content version. |
| `representationId` | Representation family, for example `star-scatter` or `ball-tray`; used to verify varied assessment evidence. |
| `title`, `instruction`, `instructionTts` | Learner-facing content. They must not leak answers except a drag target count. |
| `type` | `MULTIPLE_CHOICE`, `TAP_TO_COUNT`, or `DRAG_DROP`. |
| `difficulty` | `EASY`, `MEDIUM`, `HARD`; currently drives Practice counting audio behavior. |
| `objects`, `options` | Objects and possible answer choices rendered to the learner. |
| `dropZoneLabel`, `targetCount` | Drag-to-basket UI. `targetCount` is the quantity required; source objects may be more numerous. |
| `skillId` | Skill affected by evidence, currently `skill-num-01` for NUM-01. |

Answer contracts sent at submission:

| Exercise type | `ExerciseAnswer` data |
| --- | --- |
| `MULTIPLE_CHOICE` | `optionId` |
| `TAP_TO_COUNT` | `objectIds` and the chosen `optionId` |
| `DRAG_DROP` | `itemIds` |

For drag counting, the mock accepts **any distinct valid objects** whose count equals `targetCount`; it does not require one fixed subset of source IDs.

## Attempt lifecycle and stored columns

`Attempt` is one learner attempt for one exercise. UI interactions do not create additional attempts.

| Column / field | Written when | Purpose |
| --- | --- | --- |
| `id` | Start | Unique attempt identifier. |
| `studentId` | Start | Owner of the attempt. |
| `exerciseId`, `exerciseVersionId`, `representationId`, `lessonId` | Start | Identifies exact content, representation, and lesson context. |
| `context` | Start | `PRACTICE` or `ASSESSMENT`. |
| `assessmentSessionId` | Start, Assessment only | Links a question attempt to its immutable session. |
| `attemptNumber` | Start | Retry sequence for the same exercise/context/session. |
| `status` | Start/submit | Assessment stays `IN_PROGRESS` while drafts are saved; `SUBMITTED` after the whole assessment is submitted. |
| `startedAt` | Start | UTC timestamp. |
| `submittedAt`, `durationMs` | Submit | Submission timestamp and elapsed time. |
| `answer` | Draft save or submit | The typed answer payload; assessment drafts may be edited before final submission. |
| `correct` | Submit | Grade result calculated by the mock service/backend boundary. |
| `hintCount` | Each shown Practice hint | Number of hints used in this exact attempt. |
| `countedEvidence` | Submit | Whether the submitted interaction contains valid counting evidence. |
| `interactionType`, `interactionEvidence.selectedObjectIds`, `interactionEvidence.duplicateObjectIds` | Submit | Interaction trace needed to audit counting evidence. |

Rules:

- Calling start again for the same in-progress Practice exercise returns the same attempt.
- Editing an answer, tapping objects, dragging objects, moving basket objects, or viewing hints does **not** create an attempt.
- `restartPracticeAttempt` creates a new `IN_PROGRESS` attempt and retains previous submitted history.
- Repeating submit for an already `SUBMITTED` attempt returns the existing grade; it does not overwrite the answer or emit duplicate events.

## Hint usage records

`HintUsage` is stored only in Practice and always belongs to one `Attempt`.

| Field | Meaning |
| --- | --- |
| `id` | Unique hint usage ID. |
| `attemptId` | Exact Practice attempt that requested it. |
| `exerciseVersionId` | Version of the exercise receiving support. |
| `sequenceNumber` | Hint order, currently 1–4. |
| `supportLevel` | `LOW`, `MEDIUM`, or `HIGH`. |
| `shownContent`, `shownAt` | Exact text shown and UTC time. |

Hints are unavailable to Assessment. A retry begins with no inherited hints.

## Learning event records

`LearningEvent` provides a compact timeline:

| `eventType` | When emitted |
| --- | --- |
| `EXERCISE_STARTED` | An attempt starts. |
| `ANSWER_SUBMITTED` | The learner submits an answer. |
| `HINT_REQUESTED` | A Practice hint is shown. |
| `EXERCISE_COMPLETED` | The attempt has been graded and submitted. |
| `ASSESSMENT_STARTED` | A new assessment session starts. |
| `ASSESSMENT_COMPLETED` | A complete assessment session is finalized. |

Every event includes `id`, `studentId`, and `occurredAt`; relevant events also include `attemptId`, `lessonId`, and/or `assessmentSessionId`.

## Assessment session data and immutability

`AssessmentSession` isolates Assessment from Practice:

| Field | Meaning |
| --- | --- |
| `id`, `assessmentId`, `studentId`, `skillId` | Session identity and owner. |
| `startedAt`, `completedAt`, `status` | Lifecycle: `IN_PROGRESS`, `COMPLETED`, or future `ABANDONED`. |
| `questionSetVersion`, `exerciseVersionIds` | Snapshot of the selected question set/content versions. |
| `totalCount`, `correctCount` | Expected number and final correct count. |
| `attemptNumber` | Which take of the assessment this is. |

Current mock behavior:

- Each new session selects a question-set variant in rotation.
- Session exercises are copied into session storage, so a completed session keeps its own question set/result.
- There is one Assessment attempt per session/question; submitting a question again returns the first grade.
- A session cannot complete unless every session question has a `SUBMITTED` attempt.
- Question flags and direct question navigation are UI-only. They do not change AssessmentSession or result data.

## Mastery evaluation

`Mastery` holds the aggregate result:

| Field | Meaning |
| --- | --- |
| `studentId`, `skillId` | Whose skill is summarized. |
| `level` | `NOT_STARTED`, `DEVELOPING`, `NEARLY_MASTERED`, or `MASTERED`. |
| `attemptCount` | Evidence count used by the latest applicable update. |
| `lastAssessedAt` | Latest relevant completion time. |

### Practice progression

Only submitted Practice attempts are considered. Practice can improve preliminary status but cannot confirm mastery:

| Condition | Level |
| --- | --- |
| No submitted Practice attempt | `NOT_STARTED` |
| Submitted attempts, fewer than 3 correct | `DEVELOPING` |
| At least 3 correct | `NEARLY_MASTERED` |
| Any Practice result | Never `MASTERED` |

If a learner is already `MASTERED`, later Practice does not automatically reduce that state.

For NUM-02 and NUM-03, a completed 11-question assessment uses separate experimental thresholds: 0–7 correct is `DEVELOPING`, 8–9 is `NEARLY_MASTERED`, and 10–11 with no hints is `MASTERED`. Recognition quality has not been validated for high-stakes educational decisions. The following counting-evidence rules apply to NUM-01.

### Assessment confirmation for NUM-01

Only one **completed AssessmentSession** is evaluated. Practice records and unfinished/abandoned sessions cannot fill missing requirements.

`MASTERED` requires all conditions:

1. At least 5 submitted session attempts.
2. At least 4 correct answers.
3. `countedEvidence === true` for every submitted session attempt.
4. `hintCount === 0` for every submitted session attempt. Assessment has no hint API, but this remains an explicit rule.
5. At least 2 distinct `representationId` values.

If the complete Assessment does not satisfy all Mastered conditions:

- `NEARLY_MASTERED` if at least 3 answers are correct.
- `DEVELOPING` otherwise.

After an existing `MASTERED` result, a lower later Assessment result does not automatically demote the learner in the current mock rule.

## Persistence and security guidance for remaining mock skills

- Treat mock answer keys as non-secure development fixtures. For backend-backed skills, Spring Boot owns answer keys, grading, evidence validation, session snapshotting, and mastery evaluation; do not route a remaining mock-only Skill into a real assessment flow.
- Preserve the API contract/types, but persist the documented fields through reviewed DTOs, services, repositories, and migrations.
- Do not change already-applied Flyway migrations or existing learning data. Use a new forward migration only when persistence needs schema changes.
- Run migrations against an isolated test database first and add backend integration tests for ownership, idempotent submit, session immutability, and mastery thresholds.

## Dấu hiệu bài luyện tập đã làm

`GET /api/v1/learning/lessons/{lessonId}/completed-practice` trả `{ "exerciseIds": [...] }` theo học sinh được xác thực và lesson, chỉ gồm practice attempt đã nộp/chấm. Một câu được đánh dấu “đã làm” dù kết quả đúng hay sai; assessment và attempt còn dang dở không được tính. Trang luyện tập dùng dấu tích và số câu đã làm, cập nhật ngay sau khi nộp thành công và lấy lại khi mở bài. Đây không phải mastery hay kết quả đánh giá. Mock thực hiện hợp đồng tương tự nhưng dữ liệu mock trong bộ nhớ không tồn tại sau reload; backend thật đọc từ database. Backend cần được khởi động lại để nhận endpoint mới. Không có thay đổi migration.

## Bộ đề mặc định

Mỗi assessment dùng một phiên bản bộ do admin chọn cho lượt mới; nếu chưa cấu hình thì mặc định bộ A. Mock vẫn chọn bộ đầu tiên. Lượt đang làm tiếp tục bộ/version đã lưu. Bộ được chọn phải đã công bố và được backend xác thực theo policy của skill; nếu không hợp lệ, backend từ chối mở lượt mới thay vì tự chuyển bộ. V15 lưu lựa chọn, không thay migration cũ hoặc dữ liệu lịch sử. Xem [quản lý bộ đề](../admin/admin-assessment-set-design.md) về khả năng và giới hạn. Việc lặp cùng nội dung có thể ảnh hưởng ý nghĩa đánh giá độc lập và cần được xem xét trước khi dùng kết quả cho quyết định sư phạm.

Khi mở lại câu luyện tập đã nộp, học sinh chọn **Làm lại** để bắt đầu lượt mới; nút kiểm tra xuất hiện sau khi lượt mới được tạo. Nếu không tạo được lượt mới, giao diện hiện lỗi và cho thử lại.
