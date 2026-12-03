# Antigravity handoff: Student Profile, UC-08 and UC-09

## Start here

Workspace: `D:\TLCN\aitutor\AITutor`. Read `docs/project-handoff.md`, `AGENTS.md`, and relevant `.agent/rules/` before changing code. Then read this document, `docs/learning-attempt-mastery-flow.md`, `docs/phase-0e-frontend-integration.md`, and the NUM/OPS integration notes linked by the project handoff. Inspect the actual implementation and `git status --short --branch`; documentation can describe an earlier state.

The user's current task is the pasted specification at `C:\Users\84326\.codex\attachments\bde505ca-c1fa-4a2a-8ff1-6984fb4733b8\Văn bản đã dán.txt`. Read it completely. It requests Student Profile, UC-08 results, UC-09 progress and an accessible header avatar menu. No separate UC-08/UC-09 specification was found in repository text or filenames; locate the authoritative use-case document if the user or team has it. Ask the user for it only if its missing requirements block a concrete decision.

The branch was `feat/learning-backend` when this work started. There were many pre-existing modified and untracked files, including V13–V18 and NUM/OPS integrations. Preserve all work; do not reset, clean, discard, commit or push unless instructed. V1–V18 were applied to the development database previously and are immutable. This profile task did not connect to the development database or apply any development migration. PostgreSQL tests and browser checks used a separately named disposable cluster on port 55497; do not point those tests at the development database. No V19 was created.

## Implemented in this work

- `frontend/src/components/layout/StudentAvatarMenu.tsx` adds the student-only avatar/dropdown; `Layouts.tsx` reuses the existing logout flow and clears profile query cache on logout. The existing logout button stays next to the avatar. The reported menu text overlap was fixed by applying styles to the actual dropdown links; at 390px the menu is constrained within the viewport.
- `frontend/src/features/student-profile/StudentProfilePages.tsx` and `api.ts` add routes for personal information, bounded completed activity history, assessment summary, curriculum progress and skill history. `AppRoutes.tsx` uses the existing student guard and shared layout. Real API failures never fall back to mock; mock mode shows an unavailable message instead of fabricated records. Query cache keys include student ID.
- `StudentProfileController`, `StudentProfileService`, and `StudentProfileRepository` add read-only `/api/v1/learning/profile` endpoints for account, history, practice detail, assessment summary, skills and skill history. The existing session validation supplies student identity; resource queries include `student_id` and return 404 for missing/inaccessible detail. History is capped at 20 items per page with a bounded page number. Assessment responses never return questions, private answer keys or per-question answers. Practice details use the attempt's pinned exercise version and describe the submitted answer.
- Progress uses `topics`, `lessons`, `lesson_skills`, `skills`, `mastery`, submitted practice attempts, assessment sessions and V12 `assessment_result_snapshots`. Historical outcomes are read from snapshots, not recomputed. Legacy sessions without snapshots are labeled as limited. Ongoing assessments are separate from mastery. Skills are limited to the current NUM-01–16 and OPS-01–09 routes; review this explicit scope if activation changes.
- Current policies are documented as provisional and there is no persisted policy-approval registry. The UI labels recorded mastery as experimental and does not invent official mastery counts; it displays `—` for those unavailable figures. Confirm the actual approval/publication policy with the product/education team before presenting any result as official. A saved score trend appears only with at least two snapshot points and is explicitly labeled as question scores, not a mastery percentage. Assessment detailed-answer release remains blocked until a policy exists.

## Known limitations and follow-up

