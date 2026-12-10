# AI Tutor

Foundation monorepo for a Vietnamese primary-school AI Tutor. The catalog remains mock-first, while Phase 1.2A provides local PostgreSQL-backed Student/Teacher authentication.

For a new conversation or handoff, start with [docs/general/project-handoff.md](docs/general/project-handoff.md) or browse the full index at [docs/README.md](docs/README.md).

For Windows setup and first-time local development, see [Hướng dẫn clone và chạy Catemy](docs/general/huong-dan-cai-dat-du-an.md).

## Stack and architecture

- **Frontend:** React, TypeScript, Vite, React Router, TanStack Query, Zod, MSW, Vitest, and Testing Library.
- **Backend:** Java 17, Spring Boot, Maven, Web, Validation, Security, PostgreSQL, Spring Mail, and Flyway.
- **Data:** MSW data powers the catalog frontend by default. The `database` profile connects authentication to PostgreSQL schema `aitutor`.

`frontend/src` separates app setup, API client, routes, features, reusable UI/layout/template components, types, schemas, mocks, styles, and tests. `backend` separates configuration and business modules. `database` is reserved for reviewed future migrations and seeds. See [docs/general/architecture.md](docs/general/architecture.md).

## Prerequisites

Node.js 20+ and npm are required for the frontend. Java 17 and Maven 3.9+ are required for the backend. Copy the appropriate `.env.example` to a local `.env` only when your environment loader requires it; do not commit real environment files.

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

During local development, MSW intercepts the Phase 2 learning routes while all unhandled requests bypass to the backend. Therefore `VITE_API_MODE=real` can be used for real authentication at the same time as mock-first learning.

For the mock-first NUM-02 voice and NUM-03 handwriting activities, including setup, model provenance, test results, and current limitations, see [Phase 3B recognition](docs/phases/phase-3b-recognition.md).

## Run the backend

Copy `backend/.env.example` to ignored `backend/.env`, set the database credentials and a strong `OTP_HMAC_SECRET`, then run:

```cmd
cd backend
set "SPRING_PROFILES_ACTIVE=database"
mvn spring-boot:run
```

The backend applies reviewed Flyway migrations to schema `aitutor`, including V4 which allows Student registration before grade onboarding. Do not edit or remove applied migrations.

Set `COOKIE_SECURE=true` behind HTTPS. Keep it `false` for localhost HTTP.

## Authentication and Mailpit (Phase 1.2A)

Copy `backend/.env.example` to the ignored `backend/.env`, configure database values, and generate a local OTP key. Never commit this file.

```cmd
set "SPRING_PROFILES_ACTIVE=database"
mvn spring-boot:run
```

For local email testing, start Mailpit (SMTP: `1025`, inbox UI: `8025`) before registering an account. For example, with Docker installed:

```cmd
docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit
```

Open `http://localhost:8025`, register as STUDENT or TEACHER, then copy the six-digit code from the Mailpit inbox to `/verify-email`. Both roles become active after verification. Public registration never accepts ADMIN.

Passwords require at least 10 characters, including an uppercase letter, lowercase letter, and number. The registration page shows this requirement when the password field receives focus.

The auth API uses a server session cookie plus CSRF token endpoint (`GET /api/v1/auth/csrf`). Frontend requests use `credentials: include`; no authentication token is stored in browser storage. Password-reset authorization is a short-lived, HttpOnly cookie scoped to the reset endpoint. Available endpoints are `/api/v1/auth/register`, `verify-email`, `resend-verification-otp`, `login`, `logout`, `me`, `csrf`, `forgot-password`, `verify-reset-otp`, `reset-password`, and `change-password`.

### Manual test: Student and Teacher sign-in

