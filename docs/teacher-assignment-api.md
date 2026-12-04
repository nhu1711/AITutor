# Teacher Core assignment API contract (database profile)

All paths start with `/api/v1`. Requests use the existing HttpOnly login session. Every POST requires the existing `X-XSRF-TOKEN` from `GET /auth/csrf`. The backend takes Student identity from that session; the client must not send `studentId`. Use `VITE_API_MODE=real` for NUM-01. The current Student UI has not yet wired these calls.

## Student UI sequence for Như

1. `GET /learning/assignments` lists the signed-in Student's published assignments. Each item has numeric `id`, `kind` (`PRACTICE` or `ASSESSMENT`), `status` (`ASSIGNED`, `IN_PROGRESS`, `COMPLETED`), `availableFrom`, `dueAt`, and `publicContentIds`. `GET /learning/assignments/{id}` refreshes one item and rejects a different Student's ID.
2. Practice: for each public exercise ID from the assignment, `POST /learning/assignments/{id}/practice/exercises/{exerciseId}/runs` opens or resumes the linked run. Then use the existing `GET /learning/practice/runs/{runId}/hints`, `POST /learning/practice/runs/{runId}/hints/next`, and `POST /learning/practice/runs/{runId}/submit` with the existing answer body. The backend links the Attempt and marks the recipient `COMPLETED` after every exercise item has a submitted Attempt, regardless of correctness.
3. Assessment: `POST /learning/assignments/{id}/assessment/sessions` creates or resumes a session and returns its pinned questions. For each question, use the existing `POST /learning/assessment-sessions/{sessionId}/exercises/{exerciseId}/attempts`, then `POST /learning/assessment-attempts/{attemptId}/submit` to save the answer. Finish with `POST /learning/assessment-sessions/{sessionId}/complete`; backend grades, updates Mastery, and marks the assignment recipient `COMPLETED`.
4. Read `GET /learning/assignments/{id}` after submission or refresh. `completedAt` is populated for a completed recipient. Teacher reads `GET /teacher/assignments/{id}/students` for per-recipient status, number of submitted attempts and number correct; this response contains no answer key.

Opening an assignment checks recipient membership, published status, `availableFrom`, and `dueAt`. Existing linked runs/sessions remain stored if the deadline passes. The backend rejects further Hint, answer save, or completion after expiry; the team should confirm any grace-period rule before enabling one. Normal NUM-01 lesson routes remain available separately; the Student UI must use the assignment open route to have its work attributed to that assignment.

## Teacher endpoints

- `POST /teacher/assignments`: assign existing approved exercises or an existing published Assessment to selected members of an owned class. The body includes `classroomId`, `title`, `kind`, `contentIds`, `studentIds`, optional `availableFrom`, and `dueAt` (required for Assessment).
- `POST /teacher/assessments`: create and assign an Assessment in one transaction. The body includes `classroomId`, `title`, optional `description`, exactly five distinct approved NUM-01 `exerciseIds`, selected `studentIds`, optional `availableFrom`, and required `dueAt`. The Teacher cannot edit source Exercises. Other Skills need a grading policy before this builder can accept them.
- `GET /teacher/classes/{classId}/assignments` and `GET /teacher/assignments/{id}/students`: read only the signed-in Teacher's assignments.

An AssessmentSession pins Exercise Version IDs when it starts. Existing V1–V11 migrations remain unchanged; V12 adds the session's Assignment FK and the creator FK for Teacher-authored Assessments. Teacher withdrawal/assignment revocation rules are not finalized; no destructive revoke endpoint is provided.