1. The formal UC-08/UC-09 document was not found in the repository. Compare it with the supplied task once available; do not assume the pasted task captures every business rule.
2. Full educational approval and result-disclosure policies are not stored in the current schema. Coordinate with Teacher/Parent owners before changing what counts as official mastery or releasing detailed assessment answers. Student-specific APIs are read-only and existing Teacher/Parent code and contracts were not changed.
3. Practice answers are presented in child-readable form. Older matching/sorting data without independent public card labels may fall back to a count instead of reconstructing a private key. Review any legacy data model before expanding this.
4. Teacher identity is shown as unavailable because no already-authorized student-facing teacher API was identified. Classroom and grade are displayed only when present in the student's existing records. No profile editing, avatar upload or password changes were added.
5. Progress queries use parameterized SQL in `StudentProfileRepository`; review filtering against `learningSource.ts` if new skills are activated. The progress scope is currently bounded to the 25 real-backed skills. Pagination is offset-based and capped; further scale/performance testing is still needed.
6. The task asks for broad error/empty, mobile, keyboard, logout, authorization and historical-result test coverage. Inspect the final test output and add missing coverage rather than assuming every combination is verified. In particular, verify assessment-summary and historical trends in the browser with completed synthetic assessment snapshots, and test both logout controls, narrow devices and real touch independently. Review tests for pagination, legacy sessions and cross-student access.
7. If UI details need redesign, follow `.agent/rules/frontend.md`: Catemy Nunito, child-friendly wording, 44px controls, keyboard and responsive behavior. The user specifically reported dropdown items sticking together; do not regress the independent menu rows or mobile positioning.

## Verification recorded during this task

- Focused UI tests covered dropdown open/Escape/outside click/logout callback, result summary and unassessed/in-progress progress display. Backend service tests covered ownership denial, page bounds and snapshot versus legacy handling; an isolated PostgreSQL integration test exercised account, saved practice, completed assessment summary, ownership and skill history. Re-run final tests after any edits.
- A disposable browser session checked the avatar menu, 390px layout, profile navigation, an actual submitted NUM-01 practice answer appearing in results, refresh persistence and dropdown logout. It used synthetic credentials and an isolated database, not the user's real account. Assessment result UI, real touch and all viewport sizes were not exhaustively browser-tested.
- No new package was installed. No migration file was intentionally changed. Use `git diff --check`, frontend typecheck/lint/tests/build, backend tests, and isolated PostgreSQL tests. Never start the backend against the development database merely to test this work: the database profile automatically runs pending Flyway migrations.

## Important implementation notes

- The public profile endpoints are under `/api/v1/learning/profile`, which follows the existing learning-controller session authorization. `StudentProfileController` calls `CurriculumLearningService.student(session)` before every service operation.
- Student result DTOs are read-only and do not include internal assessment keys. `StudentProfileRepository` never selects assessment `answer_key`; practice display uses `question_data` from the pinned exercise version only to resolve the student's selected labels.
- `mastery` is a latest-value table; `assessment_result_snapshots` is per completed session. Do not backfill or reinterpret older records. `practice_count` counts completed attempts, including retries; it is not a count of distinct questions and is never mastery.
- Route `L-NUM-COUNT`, `LESSON-NUM-READ`, `LESSON-NUM-WRITE`, `L-NUM-ORDER` and later `L-NUM-*`/`L-OPS-*` mappings are handled by `lessonPath` in the profile frontend. Extend and test this mapping if lesson IDs change.

## Final verification (2026-12-03)

- Frontend: 164 tests passed; lint and production build passed. The build reports large bundle warnings.
- Backend: 80 tests passed with 15 opt-in tests skipped in the regular run. A separate isolated PostgreSQL run passed 5 focused tests, including profile ownership and V1–V18 migration coverage.
- Browser: verified dropdown layout at desktop and 390px, profile/results/progress navigation, practice submission, result persistence after reload, and logout using a disposable database. A complete assessment flow, trend with multiple real results, and physical touch devices remain to be verified.
- No development database was connected or migrated for this task. No migrations were added or changed. Existing uncommitted changes remain; do not discard them.
- Restart the backend to register the new profile endpoints. Treat UC-08/UC-09 as needing further acceptance testing: locate the standalone specification and an authoritative policy approval source before presenting official mastery totals.
