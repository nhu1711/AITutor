# NUM-09–16 database integration

This integration maps the existing lessons, materials, eight practice questions and one five-question published assessment set per skill to the learning backend. NUM-09/10 share the tens-and-units topic; NUM-14 belongs to the numbers-to-10 topic; NUM-11/12/13/15/16 belong to the numbers-to-100 topic. Prerequisites remain recommendations rather than locks. Admin assessment-set selection uses the existing validation and version-pinning flow.

V17 is additive and preserves existing attempts, exercise versions and mastery. Matching and sorting keys remain server-side; public listening questions omit the mock fields that directly identify the answer. Practice submissions and hints persist without updating mastery. Completed assessments update a versioned mastery snapshot; sessions and question versions remain pinned.

## Mastery limitations

The provisional five-question rules preserve the mock policy: NUM-09/10/11/14/15/16 require at least four correct answers and two presented representations for `MASTERED`; three correct, or four without both representations, gives `NEARLY_MASTERED`. Fewer than three gives `DEVELOPING`. NUM-12 and NUM-13 are capped at `NEARLY_MASTERED` because recognition of a number name does not establish speech fluency and handwriting recognition is client-reported and unverified. NUM-13 snapshots identify that limitation. Representation counts refer to questions presented, not separately verified correct evidence for each representation. These rules and content require educator review before high-stakes use.

## Rollout status

The user authorized applying V17 to the development database. Before migration, a read-only preflight found no conflicting skill, lesson, material or exercise codes. A custom-format backup was created at `D:\TLCN\aitutor\aitutor-before-v17-20261203-093633.dump` (205252 bytes); `pg_restore --list` read 412 entries. Flyway validated the migrations and applied V17 on 3 December 2026. Read-only checks confirmed eight practice and five assessment questions per skill; existing attempts remained at 21 and mastery rows at zero. No previously applied migration was modified. The database profile automatically runs pending migrations on backend startup.

An isolated PostgreSQL test covers all eight lessons, server grading, hints, practice persistence, ownership, assessment completion, mastery, admin selection and Teacher reads. In an isolated browser session, NUM-09 practice was submitted and remained marked complete after reload; NUM-12 listening was submitted, and its instructions and feedback were checked. Real-device touch and handwriting recognition accuracy have not been validated.
