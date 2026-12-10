# Phase 0C.1: Versioned assessment schema

V11 adds `exercise_version_publications`, `assessment_question_sets`, and `assessment_set_questions`; new session metadata is nullable for legacy records. It does not register or rewrite legacy versions, assign historical sessions to sets, change grading/mastery, or activate new skills. NUM-01 continues using its existing selection path until a later phase.

The `aitutor.publish_exercise_version(bigint)` function serializes changes per exercise and registers a current published version. Publication history protects published versions from updates or deletion. A question set starts as DRAFT, can be published only with a contiguous nonempty ordered set of published exercise versions and positive points, and can then only transition to RETIRED. Published set content and policy version are immutable; retired sets cannot start new versioned sessions. New session metadata and copied questions are validated against the set. Existing sessions with null metadata retain their old path.

First publication performs a no-value-change update of the version row inside the publishing transaction. This preserves its contents while creating an MVCC conflict for an editor using an older repeatable-read snapshot. Concurrent editing or publication can fail with a serialization or deadlock error; the future publishing client must retry the whole transaction where appropriate.

No legacy version is automatically published. A separately reviewed registration procedure and set-selection implementation are required in later phases. Published-version immutability begins only after explicit registration; this migration does not prove pre-registration content was never modified. The versioned session-question trigger protects direct changes, but existing schema still allows deleting a session that has no referencing attempts; retention/deletion policy requires separate design.

## Publication access and deployment

V11 revokes PUBLIC access to the new tables and publishing function. PostgreSQL table owners, superusers, and roles with explicitly granted privileges can still bypass the intended trust boundary, including owner ability to alter triggers or direct publication-table writes. Deployment must use distinct migration-owner, trusted content-publisher, and application runtime roles; grant the publisher only the reviewed publishing/table privileges and grant the runtime only those reads and session writes required later. The existing project role setup does not establish this separation. Do not grant publication privileges to a student-facing runtime role. Deployment permissions must be reviewed before enabling versioned content.

Student APIs are unchanged and do not expose the new tables. Existing mock matching/sorting payload leaks remain a separate Phase 0E concern. Coordinate any future shared schema or Teacher/Parent API semantic changes with the other developer.

## Isolated migration tests

`VersionedAssessmentMigrationTest` is opt-in. It requires an independently created disposable PostgreSQL cluster listening on localhost, with cluster name `aitutor_v11_disposable`, database superuser `isolated_admin`, and explicit `AITUTOR_V11_DISPOSABLE_PORT` and `AITUTOR_V11_DISPOSABLE_DATADIR` environment variables. The data directory must be inside a directory named `aitutor_v11_disposable_*`; the test checks PostgreSQL's reported data directory, cluster name and user before creating randomly named `aitutor_v11_test_*` databases. It runs V1–V11 only on those databases and does not read `backend/.env` or drop databases. Never point it at a development or shared instance. Without the opt-in variables it is skipped.

Example after independently starting a disposable cluster and setting both variables in the shell:

```text
cd backend
mvn -o -Dtest=VersionedAssessmentMigrationTest test
```

The Flyway version in the current project warns that PostgreSQL 18 is newer than its tested support. Repeat migration validation against the project's intended PostgreSQL version before deployment. V11 must be reviewed and tested before any application startup against an existing database because the `database` profile enables Flyway automatically.
