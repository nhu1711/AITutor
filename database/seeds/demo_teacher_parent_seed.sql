-- Additive Teacher/Parent demo data. The runner wraps this block in a transaction.
-- Every inserted demo row is identified by the username/title/JSON marker below.
DO $seed$
DECLARE
  v_marker constant text := 'kha_teacher_parent_tp26';
  v_demo_class_code constant text := 'DEMO-KHA-TP26-1B';
  v_assignment_prefix constant text := '[DEMO-KHA-TP26]';
  v_teacher_id bigint;
  v_parent_id bigint;
  v_tuan_id bigint;
  v_grade_id bigint;
  v_class_a_id bigint;
  v_class_b_id bigint;
  v_demo_ids bigint[] := ARRAY[]::bigint[];
  v_names text[] := ARRAY[
    'Bé An · demo 01', 'Bé Bình · demo 02', 'Bé Chi · demo 03',
    'Bé Duy · demo 04', 'Bé Hà · demo 05', 'Bé Huy · demo 06',
    'Bé Lan · demo 07', 'Bé Minh · demo 08', 'Bé My · demo 09',
    'Bé Nam · demo 10', 'Bé Ngọc · demo 11', 'Bé Phúc · demo 12',
    'Bé Vy · demo 13', 'Bé Bảo · demo 14', 'Bé Cường · demo 15',
    'Bé Diệp · demo 16', 'Bé Giang · demo 17', 'Bé Khôi · demo 18',
    'Bé Mai · demo 19', 'Bé Nhi', 'Bé Oanh', 'Bé Phương',
    'Bé Quân', 'Bé Sơn', 'Bé Thảo', 'Bé Trang', 'Bé Uyên',
    'Bé Việt', 'Bé Xuân', 'Bé Yến'
  ];
  v_index integer;
  v_user_id bigint;
  v_class_a_assignment bigint;
  v_class_a_next_assignment bigint;
  v_class_a_assessment bigint;
  v_class_b_assignment bigint;
  v_num01 record;
  v_num02 record;
  v_num03 record;
  v_num04 record;
  v_num05 record;
  v_num06 record;
  v_ops01 record;
  v_ops02 record;
  v_practice record;
  v_hint record;
  v_attempt_id bigint;
  v_attempt_number integer;
  v_error_type_id bigint;
  v_error_index integer;
  v_error_key text;
  v_error_days integer;
  v_assessment record;
  v_set record;
  v_session_id bigint;
  v_session_attempt_number integer;
  v_total integer;
  v_representation_count integer;
  v_max_score numeric;
  v_earned_score numeric;
  v_completed_at timestamptz;
  v_extra record;
  v_extra_assignment_id bigint;
  v_extra_student record;
  v_error_student_id bigint;