1. Run the backend with the `database` profile and start the frontend in real API mode.
2. Open `http://localhost:5173/register`, select **Student** or **Teacher**, and create an account.
3. Read the six-digit verification code from the configured mail inbox, then complete `/verify-email`.
4. Sign in at `http://localhost:5173/login` using the username or email plus password.
5. Confirm that Student opens `/student` and Teacher opens `/teacher`.
6. Refresh the protected page: the HttpOnly session should be restored. Use logout, refresh again, and confirm access returns to `/login`.
7. Test password recovery at `/forgot-password`, then test the authenticated `/change-password` flow.

## Checks

```bash
cd frontend && npm run lint && npm run typecheck && npm test && npm run build
cd backend && mvn test && mvn package
```

## NUM-01 learning flow (Phase 2)

### NUM-01 PostgreSQL integration (Phase 1 connection)

With `SPRING_PROFILES_ACTIVE=database`, Flyway applies the new V7 session schema, V8
insert-only NUM-01 seed, and V9 trigger search-path fix. Start the frontend with `VITE_API_MODE=real`. Student login and
NUM-01 curriculum, material, practice, hints, assessment, and mastery then use the backend.
Other learning skills continue through MSW in development. The lesson detail reads the
latest assessment result and mastery again after refresh. Do not run the standalone
`AI_Tutor_V1_MVP_Database_Starter/02_seed_math1.sql` on an existing application database.

### Learning data for Teacher integration

V10 adds objective NUM-01 error codes to the existing `error_types` table. New submitted
attempts retain their exercise version, context, timestamps, hint count, and a small
`interaction_evidence` summary. A wrong answer creates `error_evidences` only when the
submitted interaction establishes a specific mismatch; a wrong multiple-choice answer
does not establish an error type. Earlier attempts are not backfilled.

Mastery is updated only when an Assessment completes. NUM-01 requires at least four
correct answers out of five, two correct direct count interactions, and two distinct
representations to reach `MASTERED`. The stored level and score reflect the latest
completed Assessment; practice correctness alone does not change Mastery. Duration
is elapsed wall-clock time from the stored start and submit timestamps, so it may
include time spent away from the page.

The database-profile Teacher read APIs are:

- `GET /api/v1/teacher/students/{studentId}/learning` — skill-level practice,
  Assessment, Mastery, and an evidence-backed review flag.
- `GET /api/v1/teacher/students/{studentId}/skills/{skillCode}/history` — separate
  practice and Assessment histories, elapsed times, hint counts, and observed error
  counts. Responses omit answers and grading keys.

Both endpoints require an active, verified, approved Teacher session and a matching
`classroom_students` enrollment under that Teacher's classroom. The current Student
UI does not call these endpoints. They are read-only contracts for the future Teacher
module, and they do not implement a recommendation engine.

Run against an isolated test database before using a database with existing data. The
NUM-01 integration requires a verified Student account; the seed does not create users.
Before applying V7 to a database that predates this learning backend, check whether
`aitutor.attempts` already contains rows with `assessment_id IS NOT NULL`. V7 assumes
there are no historical database Assessment attempts: it assigns existing rows the
`PRACTICE` context. If such rows exist, stop and plan a data-preserving migration for
that database before enabling Flyway. Do not edit the already-applied V7 file.


The other Phase 2 skills remain mock-first. With the frontend running, sign in as a Student with the real backend, then follow:

1. Open `/student`, choose **Bắt đầu học**, then follow **Lớp 1 → Toán → Các số từ 0 đến 10 → Đếm đối tượng trong phạm vi 10**.
2. Open **Học bài**. NUM-01 intentionally shows the friendly “Bài giảng chưa có nội dung” state because no real video is supplied; choose **Đi tới luyện tập**.
3. Complete the seven activities using choices, touch-to-count, or drag-and-drop. Drag-and-drop also has a button/keyboard alternative. Press **Kiểm tra** to submit; selecting, dragging, or tapping alone does not submit an attempt.
4. Use **Xin gợi ý** to receive four increasing hints. Assessment has no hint control.
5. Open **Kiểm tra**, complete all five independent tasks, and submit. The mock mastery result is `MASTERED` only for at least 4/5 correct, no hints, and recorded counting evidence.

