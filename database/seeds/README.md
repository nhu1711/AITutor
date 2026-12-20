# Teacher/Parent demo data

The seed is limited to the approved development Supabase database configured in `backend/.env`. It adds demo accounts `demo_kha_tp26_01` through `demo_kha_tp26_19`, a second class for Kha, four assignments, practice history, repeated NUM-01 error evidence, one editorial hint use, and four assessment snapshots for TuanKha. All synthetic rows carry the `kha_teacher_parent_tp26` marker, a demo username, or a `[DEMO-KHA-TP26]` title.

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

The TuanKha practice attempts and snapshots are labelled with the demo marker in stored attempt/snapshot metadata. They are synthetic preview data and must not be treated as real student evidence. The seed does not generate AI Tutor conversations because that module is owned by Như.
