-- Remove only reversible demo rows. Assessment snapshots/sessions and their
-- question attempts are intentionally retained because snapshots are immutable.
DO $cleanup$
DECLARE
  v_teacher_id bigint;
  v_class_b_id bigint;
BEGIN
  SELECT id INTO v_teacher_id FROM aitutor.users WHERE username = 'Kha' AND role = 'TEACHER';

  -- Remove only unassigned pending/rejected recommendations that still point
  -- to this seed's NUM-01 evidence. Approved/modified review history stays.
  DELETE FROM aitutor.recommendations r
  WHERE r.teacher_id = v_teacher_id
    AND r.status IN ('PENDING', 'REJECTED')
    AND r.assignment_id IS NULL
    AND r.student_id IN (
      SELECT id FROM aitutor.users WHERE username LIKE 'demo_kha_tp26_%'
    )
    AND EXISTS (
      SELECT 1
      FROM aitutor.error_evidences ee
      JOIN aitutor.attempts a ON a.id = ee.attempt_id
      JOIN aitutor.error_type_skills ets ON ets.error_type_id = ee.error_type_id
      WHERE a.student_id = r.student_id
        AND a.answer_data->>'demoSeed' = 'kha_teacher_parent_tp26'
        AND ets.skill_id = r.skill_id
    );

  DELETE FROM aitutor.attempts a
  WHERE a.context = 'PRACTICE'
    AND a.answer_data->>'demoSeed' = 'kha_teacher_parent_tp26'
    AND NOT EXISTS (
      SELECT 1
      FROM aitutor.recommendations r
      JOIN aitutor.exercise_skills es ON es.exercise_id = a.exercise_id AND es.skill_id = r.skill_id
      WHERE r.teacher_id = v_teacher_id AND r.student_id = a.student_id
        AND r.status IN ('ACCEPTED', 'MODIFIED') AND r.assignment_id IS NOT NULL
    );

  -- Keep a demo assignment intact if it has acquired non-demo activity or users.
  WITH safe_assignments AS (
    SELECT a.id
    FROM aitutor.assignments a
    WHERE a.teacher_id = v_teacher_id
      AND left(a.title, length('[DEMO-KHA-TP26]')) = '[DEMO-KHA-TP26]'
      AND NOT EXISTS (
        SELECT 1 FROM aitutor.attempts t
        WHERE t.assignment_id = a.id AND t.answer_data->>'demoSeed' IS DISTINCT FROM 'kha_teacher_parent_tp26'
      )
      AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_sessions s WHERE s.assignment_id = a.id)
      AND NOT EXISTS (
        SELECT 1 FROM aitutor.assignment_students ast
        JOIN aitutor.users u ON u.id = ast.student_id
        WHERE ast.assignment_id = a.id
          AND u.username <> 'TuanKha'
          AND u.username NOT LIKE 'demo_kha_tp26_%'
      )
  )
  DELETE FROM aitutor.assignment_students ast
  WHERE ast.assignment_id IN (SELECT id FROM safe_assignments);

  WITH safe_assignments AS (
    SELECT a.id
    FROM aitutor.assignments a
    WHERE a.teacher_id = v_teacher_id
      AND left(a.title, length('[DEMO-KHA-TP26]')) = '[DEMO-KHA-TP26]'
      AND NOT EXISTS (SELECT 1 FROM aitutor.attempts t WHERE t.assignment_id = a.id)
      AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_sessions s WHERE s.assignment_id = a.id)
      AND NOT EXISTS (
        SELECT 1 FROM aitutor.assignment_students ast
        JOIN aitutor.users u ON u.id = ast.student_id
        WHERE ast.assignment_id = a.id
          AND u.username <> 'TuanKha'
          AND u.username NOT LIKE 'demo_kha_tp26_%'
      )
  )
  DELETE FROM aitutor.assignment_items i
  WHERE i.assignment_id IN (SELECT id FROM safe_assignments);

  DELETE FROM aitutor.assignments a
  WHERE a.teacher_id = v_teacher_id
    AND left(a.title, length('[DEMO-KHA-TP26]')) = '[DEMO-KHA-TP26]'
    AND NOT EXISTS (SELECT 1 FROM aitutor.attempts t WHERE t.assignment_id = a.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_sessions s WHERE s.assignment_id = a.id)
    AND NOT EXISTS (
      SELECT 1 FROM aitutor.assignment_students ast
      JOIN aitutor.users u ON u.id = ast.student_id
      WHERE ast.assignment_id = a.id
        AND u.username <> 'TuanKha'
        AND u.username NOT LIKE 'demo_kha_tp26_%'
    );

  SELECT id INTO v_class_b_id FROM aitutor.classrooms
  WHERE teacher_id = v_teacher_id AND class_code = 'DEMO-KHA-TP26-1B';

  DELETE FROM aitutor.classroom_students cs
  WHERE cs.student_id IN (
    SELECT id FROM aitutor.users WHERE username LIKE 'demo_kha_tp26_%'
  )
    AND cs.classroom_id IN (
      SELECT id FROM aitutor.classrooms
      WHERE teacher_id = v_teacher_id AND class_code = 'C-bffc8350184a4cd4'
    )
    AND NOT EXISTS (
      SELECT 1 FROM aitutor.recommendations r
      WHERE r.classroom_id = cs.classroom_id AND r.student_id = cs.student_id
    );

  DELETE FROM aitutor.classroom_students cs
  WHERE cs.student_id IN (
    SELECT id FROM aitutor.users WHERE username LIKE 'demo_kha_tp26_%'
  ) AND cs.classroom_id = v_class_b_id
    AND NOT EXISTS (
      SELECT 1 FROM aitutor.recommendations r
      WHERE r.classroom_id = cs.classroom_id AND r.student_id = cs.student_id
    );

  DELETE FROM aitutor.classrooms c
  WHERE c.id = v_class_b_id
    AND NOT EXISTS (SELECT 1 FROM aitutor.classroom_students cs WHERE cs.classroom_id = c.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.assignments a WHERE a.classroom_id = c.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.recommendations r WHERE r.classroom_id = c.id);

  -- A demo account is removed only if no later app activity or external link uses it.
  DELETE FROM aitutor.users u
  WHERE u.username LIKE 'demo_kha_tp26_%'
    AND NOT EXISTS (SELECT 1 FROM aitutor.classroom_students cs WHERE cs.student_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.assignment_students ast WHERE ast.student_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.attempts a WHERE a.student_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_sessions s WHERE s.student_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_set_selections s WHERE s.selected_by = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.mastery m WHERE m.student_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.learning_events e WHERE e.student_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.ai_generations g WHERE g.student_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.ai_tutor_sessions s WHERE s.student_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.parent_student_links l WHERE l.student_id = u.id OR l.parent_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.parent_link_codes l WHERE l.student_id = u.id OR l.redeemed_by_parent_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.recommendations r WHERE r.student_id = u.id OR r.teacher_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.classrooms c WHERE c.teacher_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.assignments a WHERE a.teacher_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessments a WHERE a.created_by_teacher_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.audit_logs a WHERE a.actor_user_id = u.id OR a.target_user_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM aitutor.auth_identities a WHERE a.user_id = u.id);
END
$cleanup$;