BEGIN
  SELECT id INTO v_teacher_id FROM aitutor.users
  WHERE username = 'Kha' AND role = 'TEACHER' AND status = 'ACTIVE';
  SELECT id INTO v_parent_id FROM aitutor.users
  WHERE username = 'Khanh' AND role = 'PARENT' AND status = 'ACTIVE';
  SELECT id INTO v_tuan_id FROM aitutor.users
  WHERE username = 'TuanKha' AND role = 'STUDENT' AND status = 'ACTIVE';
  SELECT id INTO v_grade_id FROM aitutor.grades WHERE grade_number = 1;

  IF v_teacher_id IS NULL OR v_parent_id IS NULL OR v_tuan_id IS NULL OR v_grade_id IS NULL THEN
    RAISE EXCEPTION 'Required demo accounts or Grade 1 were not found; no seed was applied';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM aitutor.parent_student_links
    WHERE parent_id = v_parent_id AND student_id = v_tuan_id
  ) THEN
    RAISE EXCEPTION 'Khanh is not linked to TuanKha; refusing to change parent links';
  END IF;

  SELECT id INTO v_class_a_id FROM aitutor.classrooms
  WHERE teacher_id = v_teacher_id AND class_code = 'C-bffc8350184a4cd4' AND grade_id = v_grade_id;
  IF v_class_a_id IS NULL THEN
    RAISE EXCEPTION 'Kha classroom 1A was not found; refusing to create a substitute class';
  END IF;

  FOR v_index IN 1..30 LOOP
    INSERT INTO aitutor.users(
      username, email, password_hash, full_name, role, status, grade_id,
      email_verified_at, teacher_approval_status
    ) VALUES (
      'demo_kha_tp26_' || lpad(v_index::text, 2, '0'),
      'demo.kha.tp26.' || lpad(v_index::text, 2, '0') || '@example.invalid',
      '__DEMO_BCRYPT__', v_names[v_index], 'STUDENT', 'ACTIVE', v_grade_id,
      now(), 'NOT_APPLICABLE'
    ) ON CONFLICT (username) DO NOTHING;

    SELECT id INTO v_user_id FROM aitutor.users
    WHERE username = 'demo_kha_tp26_' || lpad(v_index::text, 2, '0')
      AND role = 'STUDENT' AND status = 'ACTIVE';
    IF v_user_id IS NULL THEN
      RAISE EXCEPTION 'Demo student % exists with an incompatible account state', v_index;
    END IF;
    v_demo_ids := array_append(v_demo_ids, v_user_id);
  END LOOP;

  INSERT INTO aitutor.classrooms(name, class_code, grade_id, teacher_id, school_year)
  VALUES ('DEMO Kha · Lớp 1B', v_demo_class_code, v_grade_id, v_teacher_id, '2026-2027')
  ON CONFLICT (class_code) DO NOTHING;
  SELECT id INTO v_class_b_id FROM aitutor.classrooms
  WHERE class_code = v_demo_class_code AND teacher_id = v_teacher_id AND grade_id = v_grade_id;
  IF v_class_b_id IS NULL THEN
    RAISE EXCEPTION 'Demo class code is already owned by a different account';
  END IF;

  FOR v_index IN 1..13 LOOP
    INSERT INTO aitutor.classroom_students(classroom_id, student_id)
    VALUES (v_class_a_id, v_demo_ids[v_index]) ON CONFLICT DO NOTHING;
  END LOOP;
  FOR v_index IN 14..30 LOOP
    INSERT INTO aitutor.classroom_students(classroom_id, student_id)
    VALUES (v_class_b_id, v_demo_ids[v_index]) ON CONFLICT DO NOTHING;
  END LOOP;

  SELECT e.id exercise_id, ev.id version_id, le.lesson_id, ev.answer_key
  INTO v_num01
  FROM aitutor.exercises e
  JOIN aitutor.exercise_versions ev ON ev.exercise_id = e.id
  JOIN aitutor.lesson_exercises le ON le.exercise_id = e.id
  WHERE e.code = 'EX-N01-01' AND e.status = 'APPROVED'
  ORDER BY ev.version_number DESC, le.lesson_id LIMIT 1;

  SELECT e.id exercise_id, ev.id version_id, le.lesson_id, ev.answer_key
  INTO v_num02
  FROM aitutor.exercises e
  JOIN aitutor.exercise_skills es ON es.exercise_id = e.id
  JOIN aitutor.skills s ON s.id = es.skill_id AND s.code = 'NUM-02'
  JOIN aitutor.lesson_exercises le ON le.exercise_id = e.id
  JOIN aitutor.exercise_versions ev ON ev.exercise_id = e.id
  JOIN aitutor.exercise_version_publications ep ON ep.exercise_version_id = ev.id AND ep.is_current
  WHERE e.status = 'APPROVED'
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_set_questions q WHERE q.exercise_id = e.id)
  ORDER BY e.id LIMIT 1;

  SELECT e.id exercise_id, ev.id version_id, le.lesson_id, ev.answer_key
  INTO v_num03
  FROM aitutor.exercises e
  JOIN aitutor.exercise_skills es ON es.exercise_id = e.id
  JOIN aitutor.skills s ON s.id = es.skill_id AND s.code = 'NUM-03'
  JOIN aitutor.lesson_exercises le ON le.exercise_id = e.id
  JOIN aitutor.exercise_versions ev ON ev.exercise_id = e.id
  JOIN aitutor.exercise_version_publications ep ON ep.exercise_version_id = ev.id AND ep.is_current
  WHERE e.status = 'APPROVED'
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_set_questions q WHERE q.exercise_id = e.id)
  ORDER BY e.id LIMIT 1;

  SELECT e.id exercise_id, ev.id version_id, le.lesson_id, ev.answer_key
  INTO v_num04
  FROM aitutor.exercises e
  JOIN aitutor.exercise_skills es ON es.exercise_id = e.id
  JOIN aitutor.skills s ON s.id = es.skill_id AND s.code = 'NUM-04'
  JOIN aitutor.lesson_exercises le ON le.exercise_id = e.id
  JOIN aitutor.exercise_versions ev ON ev.exercise_id = e.id
  JOIN aitutor.exercise_version_publications ep ON ep.exercise_version_id = ev.id AND ep.is_current
  WHERE e.status = 'APPROVED'
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_set_questions q WHERE q.exercise_id = e.id)
  ORDER BY e.id LIMIT 1;

  SELECT e.id exercise_id, ev.id version_id, le.lesson_id, ev.answer_key
  INTO v_num05
  FROM aitutor.exercises e
  JOIN aitutor.exercise_skills es ON es.exercise_id = e.id
  JOIN aitutor.skills s ON s.id = es.skill_id AND s.code = 'NUM-05'
  JOIN aitutor.lesson_exercises le ON le.exercise_id = e.id
  JOIN aitutor.exercise_versions ev ON ev.exercise_id = e.id
  JOIN aitutor.exercise_version_publications ep ON ep.exercise_version_id = ev.id AND ep.is_current
  WHERE e.status = 'APPROVED'
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_set_questions q WHERE q.exercise_id = e.id)
  ORDER BY e.id LIMIT 1;

  SELECT e.id exercise_id, ev.id version_id, le.lesson_id, ev.answer_key
  INTO v_num06
  FROM aitutor.exercises e
  JOIN aitutor.exercise_skills es ON es.exercise_id = e.id
  JOIN aitutor.skills s ON s.id = es.skill_id AND s.code = 'NUM-06'
  JOIN aitutor.lesson_exercises le ON le.exercise_id = e.id
  JOIN aitutor.exercise_versions ev ON ev.exercise_id = e.id
  JOIN aitutor.exercise_version_publications ep ON ep.exercise_version_id = ev.id AND ep.is_current
  WHERE e.status = 'APPROVED'
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_set_questions q WHERE q.exercise_id = e.id)
  ORDER BY e.id LIMIT 1;

  SELECT e.id exercise_id, ev.id version_id, le.lesson_id, ev.answer_key
  INTO v_ops01
  FROM aitutor.exercises e
  JOIN aitutor.exercise_skills es ON es.exercise_id = e.id
  JOIN aitutor.skills s ON s.id = es.skill_id AND s.code = 'OPS-01'
  JOIN aitutor.lesson_exercises le ON le.exercise_id = e.id
  JOIN aitutor.exercise_versions ev ON ev.exercise_id = e.id
  JOIN aitutor.exercise_version_publications ep ON ep.exercise_version_id = ev.id AND ep.is_current
  WHERE e.status = 'APPROVED'
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_set_questions q WHERE q.exercise_id = e.id)
  ORDER BY e.id LIMIT 1;

  SELECT e.id exercise_id, ev.id version_id, le.lesson_id, ev.answer_key
  INTO v_ops02
  FROM aitutor.exercises e
  JOIN aitutor.exercise_skills es ON es.exercise_id = e.id
  JOIN aitutor.skills s ON s.id = es.skill_id AND s.code = 'OPS-02'
  JOIN aitutor.lesson_exercises le ON le.exercise_id = e.id
  JOIN aitutor.exercise_versions ev ON ev.exercise_id = e.id
  JOIN aitutor.exercise_version_publications ep ON ep.exercise_version_id = ev.id AND ep.is_current
  WHERE e.status = 'APPROVED'
    AND NOT EXISTS (SELECT 1 FROM aitutor.assessment_set_questions q WHERE q.exercise_id = e.id)
  ORDER BY e.id LIMIT 1;

  IF v_num01.exercise_id IS NULL OR v_num02.exercise_id IS NULL OR v_num03.exercise_id IS NULL
     OR v_num04.exercise_id IS NULL OR v_num05.exercise_id IS NULL OR v_num06.exercise_id IS NULL
     OR v_ops01.exercise_id IS NULL OR v_ops02.exercise_id IS NULL THEN
    RAISE EXCEPTION 'A published practice exercise could not be selected; no seed was applied';
  END IF;

  SELECT id INTO v_class_a_assignment FROM aitutor.assignments
  WHERE teacher_id = v_teacher_id AND classroom_id = v_class_a_id
    AND title = v_assignment_prefix || ' Luyện đếm quá hạn';
  IF v_class_a_assignment IS NULL THEN
    INSERT INTO aitutor.assignments(teacher_id, classroom_id, title, description,
      assignment_type, status, assigned_at, available_from, due_at)
    VALUES (v_teacher_id, v_class_a_id, v_assignment_prefix || ' Luyện đếm quá hạn',
      'Bài luyện tập trình diễn; có bạn đã nộp và có bạn cần được nhắc.',
      'PRACTICE', 'PUBLISHED', now() - interval '20 days', now() - interval '20 days', now() - interval '5 days')
    RETURNING id INTO v_class_a_assignment;
  END IF;

  SELECT id INTO v_class_a_next_assignment FROM aitutor.assignments
  WHERE teacher_id = v_teacher_id AND classroom_id = v_class_a_id
    AND title = v_assignment_prefix || ' Luyện đọc số sắp tới hạn';
  IF v_class_a_next_assignment IS NULL THEN
    INSERT INTO aitutor.assignments(teacher_id, classroom_id, title, description,
      assignment_type, status, assigned_at, available_from, due_at)
    VALUES (v_teacher_id, v_class_a_id, v_assignment_prefix || ' Luyện đọc số sắp tới hạn',
      'Bài luyện tập trình diễn, hạn còn hai ngày.',
      'PRACTICE', 'PUBLISHED', now() - interval '4 days', now() - interval '4 days', now() + interval '2 days')
    RETURNING id INTO v_class_a_next_assignment;
  END IF;

  SELECT id INTO v_class_a_assessment FROM aitutor.assignments
  WHERE teacher_id = v_teacher_id AND classroom_id = v_class_a_id
    AND title = v_assignment_prefix || ' Kiểm tra đọc số';
  IF v_class_a_assessment IS NULL THEN
    INSERT INTO aitutor.assignments(teacher_id, classroom_id, title, description,
      assignment_type, status, assigned_at, available_from, due_at)
    VALUES (v_teacher_id, v_class_a_id, v_assignment_prefix || ' Kiểm tra đọc số',
      'Bài đánh giá trình diễn; hạn nộp còn sáu ngày.',
      'ASSESSMENT', 'PUBLISHED', now() - interval '12 days', now() - interval '12 days', now() + interval '6 days')
    RETURNING id INTO v_class_a_assessment;
  END IF;

  SELECT id INTO v_class_b_assignment FROM aitutor.assignments
  WHERE teacher_id = v_teacher_id AND classroom_id = v_class_b_id
    AND title = v_assignment_prefix || ' Luyện phép tính';
  IF v_class_b_assignment IS NULL THEN
    INSERT INTO aitutor.assignments(teacher_id, classroom_id, title, description,
      assignment_type, status, assigned_at, available_from, due_at)
    VALUES (v_teacher_id, v_class_b_id, v_assignment_prefix || ' Luyện phép tính',
      'Bài luyện phép tính trình diễn, hạn còn một ngày.',
      'PRACTICE', 'PUBLISHED', now() - interval '6 days', now() - interval '6 days', now() + interval '1 day')
    RETURNING id INTO v_class_b_assignment;
  END IF;

  INSERT INTO aitutor.assignment_items(assignment_id, exercise_id, order_index)
  SELECT v_class_a_assignment, v_num01.exercise_id, 1
  WHERE NOT EXISTS (SELECT 1 FROM aitutor.assignment_items i WHERE i.assignment_id = v_class_a_assignment AND i.order_index = 1);
  INSERT INTO aitutor.assignment_items(assignment_id, exercise_id, order_index)
  SELECT v_class_a_next_assignment, v_num02.exercise_id, 1
  WHERE NOT EXISTS (SELECT 1 FROM aitutor.assignment_items i WHERE i.assignment_id = v_class_a_next_assignment AND i.order_index = 1);
  INSERT INTO aitutor.assignment_items(assignment_id, assessment_id, order_index)
  SELECT v_class_a_assessment, a.id, 1 FROM aitutor.assessments a
  WHERE a.code = 'assessment-skill-num-02' AND a.status = 'PUBLISHED'
    AND NOT EXISTS (SELECT 1 FROM aitutor.assignment_items i WHERE i.assignment_id = v_class_a_assessment AND i.order_index = 1);
  INSERT INTO aitutor.assignment_items(assignment_id, exercise_id, order_index)
  SELECT v_class_b_assignment, v_ops01.exercise_id, 1
  WHERE NOT EXISTS (SELECT 1 FROM aitutor.assignment_items i WHERE i.assignment_id = v_class_b_assignment AND i.order_index = 1);

  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status, completed_at)
  VALUES (v_class_a_assignment, v_tuan_id, 'COMPLETED', now() - interval '18 days')
  ON CONFLICT DO NOTHING;
  FOR v_index IN 1..3 LOOP
    INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
    VALUES (v_class_a_assignment, v_demo_ids[v_index], 'ASSIGNED') ON CONFLICT DO NOTHING;
  END LOOP;
  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
  VALUES (v_class_a_assignment, v_demo_ids[4], 'IN_PROGRESS') ON CONFLICT DO NOTHING;
  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
  VALUES (v_class_a_assignment, v_demo_ids[5], 'ASSIGNED') ON CONFLICT DO NOTHING;

  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
  VALUES (v_class_a_next_assignment, v_tuan_id, 'ASSIGNED') ON CONFLICT DO NOTHING;
  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status, completed_at)
  VALUES (v_class_a_next_assignment, v_demo_ids[5], 'COMPLETED', now() - interval '2 days')
  ON CONFLICT DO NOTHING;
  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
  VALUES (v_class_a_next_assignment, v_demo_ids[6], 'IN_PROGRESS') ON CONFLICT DO NOTHING;
  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
  VALUES (v_class_a_next_assignment, v_demo_ids[7], 'ASSIGNED') ON CONFLICT DO NOTHING;

  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
  VALUES (v_class_a_assessment, v_tuan_id, 'ASSIGNED') ON CONFLICT DO NOTHING;
  FOR v_index IN 8..13 LOOP
    INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
    VALUES (v_class_a_assessment, v_demo_ids[v_index], 'ASSIGNED') ON CONFLICT DO NOTHING;
  END LOOP;

  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status, completed_at)
  VALUES (v_class_b_assignment, v_demo_ids[14], 'COMPLETED', now() - interval '3 days')
  ON CONFLICT DO NOTHING;
  INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
  VALUES (v_class_b_assignment, v_demo_ids[15], 'IN_PROGRESS') ON CONFLICT DO NOTHING;
  FOR v_index IN 16..19 LOOP
    INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
    VALUES (v_class_b_assignment, v_demo_ids[v_index], 'ASSIGNED') ON CONFLICT DO NOTHING;
  END LOOP;

  -- Six more one-question practice assignments make both classes useful to review.
  -- Recipients are restricted to the named demo accounts and demo_kha_* students.
  FOR v_extra IN
    SELECT * FROM (VALUES
      ('Cùng chọn số đúng'::text, v_class_a_id, v_num03.exercise_id, v_num03.version_id, v_num03.lesson_id, v_num03.answer_key, 9),
      ('Sắp xếp các số'::text, v_class_a_id, v_num04.exercise_id, v_num04.version_id, v_num04.lesson_id, v_num04.answer_key, 4),
      ('Đếm đến 20'::text, v_class_a_id, v_num05.exercise_id, v_num05.version_id, v_num05.lesson_id, v_num05.answer_key, -3),
      ('Cùng đếm đồ vật'::text, v_class_b_id, v_num01.exercise_id, v_num01.version_id, v_num01.lesson_id, v_num01.answer_key, 8),
      ('Em đọc số'::text, v_class_b_id, v_num02.exercise_id, v_num02.version_id, v_num02.lesson_id, v_num02.answer_key, 3),
      ('Luyện phép cộng'::text, v_class_b_id, v_ops02.exercise_id, v_ops02.version_id, v_ops02.lesson_id, v_ops02.answer_key, -2)
    ) AS x(title, class_id, exercise_id, version_id, lesson_id, answer_key, days_until_due)
  LOOP
    SELECT id INTO v_extra_assignment_id FROM aitutor.assignments
    WHERE teacher_id = v_teacher_id AND classroom_id = v_extra.class_id
      AND title = v_assignment_prefix || ' ' || v_extra.title;
    IF v_extra_assignment_id IS NULL THEN
      INSERT INTO aitutor.assignments(teacher_id, classroom_id, title, description,
        assignment_type, status, assigned_at, available_from, due_at)
      VALUES (v_teacher_id, v_extra.class_id, v_assignment_prefix || ' ' || v_extra.title,
        'Bài luyện tập demo có kết quả và trạng thái đa dạng.', 'PRACTICE', 'PUBLISHED',
        now() - interval '14 days', now() - interval '14 days', now() + make_interval(days => v_extra.days_until_due))
      RETURNING id INTO v_extra_assignment_id;
    END IF;
    INSERT INTO aitutor.assignment_items(assignment_id, exercise_id, order_index)
    SELECT v_extra_assignment_id, v_extra.exercise_id, 1
    WHERE NOT EXISTS (SELECT 1 FROM aitutor.assignment_items WHERE assignment_id = v_extra_assignment_id AND order_index = 1);

    FOR v_extra_student IN
      SELECT u.id, u.username, row_number() OVER (ORDER BY u.id)::integer student_order
      FROM aitutor.classroom_students cs JOIN aitutor.users u ON u.id = cs.student_id
      WHERE cs.classroom_id = v_extra.class_id
        AND (u.username LIKE 'demo_kha_tp26_%' OR u.username IN ('TuanKha', 'ToNhu'))
      ORDER BY u.id
    LOOP
      INSERT INTO aitutor.assignment_students(assignment_id, student_id, status, completed_at)
      VALUES (v_extra_assignment_id, v_extra_student.id,
        CASE WHEN v_extra_student.student_order % 3 = 0 OR v_extra_student.username IN ('TuanKha', 'ToNhu') THEN 'COMPLETED' ELSE 'ASSIGNED' END,
        CASE WHEN v_extra_student.student_order % 3 = 0 OR v_extra_student.username IN ('TuanKha', 'ToNhu') THEN now() - make_interval(days => 1 + v_extra_student.student_order % 10) ELSE NULL END)
      ON CONFLICT DO NOTHING;
      IF v_extra_student.student_order % 3 = 0 OR v_extra_student.username IN ('TuanKha', 'ToNhu') THEN
        IF NOT EXISTS (SELECT 1 FROM aitutor.attempts WHERE student_id = v_extra_student.id
          AND assignment_id = v_extra_assignment_id AND answer_data->>'demoSeed' = v_marker) THEN
          SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
          FROM aitutor.attempts WHERE student_id = v_extra_student.id
            AND exercise_id = v_extra.exercise_id AND context = 'PRACTICE';
          INSERT INTO aitutor.attempts(student_id, exercise_id, exercise_version_id, lesson_id,
            assignment_id, attempt_number, answer_data, is_correct, score, status, started_at, submitted_at, context)
          VALUES (v_extra_student.id, v_extra.exercise_id, v_extra.version_id, v_extra.lesson_id,
            v_extra_assignment_id, v_attempt_number,
            CASE WHEN v_extra_student.student_order % 4 = 0 THEN '{"value":-1}'::jsonb ELSE coalesce(v_extra.answer_key, '{}'::jsonb) END
              || jsonb_build_object('demoSeed', v_marker, 'demoKey', 'extra-assignment-' || v_extra_assignment_id),
            v_extra_student.student_order % 4 <> 0,
            CASE WHEN v_extra_student.student_order % 4 = 0 THEN 0 ELSE 1 END,
            'SUBMITTED', now() - make_interval(days => 1 + v_extra_student.student_order % 10, mins => 8),
            now() - make_interval(days => 1 + v_extra_student.student_order % 10), 'PRACTICE');
        END IF;
      END IF;
    END LOOP;
  END LOOP;

  -- Append practice history for TuanKha across 30 days. No existing row is updated.
  FOR v_assessment IN
    SELECT * FROM (VALUES
      ('NUM-01'::text, 'tuan-num01-assignment', 18, true, true),
      ('NUM-02'::text, 'tuan-num02-practice', 25, true, false),
      ('NUM-03'::text, 'tuan-num03-practice-1', 27, false, false),
      ('NUM-03'::text, 'tuan-num03-practice-2', 21, true, false),
      ('NUM-04'::text, 'tuan-num04-practice', 22, true, false),
      ('NUM-06'::text, 'tuan-num06-practice', 13, false, false),
      ('OPS-01'::text, 'tuan-ops01-practice', 10, true, false),
      ('OPS-02'::text, 'tuan-ops02-practice', 7, true, false)
    ) AS h(skill_code, demo_key, days_ago, is_correct, assigned)
  LOOP
    IF v_assessment.skill_code = 'NUM-01' THEN
      v_practice := v_num01;
    ELSIF v_assessment.skill_code = 'NUM-02' THEN
      v_practice := v_num02;
    ELSIF v_assessment.skill_code = 'NUM-03' THEN
      v_practice := v_num03;
    ELSIF v_assessment.skill_code = 'NUM-04' THEN
      v_practice := v_num04;
    ELSIF v_assessment.skill_code = 'NUM-06' THEN
      v_practice := v_num06;
    ELSIF v_assessment.skill_code = 'OPS-01' THEN
      v_practice := v_ops01;
    ELSE
      v_practice := v_ops02;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM aitutor.attempts
      WHERE student_id = v_tuan_id AND answer_data->>'demoSeed' = v_marker
        AND answer_data->>'demoKey' = v_assessment.demo_key
    ) THEN
      SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
      FROM aitutor.attempts
      WHERE student_id = v_tuan_id AND exercise_id = v_practice.exercise_id AND context = 'PRACTICE';
      INSERT INTO aitutor.attempts(
        student_id, exercise_id, exercise_version_id, lesson_id, assignment_id, attempt_number,
        answer_data, is_correct, score, status, started_at, submitted_at, context
      ) VALUES (
        v_tuan_id, v_practice.exercise_id, v_practice.version_id, v_practice.lesson_id,
        CASE WHEN v_assessment.assigned THEN v_class_a_assignment ELSE NULL END,
        v_attempt_number,
        CASE WHEN v_assessment.is_correct THEN v_practice.answer_key ELSE '{"value":-1}'::jsonb END
          || jsonb_build_object('demoSeed', v_marker, 'demoKey', v_assessment.demo_key),
        v_assessment.is_correct, CASE WHEN v_assessment.is_correct THEN 1 ELSE 0 END,
        'SUBMITTED', now() - make_interval(days => v_assessment.days_ago, mins => 8),
        now() - make_interval(days => v_assessment.days_ago), 'PRACTICE'
      ) RETURNING id INTO v_attempt_id;

      IF v_assessment.demo_key = 'tuan-num03-practice-1' THEN
        SELECT h.id, h.hint_content INTO v_hint
        FROM aitutor.exercise_hints h
        WHERE h.exercise_version_id = v_practice.version_id AND h.status = 'APPROVED'
        ORDER BY h.level, h.id LIMIT 1;
        IF v_hint.id IS NOT NULL THEN
          INSERT INTO aitutor.hint_usages(
            attempt_id, exercise_hint_id, level, source, displayed_content, requested_at
          ) VALUES (
            v_attempt_id, v_hint.id, 1, 'EDITORIAL', v_hint.hint_content,
            now() - make_interval(days => v_assessment.days_ago, mins => 5)
          ) ON CONFLICT DO NOTHING;
        END IF;
      END IF;
    END IF;
  END LOOP;

  -- NUM-01 is the only skill whose grader currently emits typed error evidence.
  SELECT id INTO v_error_type_id FROM aitutor.error_types WHERE code = 'OBJECT_SELECTION_INCOMPLETE';
  IF v_error_type_id IS NULL THEN RAISE EXCEPTION 'NUM-01 error mapping is unavailable'; END IF;
  FOR v_error_index IN 1..7 LOOP
    v_error_student_id := v_demo_ids[CASE WHEN v_error_index <= 3 THEN v_error_index ELSE v_error_index + 10 END];
    FOR v_error_days IN 1..2 LOOP
      v_error_key := 'demo' || lpad(v_error_index::text, 2, '0') || '-num01-error-' || v_error_days::text;
      IF NOT EXISTS (
        SELECT 1 FROM aitutor.attempts
        WHERE student_id = v_error_student_id AND answer_data->>'demoKey' = v_error_key
      ) THEN
        SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
        FROM aitutor.attempts
        WHERE student_id = v_error_student_id AND exercise_id = v_num01.exercise_id AND context = 'PRACTICE';
        INSERT INTO aitutor.attempts(
          student_id, exercise_id, exercise_version_id, lesson_id, attempt_number,
          answer_data, is_correct, score, status, started_at, submitted_at, context
        ) VALUES (
          v_error_student_id, v_num01.exercise_id, v_num01.version_id, v_num01.lesson_id,
          v_attempt_number,
          jsonb_build_object('demoSeed', v_marker, 'demoKey', v_error_key,
            'simulatedAnswer', jsonb_build_object('selectedCount', 2, 'expectedCount', 5)),
          false, 0, 'SUBMITTED',
          now() - make_interval(days => (29 - (v_error_index * 3) - v_error_days), mins => 6),
          now() - make_interval(days => (29 - (v_error_index * 3) - v_error_days)), 'PRACTICE'
        ) RETURNING id INTO v_attempt_id;
      ELSE
        SELECT id INTO v_attempt_id FROM aitutor.attempts
        WHERE student_id = v_error_student_id AND answer_data->>'demoKey' = v_error_key;
      END IF;
      INSERT INTO aitutor.error_evidences(attempt_id, error_type_id, description, confidence, detected_at)
      SELECT v_attempt_id, v_error_type_id,
        'Lượt demo: bé chọn thiếu một số đồ vật trong nhóm.', 0.95,
        (SELECT submitted_at FROM aitutor.attempts WHERE id = v_attempt_id)
      WHERE NOT EXISTS (
        SELECT 1 FROM aitutor.error_evidences ee
        WHERE ee.attempt_id = v_attempt_id AND ee.error_type_id = v_error_type_id
      );
    END LOOP;
  END LOOP;

  -- Per-student assignment progress has matching practice attempts where work is marked complete.
  IF NOT EXISTS (
    SELECT 1 FROM aitutor.attempts
    WHERE student_id = v_demo_ids[4] AND assignment_id = v_class_a_assignment
      AND answer_data->>'demoKey' = 'demo04-assignment1-in-progress'
  ) THEN
    SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
    FROM aitutor.attempts WHERE student_id = v_demo_ids[4] AND exercise_id = v_num01.exercise_id AND context = 'PRACTICE';
    INSERT INTO aitutor.attempts(student_id, exercise_id, exercise_version_id, lesson_id, assignment_id,
      attempt_number, answer_data, status, started_at, context)
    VALUES (v_demo_ids[4], v_num01.exercise_id, v_num01.version_id, v_num01.lesson_id, v_class_a_assignment,
      v_attempt_number, jsonb_build_object('demoSeed', v_marker, 'demoKey', 'demo04-assignment1-in-progress'),
      'IN_PROGRESS', now() - interval '3 days', 'PRACTICE');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM aitutor.attempts
    WHERE student_id = v_demo_ids[5] AND assignment_id = v_class_a_next_assignment
      AND answer_data->>'demoKey' = 'demo05-assignment2-complete'
  ) THEN
    SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
    FROM aitutor.attempts WHERE student_id = v_demo_ids[5] AND exercise_id = v_num02.exercise_id AND context = 'PRACTICE';
    INSERT INTO aitutor.attempts(student_id, exercise_id, exercise_version_id, lesson_id, assignment_id,
      attempt_number, answer_data, is_correct, score, status, started_at, submitted_at, context)
    VALUES (v_demo_ids[5], v_num02.exercise_id, v_num02.version_id, v_num02.lesson_id, v_class_a_next_assignment,
      v_attempt_number, v_num02.answer_key || jsonb_build_object('demoSeed', v_marker, 'demoKey', 'demo05-assignment2-complete'),
      true, 1, 'SUBMITTED', now() - interval '2 days 8 minutes', now() - interval '2 days', 'PRACTICE');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM aitutor.attempts
    WHERE student_id = v_demo_ids[6] AND assignment_id = v_class_a_next_assignment
      AND answer_data->>'demoKey' = 'demo06-assignment2-in-progress'
  ) THEN
    SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
    FROM aitutor.attempts WHERE student_id = v_demo_ids[6] AND exercise_id = v_num02.exercise_id AND context = 'PRACTICE';
    INSERT INTO aitutor.attempts(student_id, exercise_id, exercise_version_id, lesson_id, assignment_id,
      attempt_number, answer_data, status, started_at, context)
    VALUES (v_demo_ids[6], v_num02.exercise_id, v_num02.version_id, v_num02.lesson_id, v_class_a_next_assignment,
      v_attempt_number, jsonb_build_object('demoSeed', v_marker, 'demoKey', 'demo06-assignment2-in-progress'),
      'IN_PROGRESS', now() - interval '1 day', 'PRACTICE');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM aitutor.attempts
    WHERE student_id = v_demo_ids[14] AND assignment_id = v_class_b_assignment
      AND answer_data->>'demoKey' = 'demo14-assignment4-complete'
  ) THEN
    SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
    FROM aitutor.attempts WHERE student_id = v_demo_ids[14] AND exercise_id = v_ops01.exercise_id AND context = 'PRACTICE';
    INSERT INTO aitutor.attempts(student_id, exercise_id, exercise_version_id, lesson_id, assignment_id,
      attempt_number, answer_data, is_correct, score, status, started_at, submitted_at, context)
    VALUES (v_demo_ids[14], v_ops01.exercise_id, v_ops01.version_id, v_ops01.lesson_id, v_class_b_assignment,
      v_attempt_number, v_ops01.answer_key || jsonb_build_object('demoSeed', v_marker, 'demoKey', 'demo14-assignment4-complete'),
      true, 1, 'SUBMITTED', now() - interval '3 days 8 minutes', now() - interval '3 days', 'PRACTICE');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM aitutor.attempts
    WHERE student_id = v_demo_ids[15] AND assignment_id = v_class_b_assignment
      AND answer_data->>'demoKey' = 'demo15-assignment4-in-progress'
  ) THEN
    SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_attempt_number
    FROM aitutor.attempts WHERE student_id = v_demo_ids[15] AND exercise_id = v_ops01.exercise_id AND context = 'PRACTICE';
    INSERT INTO aitutor.attempts(student_id, exercise_id, exercise_version_id, lesson_id, assignment_id,
      attempt_number, answer_data, status, started_at, context)
    VALUES (v_demo_ids[15], v_ops01.exercise_id, v_ops01.version_id, v_ops01.lesson_id, v_class_b_assignment,
      v_attempt_number, jsonb_build_object('demoSeed', v_marker, 'demoKey', 'demo15-assignment4-in-progress'),
      'IN_PROGRESS', now() - interval '12 hours', 'PRACTICE');
  END IF;

  -- Immutable assessment snapshots for TuanKha and several demo classmates.
  FOR v_assessment IN
    SELECT * FROM (VALUES
      (v_tuan_id, 'NUM-02'::text, 8, 0, 24),
      (v_tuan_id, 'NUM-04'::text, 4, 2, 17),
      (v_tuan_id, 'NUM-05'::text, 3, 0, 11),
      (v_tuan_id, 'OPS-01'::text, 2, 0, 5),
      (v_demo_ids[1], 'NUM-04'::text, 4, 2, 12),
      (v_demo_ids[2], 'NUM-05'::text, 3, 0, 10),
      (v_demo_ids[3], 'OPS-01'::text, 2, 0, 8),
      (v_demo_ids[14], 'NUM-04'::text, 4, 2, 9),
      (v_demo_ids[15], 'NUM-05'::text, 3, 0, 7),
      (v_demo_ids[16], 'OPS-01'::text, 2, 0, 6),
      (v_demo_ids[17], 'NUM-04'::text, 4, 2, 4)
    ) AS a(student_id, skill_code, correct_count, independent_count, days_ago)
  LOOP
    IF EXISTS (
      SELECT 1 FROM aitutor.assessment_sessions x
      JOIN aitutor.skills s ON s.id = x.skill_id
      WHERE x.student_id = v_assessment.student_id
        AND x.question_set_version = 'demo-kha-tp26:' || lower(v_assessment.skill_code)
        AND s.code = v_assessment.skill_code
    ) THEN
      CONTINUE;
    END IF;

    SELECT a.id assessment_id, qs.id question_set_id, qs.skill_id, qs.lesson_id,
      qs.policy_version, qs.max_score,
      count(q.order_index)::integer question_count,
      coalesce(sum(q.points), 0)::numeric max_points,
      coalesce(sum(CASE WHEN q.order_index <= v_assessment.correct_count THEN q.points ELSE 0 END), 0)::numeric earned_points,
      count(DISTINCT ev.question_data->>'representationId')::integer representation_count
    INTO v_set
    FROM aitutor.assessments a
    JOIN aitutor.assessment_question_sets qs ON qs.assessment_id = a.id AND qs.status = 'PUBLISHED'
    JOIN aitutor.skills s ON s.id = qs.skill_id AND s.code = v_assessment.skill_code
    JOIN aitutor.assessment_set_questions q ON q.question_set_id = qs.id
    JOIN aitutor.exercise_versions ev ON ev.id = q.exercise_version_id
    WHERE a.status = 'PUBLISHED'
    GROUP BY a.id, qs.id, qs.skill_id, qs.lesson_id, qs.policy_version, qs.max_score
    ORDER BY qs.id LIMIT 1;

    IF v_set.question_set_id IS NULL OR v_assessment.correct_count > v_set.question_count THEN
      RAISE EXCEPTION 'No published assessment set found for %', v_assessment.skill_code;
    END IF;

    SELECT COALESCE(MAX(attempt_number), 0) + 1 INTO v_session_attempt_number
    FROM aitutor.assessment_sessions WHERE assessment_id = v_set.assessment_id AND student_id = v_assessment.student_id;
    v_completed_at := now() - make_interval(days => v_assessment.days_ago);
    v_total := v_set.question_count;
    v_representation_count := v_set.representation_count;
    v_max_score := v_set.max_score;
    v_earned_score := v_set.earned_points;

    INSERT INTO aitutor.assessment_sessions(
      assessment_id, student_id, skill_id, lesson_id, question_set_version,
      attempt_number, status, started_at, completed_at, correct_count, total_count,
      question_set_id, policy_version, max_score, earned_score
    ) VALUES (
      v_set.assessment_id, v_assessment.student_id, v_set.skill_id, v_set.lesson_id,
      'demo-kha-tp26:' || lower(v_assessment.skill_code), v_session_attempt_number,
      'COMPLETED', v_completed_at - interval '20 minutes', v_completed_at,
      v_assessment.correct_count, v_total, v_set.question_set_id,
      v_set.policy_version, v_max_score, v_earned_score
    ) RETURNING id INTO v_session_id;

    INSERT INTO aitutor.assessment_session_questions(session_id, exercise_id, exercise_version_id, order_index)
    SELECT v_session_id, q.exercise_id, q.exercise_version_id, q.order_index
    FROM aitutor.assessment_set_questions q
    WHERE q.question_set_id = v_set.question_set_id
    ORDER BY q.order_index;

    INSERT INTO aitutor.attempts(
      student_id, exercise_id, exercise_version_id, lesson_id, assessment_id,
      assessment_session_id, attempt_number, answer_data, is_correct, score,
      status, started_at, submitted_at, context, counted_evidence, interaction_evidence, representation_id
    )
    SELECT v_assessment.student_id, q.exercise_id, q.exercise_version_id, v_set.lesson_id, v_set.assessment_id,
      v_session_id, 1,
      CASE WHEN q.order_index <= v_assessment.correct_count THEN ev.answer_key
        ELSE CASE e.exercise_type
          WHEN 'ORDERING' THEN '{"numbers":[]}'::jsonb
          WHEN 'MULTIPLE_CHOICE' THEN '{"optionId":"demo-wrong-option","value":-1}'::jsonb
          ELSE '{"value":-1,"recognizedValue":-1}'::jsonb
        END
      END || jsonb_build_object('demoSeed', v_marker,
        'demoKey', 'assessment-' || lower(v_assessment.skill_code) || '-' || q.order_index::text),
      q.order_index <= v_assessment.correct_count,
      CASE WHEN q.order_index <= v_assessment.correct_count THEN q.points ELSE 0 END,
      'SUBMITTED', v_completed_at - interval '20 minutes', v_completed_at,
      'ASSESSMENT', q.order_index <= v_assessment.independent_count,
      jsonb_build_object('demoSeed', v_marker), ev.question_data->>'representationId'
    FROM aitutor.assessment_set_questions q
    JOIN aitutor.exercises e ON e.id = q.exercise_id
    JOIN aitutor.exercise_versions ev ON ev.id = q.exercise_version_id
    WHERE q.question_set_id = v_set.question_set_id
    ORDER BY q.order_index;

    INSERT INTO aitutor.assessment_result_snapshots(
      session_id, student_id, skill_id, policy_id, policy_version, mastery_level,
      question_count, valid_count, correct_count, independent_correct_count,
      representation_count, normalized_score, evidence_summary, completed_at
    ) VALUES (
      v_session_id, v_assessment.student_id, v_set.skill_id, v_assessment.skill_code,
      v_set.policy_version,
      CASE
        WHEN v_assessment.skill_code = 'NUM-04' AND v_assessment.correct_count >= 4 AND v_representation_count >= 2 THEN 'MASTERED'
        WHEN v_assessment.skill_code IN ('NUM-02') AND v_assessment.correct_count >= 8 THEN 'NEARLY_MASTERED'
        WHEN v_assessment.skill_code IN ('NUM-05') AND v_assessment.correct_count >= 3 THEN 'NEARLY_MASTERED'
        WHEN v_assessment.skill_code IN ('OPS-01') AND v_assessment.correct_count >= 3 THEN 'NEARLY_MASTERED'
        ELSE 'DEVELOPING'
      END,
      v_total, v_total, v_assessment.correct_count, v_assessment.independent_count,
      v_representation_count, v_assessment.correct_count::numeric / v_total,
      CASE WHEN v_assessment.skill_code IN ('NUM-02','NUM-03','NUM-06','NUM-07','NUM-13')
        THEN jsonb_build_object('summaryVersion', 1, 'demoSeed', v_marker,
          'recognition', 'CLIENT_REPORTED_UNVERIFIED')
        ELSE jsonb_build_object('summaryVersion', 1, 'demoSeed', v_marker)
      END,
      v_completed_at
    );

    INSERT INTO aitutor.mastery(
      student_id, skill_id, mastery_level, mastery_score, attempt_count,
      independent_correct_count, last_assessed_at
    )
    SELECT v_assessment.student_id, v_set.skill_id, r.mastery_level,
      v_assessment.correct_count::numeric / v_total, v_total,
      v_assessment.independent_count, v_completed_at
    FROM aitutor.assessment_result_snapshots r WHERE r.session_id = v_session_id
    ON CONFLICT (student_id, skill_id) DO NOTHING;
  END LOOP;
END
$seed$;
