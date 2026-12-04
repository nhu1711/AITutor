# Teacher Core assignment API contract (database profile)

## NUM/OPS assessment public codes (V22)

V22 backfills missing `assessment-skill-num-02` through `assessment-skill-num-16` and `assessment-skill-ops-01` through `assessment-skill-ops-09` codes on matching system assessments. It preserves existing codes and teacher-created assessments and stops on ambiguous matches or code collisions. NUM-01 keeps `assessment-num-01-a`. A published assessment must also meet the existing teacher, grade, exercise approval and version checks before it can be assigned. V22 was verified on a disposable PostgreSQL database; deployment database status must be checked separately. The database profile automatically applies pending Flyway migrations on backend startup.

For system assessments (`created_by_teacher_id IS NULL`), `AssignmentLearningService.startAssessment` resolves and validates the admin-selected published question set (`assessment_set_selections` / `assessment_question_sets` / `assessment_set_questions`, defaulting to Set A v1 when no explicit selection exists) and pins `question_set_id`, `policy_version`, `max_score`, and exact published `exercise_version_id` entries onto the assigned session. Teacher-authored 5-question assessments (`POST /teacher/assessments`) exclude 11-question recognition skills (`NUM-02`, `NUM-03`) and select published exercise versions where available. `V23` approves the 24 seeded `NUM-02`–`NUM-16` and `OPS-01`–`OPS-09` skills so teacher progress, recommendations, and parent views align with class metrics.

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
