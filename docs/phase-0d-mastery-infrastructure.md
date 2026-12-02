# Phase 0D — versioned mastery results

NUM-01 remains the only database-backed skill. V12 adds one immutable aggregate snapshot per completed assessment, linked to its session, student and skill. It stores policy identity/version, level, total/valid/correct/independent/representation counts, normalized score, a bounded JSON aggregate and completion/creation times. Constraints reject inconsistent counts; a trigger requires a completed matching session and another rejects ordinary updates/deletes. No old records are backfilled. Table owners or superusers can bypass controls; deploy with a non-owner least-privilege runtime role and define a separate reviewed legal-erasure procedure. Database privileges are not a substitute for application ownership checks. The score is an aggregate count ratio, not an independently validated educational score.

Completion locks the owned session, grades the pinned questions using the existing dispatcher, resolves the exact registered skill/version, completes the session, inserts its snapshot and updates the existing latest mastery in one transaction. A retry reads the snapshot without regrading or policy re-evaluation. New legacy-path NUM-01 sessions receive `num01-v1` because it is the actual executed policy; pre-V12 completed sessions are never assigned a guessed version. Those without a snapshot keep their old computed display result, which is not verified historical evidence. API shape remains unchanged. Direct correct interactions preserve the existing NUM-01 evidence semantics, not a general guarantee of independence for other skills. Practice does not update mastery. NUM-01 thresholds are unchanged.

The registry resolves `(skill code, version)` exactly and fails closed; only NUM-01 is registered. Valid evidence currently requires all questions gradable. V12 does not introduce recognition reliability validation, role grants, a public policy administration API, or a new educational rule. A checked-in migration will run automatically when the database profile starts: V11/V12 have not been applied to the development database by this task; review and explicitly authorize deployment first.

## Readiness matrix (mock only; none approved for backend activation)

Baseline means at least five submitted answers, at least 80% correct, no hints and at least two representation IDs; near is at least three correct. These are implementation observations, not educational approval. Counts below refer to each mock assessment set. All rows require content/educational approval, server grading and secure answer handling; recognition requires independent validation.

| Skill | Existing mock rule | Questions | Representations / evidence | Limitations and blockers |
|---|---|---:|---|---|
| NUM-02 | Recognition: 10/11 mastered, 8/11 near | 11 | Same speech interaction; no hints | Speech confidence, consent and child pronunciation validation |
| NUM-03 | Recognition: 10/11 mastered, 8/11 near | 11 | Same handwriting interaction; no hints | Handwriting model and child-writing validation |
| NUM-04 | Sequencing baseline; near ≥3 | 5 | ≥2 representations, independent | Validate sequencing content and attribution |
| NUM-05 | Generic counting branch; near ≥3 | 5 | ≥2 representations, all counted, no hints | Independent content review; MC correctness is not necessarily counting evidence |
| NUM-06 | Recognition branch expects 11 same-type answers | 5 | Independent recognition; 10/11 threshold | Five-versus-eleven mismatch; content review and speech validation |
| NUM-07 | Recognition branch expects 11 same-type answers | 5 | Independent recognition | Five-versus-eleven mismatch; mixed matching/writing and handwriting validation; content review |
| NUM-08 | Generic counting branch; near ≥3 | 5 | ≥2 representations, all counted, no hints | Independent content review; sorting is not automatically counting |
| NUM-09 | Baseline | 5 | ≥2 representations, no hints | Approve classification evidence and content |
| NUM-10 | Baseline | 5 | ≥2 representations, no hints | Approve place-value evidence and content |
| NUM-11 | Baseline | 5 | ≥2 representations, no hints | Validate counting evidence |
| NUM-12 | Capped at nearly mastered | 5 | ≥2 representations, no hints | Matching/listening demonstrate recognition, not speaking |
| NUM-13 | Capped at nearly mastered | 5 | ≥2 representations, no hints | Handwriting model not validated on children |
| NUM-14 | Baseline | 5 | ≥2 representations, no hints | Validate comparison evidence |
| NUM-15 | Baseline | 5 | ≥2 representations, no hints | Validate comparison evidence |
| NUM-16 | Baseline | 5 | ≥2 representations, no hints | Validate ordering evidence |

## Coordination and next steps

Teacher/Parent continue reading existing tables and contracts. Coordinate before exposing per-session results: latest mastery differs from assessment history; score, valid-count denominator, direct/independent evidence and policy version have different meanings. Multi-skill attribution, historical unknowns, retention/erasure, privileged tampering and reporting require separate decisions. Phase 0E should address approved skill-specific policies/content, attribution, trusted recognition, deployment privileges and controlled rollout only after independent review. Existing mock rules are not approved production policy.
