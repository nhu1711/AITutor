# Phase 0E — frontend learning integration (partial)

This document describes the Phase 0E baseline. NUM-02 has subsequently been added; see [NUM-02 database integration](phase-num02-database-integration.md) for the current routing and caveats.

## Source routing

Previously `api/client.ts` inferred real vs mock using URL regular expressions and numeric attempt IDs. `learningSource.ts` now owns explicit lesson/skill activation: with `VITE_API_MODE=real`, NUM-01 is real and other lessons/skills are mock in development. In mock mode all learning remains mock for local development. Production never starts MSW; an attempt to access mock-only content fails explicitly. Production authentication also requires the real API mode. Activating another skill requires an explicit reviewed registry change, backend support, safe payloads and content/evidence approval.

`learningApi.ts` assigns source based on the lesson and propagates it to exercise, assessment, practice-run, session and assessment-attempt IDs. Bindings are stored in tab session storage and in memory; ambiguous same-kind IDs bound to different sources fail closed. This prevents silent source switching, but collisions are rejected rather than independently addressable. Bindings do not contain answers, student identifiers or credentials. Browser tabs have separate bindings; storage unavailability falls back to current in-memory bindings. NUM-01 session resume obtains backend state again. The development mock store remains in memory, so its sessions and progress do not survive reload despite source persistence.

The client sends cookies as before and fetches CSRF for real writes. Real API failures do not fall back to mock. Mock requests use a separate local-only URL namespace so they cannot silently reach the backend if MSW is unavailable. HTTP 400/401/403/404/409/422, timeout and network errors have user-facing messages; mutations do not automatically retry, and a failed submission retains the current UI answer for retry. A timeout after a server accepted a request is ambiguous; retries depend on backend idempotency, not client assumptions. Real development catalog requests are explicitly merged with mock catalog entries; real catalog failure rejects the merge.

## Exercise payload and recognition

Mock HTTP payloads expose matching left/right display cards separately with stable presentation IDs, and omit sorting category keys. Responses submit structured pairs and assignments; mock grading translates display IDs locally. These changes do not make the mock secure: private keys, fixtures and grading remain downloadable browser code. They must never be shipped as a trusted production grading boundary. Other mock exercise data and IDs may disclose answers and require per-type review. Backend NUM-01 keeps its existing contract; no additional real skills were enabled or backend DTOs changed.

Recognition distinguishes success, uncertainty, technical error, permission denial and no result; invalid/empty speech and handwriting are rejected before submission. The recognized value is still client-reported and unverified; no raw audio or handwriting image is added to API requests, and no new proficiency or mastery claim is made. Existing browser speech services may receive audio after consent. Confidence thresholds remain experimental and values are not invented.

## Coordination and blockers

Phase 0E acceptance is not complete until additional student-facing backend contracts provide independent public card lists with opaque, non-correlated IDs and private server-side answer keys, grading and tests for each enabled exercise type. Mock source code cannot meet that security criterion. Review NUM-01 payloads, source ID collisions across concurrently active workflows, timeout/idempotency, cross-tab restoration, production authentication, recognition trust, and actual browser/touch behavior before migrating another skill. Teacher/Parent owners must coordinate any future DTO changes, error categories, interpretation of recognition evidence, latest mastery versus historical results, and assessment reporting. No migrations or database changes are made in this phase.

The real learning controller currently has no exercise chat-context endpoint; its existing client method cannot be considered supported for real NUM-01. Real endpoints currently return map/JSON contracts rather than the reserved DTOs in the older handoff; future shared DTO changes require coordination and contract tests.
