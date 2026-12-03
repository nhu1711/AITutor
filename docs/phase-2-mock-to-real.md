# Phase 2 mock-to-real handover

## Current boundary

Phase 2 uses MSW in development for every `/api/v1/curriculum/*` and `/api/v1/learning/*` route. Authentication is not mocked: unhandled routes bypass MSW and continue to the Spring Boot API. The frontend keeps its data access behind `features/learning/api/learningApi.ts`, so a real backend can replace the handlers without changing page flows.

Mock grading and fixtures execute in the browser, including answer data used by the mock store. Phase 0E removes matching and sorting mappings from mock HTTP responses, but browser-side mock code is not a security boundary. See [Phase 0E](phase-0e-frontend-integration.md) for current routing and remaining blockers; the description above reflects the original Phase 2 boundary.

## Reserved API contracts

- `GET /api/v1/curriculum/grades`
- `GET /api/v1/curriculum/grades/{gradeId}/subjects`
- `GET /api/v1/curriculum/subjects/{subjectId}/topics`
- `GET /api/v1/curriculum/topics/{topicId}/lessons`
- `GET /api/v1/curriculum/lessons/{lessonId}`
- `GET /api/v1/learning/lessons/{lessonId}/material`
- `GET /api/v1/learning/lessons/{lessonId}/exercises`
- `POST /api/v1/learning/exercises/{exerciseId}/grade`
- `GET, POST /api/v1/learning/exercises/{exerciseId}/hints`
- `GET /api/v1/learning/lessons/{lessonId}/assessment`
- `POST /api/v1/learning/assessments/{assessmentId}/submit`
- `GET /api/v1/learning/skills/{skillId}/mastery`

DTOs have been reserved in `backend/src/main/java/com/aitutor/modules/curriculum/dto` and `.../learning/dto`. No Phase 2 controller returns duplicate mock data.

## Migration assessment

No migration is created or applied in Phase 2. The existing schema already represents most planned concepts:

| Need | Existing representation | Phase 2 decision |
| --- | --- | --- |
| LOCAL/YOUTUBE/no video | `material_components.content` JSONB plus `media_resources` | JSON can represent source type and `NONE`; later add explicit validation only if querying/indexing source becomes necessary. |
| TAP_TO_COUNT | `exercise_type` plus `exercise_versions.question_data` JSONB | Keep as interaction mode in JSON; do not add an enum value. |
| Hint sequence and support | `exercise_hints.level` only | A future migration should add `sequence_number` and `support_level`, backfill `sequence_number = level`, enforce unique `(exercise_version_id, sequence_number)`, and retain existing `level` until consumers migrate. |
| Mastery rule/history | `attempts`, `hint_usages`, `learning_events`, `mastery`, and assessment tables | Existing tables can persist the MVP rule. If diversity evidence must be queried later, add a versioned evidence JSONB column or normalized evidence table after reporting requirements are known. |

Before any future migration: run it against an isolated test database, verify existing seed data and indexes, back up production data, and test rollback/compatibility with old API readers. Never edit V1–V6.