The development mock API is located in `frontend/src/mocks/handlers.ts`; UI pages only call `features/learning/api/learningApi.ts`. The future backend contracts and migration assessment are documented in [docs/phases/phase-2-mock-to-real.md](docs/phases/phase-2-mock-to-real.md).

For reusable student-learning UI decisions, see [docs/learning/learning-ui-design.md](docs/learning/learning-ui-design.md). For the current attempt, hint, assessment-session, and mastery data flow, see [docs/learning/learning-attempt-mastery-flow.md](docs/learning/learning-attempt-mastery-flow.md).

### Optional isolated database check

The local role currently used by this project cannot create databases. An administrator must create the separate test database once:

```sql
CREATE DATABASE ai_tutor_test OWNER ai_tutor_user;
```

Set the `TEST_DB_*` values in ignored `backend/.env`, then run `set "DB_CONNECTION_TEST=true"` followed by `mvn test` from `backend`. This opt-in check only connects to the test database; it never uses the development database.

## PWA and responsive UI

The frontend has a web app manifest and service worker. Production builds can be installed as a PWA on supported browsers. Layouts adapt for small phones, tablets, laptops, and wide desktops; inputs retain a readable 16px size on mobile browsers.

## Agent rules

## Google sign-in (Phase 1.3)

Create a Google OAuth client for a web application and add the following redirect URI in Google Cloud Console:

```text
http://localhost:8080/login/oauth2/code/google
```

Set the following values only in ignored `backend/.env`:

```ini
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

Never put the client secret in `frontend/.env`, source code, or Git. Restart the backend after changing either value.

### Behavior

- Google OAuth uses Authorization Code + OIDC scopes `openid`, `email`, and `profile`.
- Spring Security validates OAuth state, OIDC nonce, issuer, audience, token signature, and expiry.
- Only Google identities with `email_verified=true` are accepted.
- Google login is available only to **STUDENT** and **TEACHER**. **ADMIN** always uses `/admin/login` with password and MFA.
- A new verified Google identity opens `/oauth/complete-registration`; the user chooses STUDENT/TEACHER and a username. No OTP email is required.
- A verified Google email matching an active Student/Teacher account is linked automatically and signs in. The link is stored by immutable Google `sub`, not email alone.
- Google tokens are not stored by AI Tutor. The result is the existing HttpOnly server-side session.

### OAuth endpoints

- `GET /oauth2/authorization/google` — starts the Google flow.
- `GET /login/oauth2/code/google` — Spring Security callback.
- `GET /api/v1/auth/oauth/status` — checks for a session-backed pending registration.
- `POST /api/v1/auth/oauth/complete-registration` — finishes a new Student/Teacher OAuth account.

### Manual test checklist

1. Start backend with `SPRING_PROFILES_ACTIVE=database` and frontend with `VITE_API_MODE=real`.
2. Open `/login` or `/register` and select **Tiếp tục với Google**.
3. Verify an existing linked Student opens `/student`; an existing linked Teacher opens `/teacher`.
4. Test a new verified Google account: it must open OAuth completion, accept only Student/Teacher, then open the appropriate dashboard.
5. Test a local active Student/Teacher account using the same verified Google email: it must sign in and create the identity link automatically.
6. Test an Admin Google email: it must be rejected and must not access Admin endpoints.
7. Refresh after Google login to confirm the session is restored, then logout and confirm protected pages return to login.

Google Cloud Console must list `http://localhost:8080/login/oauth2/code/google` exactly as an authorized redirect URI.

## Administrator MFA (Phase 1.2B)

Administrator accounts are never created through public registration. Configure a distinct 32-byte base64 `MFA_ENCRYPTION_KEY` in ignored `backend/.env` before using the Admin flow. Generate one locally:

```cmd
openssl rand -base64 32
```

