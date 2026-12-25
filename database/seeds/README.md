# Teacher/Parent demo data

The seed is limited to the approved development Supabase database configured in `backend/.env`. It adds demo accounts `demo_kha_tp26_01` through `demo_kha_tp26_30`, a second class for Kha, ten assignments, practice history, repeated NUM-01 error evidence in both classes, one editorial hint use, and eleven assessment snapshots across TuanKha and demo classmates. All synthetic rows carry the `kha_teacher_parent_tp26` marker, a demo username, or a `[DEMO-KHA-TP26]` title.

From the repository root, run a dry-run first:

```powershell
.\database\seeds\run-demo-teacher-parent.ps1 -Mode DryRun
```

Apply the additive seed:

```powershell
.\database\seeds\run-demo-teacher-parent.ps1 -Mode Apply
```

Cleanup reversible demo rows:

```powershell
.\database\seeds\run-demo-teacher-parent.ps1 -Mode Cleanup
```

Preview cleanup without retaining deletions:

```powershell
.\database\seeds\run-demo-teacher-parent.ps1 -Mode CleanupDryRun
```

On first seed, the script creates a random password for the demo student accounts and stores it as `DEMO_KHA_TP26_PASSWORD` in the ignored local `backend/.env`. The value is never printed or committed. Existing accounts Kha, Khanh, and TuanKha are not assigned new passwords or profile values.

Assessment snapshots are immutable. Cleanup intentionally retains their completed sessions, question attempts, snapshots, and mastery rows. It removes pending/rejected demo-derived recommendations only when they have no attached assignment; approved/modified review history and the evidence supporting it remain. It also leaves demo users or assignments in place when later app activity, recommendations, parent links, or external assignment recipients depend on them. No Student/Admin/Auth/AI Tutor/grading behavior or curriculum content is changed.

After the seed, the Teacher Support page already shows one suggested review per wrong question (they are worked out from the latest answers each time the page opens; **Cập nhật** reads them again). The seed does not insert recommendation decisions. The catalog API has no question preview for exercises or assessment sets, so the Teacher library can show exercise titles, formats, and separate selectable questions, but it cannot show the complete child interaction without a future API addition.

The TuanKha practice attempts and snapshots are labelled with the demo marker in stored attempt/snapshot metadata. They are synthetic preview data and must not be treated as real student evidence. The seed does not generate AI Tutor conversations because that module is owned by Như.

## Demo reset (Lớp 1A for `demo_teacher`)

`demo_reset_wipe.sql` + `demo_reset_seed.sql` rebuild one small, readable class for live demos in a **single transaction**. Dates are relative to the day you run it, so run it again on the morning of every demo.

```powershell
.\database\seeds\run-demo-reset.ps1 -Mode DryRun   # prints the report, rolls back
.\database\seeds\run-demo-reset.ps1 -Mode Apply    # commits (do not pipe the output into Select-Object -First)
```

What is wiped: only demo rows — the classes, assignments, attempts, sessions, snapshots, recommendations, AI tutor sessions, parent links and mastery of `demo_teacher` and of the demo students (`demo_hs%`, `demo_kha_tp26_%`, `demo_moi%`) and parents (`demo_parent%`). Real accounts, Kha's own class and its `[DEMO-KHA-TP26]` assignments, and the whole catalogue are untouched. The two immutability triggers are disabled inside the transaction only and re-enabled before it ends.

What is built:

| Account | Story |
| --- | --- |
| `demo_hs01` Gia Hân, `demo_hs02` Minh Khôi | did well: every question answered correctly at the latest attempt, nothing to review |
| `demo_hs03` Bảo Anh | lesson "Đếm đối tượng trong phạm vi 10": 5 questions still wrong; parent child of `demo_parent` |
| `demo_hs04` Tuấn Kiệt, `demo_hs05` Thanh Mai | same lesson: 4 and 6 questions still wrong |
| `demo_hs06` Quốc Huy | lesson "Sắp thứ tự số trong phạm vi 10": 6 questions still wrong (his review is already assigned by the script) |
| `demo_hs07` Khánh Linh | a single wrong practice question in "Đếm đối tượng trong phạm vi 20" |
| `demo_hs08` Nhật Nam | fell behind (3 of 16 pieces of work done), no wrong question |
| `demo_hs09` Thảo Vy | lesson "Đọc số từ 0 đến 10": 4 questions still wrong, relies on hints |
| `demo_hs10`–`demo_hs13` | not in any class: used live for "Thêm học sinh" and for the new class |
| `demo_parent` / `demo_parent2` | parent with one linked child / parent with no child (link by code live) |

A student's **current wrong questions** are the questions whose latest attempt (practice or assessment) is wrong; a correct retry clears them (there are no error codes). Most students retried everything correctly, so only the six students above show up in "Hỗ trợ học sinh" (Overview, Reports and Support all show the same 6). Mastery stays the result of the latest assessment of each skill.

Eight lessons of topics 1 and 2 (NUM-01…NUM-07 and NUM-14) are assigned to the nine students as practice + assessment (16 assignments). **Nothing from topic 3 onwards is assigned**, so assigning "Chục và đơn vị" live raises no similar-assignment warning (BR-19).

Every demo account uses the shared demo password the team already knows; no password is stored in the repository. After the reset, start the backend (`SPRING_PROFILES_ACTIVE=database`), then create the recommendation lists through the real API:

```powershell
$env:DEMO_PASSWORD = '<the shared demo password>'
.\database\seeds\refresh-demo-recommendations.ps1            # lists the suggestions (one per wrong question) and hands Quốc Huy a review assignment with all his wrong ordering questions
.\database\seeds\refresh-demo-recommendations.ps1 -SkipApprove   # only list the suggestions
```

Login is limited to 10 attempts per 15 minutes per account (in memory); restart the backend to clear it.
