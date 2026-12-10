# Phase 0C.2–0C.5: Versioned assessment workflow

NUM-01 remains the only real assessment enabled. With no published or retired NUM-01 set registrations, the existing selection and public response remain in use; draft-only sets do not activate the new path. If registrations are partial, retired, unsupported, or inconsistent, starting a new session fails closed. An already active legacy session always resumes from its existing questions before set selection.

When both A and B sets are published, the backend selects the newest published version per set and preserves the existing A/B rotation and public IDs. Before switching, it verifies both sets against the existing `assessment_exercises`, `exercise_skills` and `lesson_skills` relationships: ten ordered version-1 exercise references, five questions per set, one point each, published assessment with hints disabled, and policy `num01-v1`. It also compares canonical JSON SHA-256 fingerprints of each question, answer key and grading rule to the immutable V8 seed. A mismatch stops session creation; no answer keys or expected hashes are sent to students. Fingerprints identify exact V8 seed content and do not claim that this content is educationally validated.

New versioned sessions pin set ID, policy, maximum score, ordered exercise versions and the legacy-compatible question-set version string. Resume reads only stored session questions. Completion checks attempt ownership, lesson, assessment and pinned version, then uses the existing dispatcher and NUM-01 mastery policy transactionally; repeated completion does not update mastery again. The generic internal selector supports multiple set codes and different question counts, but NUM-01 deliberately requires its verified five-question A/B equivalence. No other skill is enabled.

The existing `assessments` table has no stable assessment code or direct lesson/skill foreign key. NUM-01 currently resolves its existing title together with assessment-exercise-skill-lesson relationships and rejects ambiguous matches; the public assessment ID remains unchanged. A stable generalized assessment identity requires a separately reviewed schema/contract decision before more skills are enabled.

## Registration strategy — not executed on development data

There is no public registration endpoint or production registration script in this phase. Before an operator registers any existing NUM-01 set:

1. Use a backup and an isolated copy. Verify V11 and the V7 historical assessment warning; inspect existing published/retired sets and existing sessions without modifying them.
2. Compare the ten V8 assessment question/answer/rule fingerprints, exercise codes, version-1 IDs, assessment membership/order/points and lesson/skill links. Resolve any mismatch with the content owner; do not overwrite a version or invent a historical policy.
3. In a single reviewed transaction by a trusted publisher, explicitly register the verified versions, create draft set A and B with `num01-v1`, link five corresponding versions in order with one point, and publish both. Verify counts, IDs, hashes, set status and permissions before commit.
4. Repeat the preflight after registration. A rerun must compare existing version/set identity and content first: if identical, do nothing; if conflicting, roll back and stop. Never use an upsert that rewrites published data. V11 unique constraints protect against duplicates; they do not replace comparison.
5. Test both A/B rotations, resume, completion, Teacher reads and answer-key secrecy on the isolated copy before proposing any development-database operation.

The integration test creates test-only sets in a disposable cluster; its fixture is not a production registration procedure and was not run against the user's database.

## Result history and role boundaries

V11 has no per-session mastery-level snapshot. Existing legacy sessions have no policy version; their existing NUM-01 result is still computed with the unchanged `Num01MasteryPolicy`. New sessions accept only the `num01-v1` identifier and reject unsupported versions. This avoids applying a newly introduced policy, but cannot prove which policy was historically used or guarantee the old result if that implementation is later changed. Phase 0D must preserve the legacy policy implementation and design a durable per-session outcome/policy snapshot before changing policies; that may require a reviewed forward migration and shared-contract coordination.

Publication requires a separately provisioned trusted publisher; runtime roles must not own schema objects or have publishing rights. V11's PUBLIC revocations do not constrain table owners or superusers. No publication endpoint or role changes are introduced here. Teacher reads remain on existing tables; coordinate any change to score, skill attribution or mastery semantics before modifying Teacher/Parent integrations.

Starting the backend with the database profile automatically runs Flyway. V11 has not been applied to the user's development database by this work; review it before using that profile there. Existing mock matching/sorting payload leaks, recognition-status trust, and production frontend routing remain outside this phase.