On Windows PowerShell, this bundled script produces the same value:

```powershell
.\backend\scripts\generate-mfa-key.ps1
```

Bootstrap the first Administrator once, from an interactive terminal. The command requests the username, email, and password without placing credentials in command history:

```cmd
cd backend
set "SPRING_PROFILES_ACTIVE=database"
set "ADMIN_BOOTSTRAP=true"
mvn spring-boot:run
```

After the account is created, stop that command and start the backend normally with `ADMIN_BOOTSTRAP` unset. Browse to `/admin/login`, scan the QR code with Google Authenticator, and save the displayed recovery codes offline. Each recovery code works once. The Admin session is granted only after a successful TOTP or recovery-code verification.

### Manual test: Admin sign-in and Google Authenticator

1. With the normal backend and frontend running, open `http://localhost:5173/admin/login`.
2. Enter the bootstrapped Admin username/email and password. The first sign-in opens MFA setup.
3. In Google Authenticator choose **+** then **Scan a QR code**. Scan the QR code shown by AI Tutor and enter its current six-digit code.
4. Save the displayed recovery codes outside the browser. They are shown once only.
5. Logout, then sign in again at `/admin/login`. Enter a fresh Google Authenticator code to reach `/admin`.
6. Test recovery: logout, open `/admin/recovery`, and enter one unused recovery code. Logout and retry the same recovery code; it must be rejected.
7. Verify isolation: an Admin account must be rejected at normal `/login`, and Student/Teacher sessions must not access `/admin`.

Read [AGENTS.md](AGENTS.md) and the actionable rules in `.agent/rules/` before contributing. The frontend UI guidance lives in `.agent/skills/frontend-design/`.

## Teacher and Parent modules (UC-10–UC-22, implementation in progress)

With `SPRING_PROFILES_ACTIVE=database`, Flyway V11–V13 extend the existing assignment/recommendation schema and add Parent–Student links. Apply them through Spring Boot/Flyway on a reviewed test database before using these endpoints. Do not edit applied migrations V1–V13.

The `/teacher` page uses real session-backed API requests when `VITE_API_MODE=real`. Teacher endpoints under `/api/v1/teacher` provide grades, owned classes, class rosters, approved content, and assignment creation/listing. Mutations require the existing CSRF token. `GET /api/v1/learning/assignments` returns the signed-in Student's published assignments; it never accepts a browser-supplied student ID. Teacher access requires an active, verified, approved Teacher account.

Assignment-aware Student API calls now link submitted Attempts and AssessmentSessions, enforce the assignment window, and update each recipient's status. The Student UI does not yet show the new assignment inbox; it must call the assignment-aware open endpoints for attribution. Roster removal currently blocks when a published assignment for that student is unfinished, preserving learning history until the team confirms the withdrawal rule.

Teacher Core now has an assignment-aware Student API and a NUM-01 Assessment builder. See [Teacher assignment API contract](docs/teacher-parent/teacher-assignment-api.md) for the Student UI sequence. Flyway V12 links AssessmentSession to Assignment and records the creator of Teacher-authored Assessments; it preserves existing rows.

Teacher analytics (UC-14–UC-18) reads class progress, learning history and recorded Error Evidence. A temporary engineering guard only suggests review when the same Error Type appears in at least two distinct Attempts; this threshold is not an approved Business Rule or a diagnosis. A Teacher must review a suggestion before it can create an assignment. Parent (UC-19–UC-22) uses short-lived single-use student-issued link codes and reads only linked learner progress and activity. Date-filtered activity includes current Mastery only; historical Mastery snapshots are not stored. See [Teacher/Parent API](docs/teacher-parent/teacher-parent-api.md) and the [runbook](docs/teacher-parent/teacher-parent-runbook.md). Flyway V13 adds recommendation trace metadata and Parent–Student link tables.

## Later phases

OAuth2 and learning modules remain out of scope for Phase 1.2B.
