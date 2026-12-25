-- Removes the whole Teacher/Parent demo universe so demo_reset_seed.sql can rebuild it.
-- Scope (and nothing else):
--   * every classroom of demo_teacher and the old "DEMO Kha" classroom,
--   * every assignment of those classrooms or of demo_teacher,
--   * every demo student (demo_hs*, demo_kha_tp26_*, demo_moi*) and all data they own,
--   * teacher-made assessments of demo_teacher, recommendations, parent links of demo parents.
-- Real accounts (Kha, TranNhu, ToNhu, TuanKha, Khanh, admin) and the whole catalogue are untouched.
-- Assessment snapshots and versioned session questions are immutable by design; their guard
-- triggers are switched off only inside this transaction, only for demo rows, then switched on again.
DO $wipe$
DECLARE
  v_teacher bigint;
  v_deleted bigint;
BEGIN
  SELECT id INTO v_teacher FROM aitutor.users
  WHERE username = 'demo_teacher' AND role = 'TEACHER';
  IF v_teacher IS NULL THEN
    RAISE EXCEPTION 'demo_teacher was not found; nothing was wiped';
  END IF;

  CREATE TEMP TABLE demo_wipe_students ON COMMIT DROP AS
    SELECT id FROM aitutor.users
    WHERE role = 'STUDENT' AND (username LIKE 'demo\_hs%' ESCAPE '\'
       OR username LIKE 'demo\_kha\_tp26\_%' ESCAPE '\'
       OR username LIKE 'demo\_moi%' ESCAPE '\');
  CREATE TEMP TABLE demo_wipe_parents ON COMMIT DROP AS
    SELECT id FROM aitutor.users WHERE role = 'PARENT' AND username LIKE 'demo\_parent%' ESCAPE '\';
  CREATE TEMP TABLE demo_wipe_classes ON COMMIT DROP AS
    SELECT id FROM aitutor.classrooms
    WHERE teacher_id = v_teacher OR class_code = 'DEMO-KHA-TP26-1B';
  CREATE TEMP TABLE demo_wipe_assignments ON COMMIT DROP AS
    SELECT id FROM aitutor.assignments
    WHERE teacher_id = v_teacher OR classroom_id IN (SELECT id FROM demo_wipe_classes);
  CREATE TEMP TABLE demo_wipe_attempts ON COMMIT DROP AS
    SELECT id FROM aitutor.attempts
    WHERE student_id IN (SELECT id FROM demo_wipe_students)
       OR assignment_id IN (SELECT id FROM demo_wipe_assignments);
  CREATE TEMP TABLE demo_wipe_sessions ON COMMIT DROP AS
    SELECT id FROM aitutor.assessment_sessions
    WHERE student_id IN (SELECT id FROM demo_wipe_students)
       OR assignment_id IN (SELECT id FROM demo_wipe_assignments);

  DELETE FROM aitutor.recommendations
  WHERE teacher_id = v_teacher
     OR classroom_id IN (SELECT id FROM demo_wipe_classes)
     OR student_id IN (SELECT id FROM demo_wipe_students);

  DELETE FROM aitutor.ai_generations
  WHERE student_id IN (SELECT id FROM demo_wipe_students)
     OR attempt_id IN (SELECT id FROM demo_wipe_attempts);
  DELETE FROM aitutor.ai_tutor_sessions
  WHERE student_id IN (SELECT id FROM demo_wipe_students)
     OR attempt_id IN (SELECT id FROM demo_wipe_attempts);
  DELETE FROM aitutor.learning_events WHERE student_id IN (SELECT id FROM demo_wipe_students);

  ALTER TABLE aitutor.assessment_result_snapshots DISABLE TRIGGER assessment_result_immutable;
  ALTER TABLE aitutor.assessment_session_questions DISABLE TRIGGER guard_versioned_session_question;

  DELETE FROM aitutor.assessment_result_snapshots
  WHERE session_id IN (SELECT id FROM demo_wipe_sessions);
  DELETE FROM aitutor.attempts WHERE id IN (SELECT id FROM demo_wipe_attempts);
  DELETE FROM aitutor.attempts WHERE assessment_session_id IN (SELECT id FROM demo_wipe_sessions);
  DELETE FROM aitutor.assessment_sessions WHERE id IN (SELECT id FROM demo_wipe_sessions);

  ALTER TABLE aitutor.assessment_session_questions ENABLE TRIGGER guard_versioned_session_question;
  ALTER TABLE aitutor.assessment_result_snapshots ENABLE TRIGGER assessment_result_immutable;

  DELETE FROM aitutor.assignment_students WHERE student_id IN (SELECT id FROM demo_wipe_students);
  DELETE FROM aitutor.assignments WHERE id IN (SELECT id FROM demo_wipe_assignments);
  DELETE FROM aitutor.classrooms WHERE id IN (SELECT id FROM demo_wipe_classes);
  DELETE FROM aitutor.assessments WHERE created_by_teacher_id = v_teacher;

  DELETE FROM aitutor.parent_link_codes
  WHERE student_id IN (SELECT id FROM demo_wipe_students)
     OR redeemed_by_parent_id IN (SELECT id FROM demo_wipe_parents);
  DELETE FROM aitutor.parent_student_links
  WHERE student_id IN (SELECT id FROM demo_wipe_students)
     OR parent_id IN (SELECT id FROM demo_wipe_parents);
  DELETE FROM aitutor.mastery WHERE student_id IN (SELECT id FROM demo_wipe_students);

  -- demo_hs01..13 and demo_parent are kept as accounts (same login, same password); the rest go.
  DELETE FROM aitutor.users
  WHERE id IN (SELECT id FROM demo_wipe_students)
    AND username NOT IN ('demo_hs01','demo_hs02','demo_hs03','demo_hs04','demo_hs05','demo_hs06',
                         'demo_hs07','demo_hs08','demo_hs09','demo_hs10','demo_hs11','demo_hs12','demo_hs13');
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RAISE NOTICE 'wipe: % demo student accounts removed', v_deleted;
END
$wipe$;
