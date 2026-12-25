-- Rebuilds the Teacher/Parent demo universe (run after demo_reset_wipe.sql, same transaction).
--
-- Story: Cô Demo Lan has just taught "Các số từ 0 đến 10" and "Các số từ 11 đến 20" to Lớp 1A and
-- has assigned every practice and assessment of those two topics. Nothing is assigned for
-- "Chục và đơn vị" yet: the live demo does that. Every recommendation is created later by the real
-- Teacher API ("Cập nhật" button), so this file only writes learning evidence.
--
-- Error model: a child's mistake is a QUESTION whose latest attempt (practice or assessment) is wrong; answering it
-- correctly later clears it. No error codes, no "repeated 2 times" rule. Most students therefore finish with a
-- correct retry of everything (att = 2); only the cast below keeps wrong questions open (demo_open).
--
-- Cast (all share the existing demo password; accounts demo_hs01..13 are reused):
--   01 Gia Hân      mastered everything, no wrong question
--   02 Minh Khôi    did well, no wrong question
--   03 Bảo Anh      lesson 1 (counting to 10): 5 questions still wrong        -> child of demo_parent
--   04 Tuấn Kiệt    lesson 1 (counting to 10): 4 questions still wrong
--   05 Thanh Mai    lesson 1 (counting to 10): 6 questions still wrong
--   06 Quốc Huy     lesson 4 (ordering numbers): 6 questions still wrong, review already assigned by the script
--   07 Khánh Linh   one wrong practice question only (lesson 6)
--   08 Nhật Nam     behind schedule (overdue work), no wrong question
--   09 Thảo Vy      lesson 2 (reading 0..10): 4 questions still wrong, uses many hints
--   10..13          spare students for the live "add student" demo (in no class)

CREATE OR REPLACE FUNCTION pg_temp.demo_answer(p_type text, qd jsonb, ak jsonb, p_ok boolean, p_err text)
RETURNS jsonb LANGUAGE plpgsql AS $fn$
DECLARE
  v_words text[] := ARRAY['không','một','hai','ba','bốn','năm','sáu','bảy','tám','chín','mười',
    'mười một','mười hai','mười ba','mười bốn','mười lăm','mười sáu','mười bảy','mười tám','mười chín','hai mươi'];
  v_n int; v_target int; v_sel int; v_correct int; v_opt text; v_val int;
  v_numbers jsonb; v_pairs jsonb;
  -- options with a numeric label (null when the label is not a number), so no cast can fail
  v_opts jsonb := COALESCE((SELECT jsonb_agg(jsonb_build_object('id', o->>'id',
      'lbl', CASE WHEN (o->>'label') ~ '^[0-9]+$' THEN to_jsonb((o->>'label')::int) END))
    FROM jsonb_array_elements(qd->'options') o), '[]'::jsonb);
BEGIN
  IF p_type = 'MULTIPLE_CHOICE' THEN
    IF p_ok THEN RETURN jsonb_build_object('type', 'MULTIPLE_CHOICE', 'optionId', ak->>'optionId'); END IF;
    SELECT (x->>'lbl')::int INTO v_correct FROM jsonb_array_elements(v_opts) x WHERE x->>'id' = ak->>'optionId';
    IF v_correct IS NOT NULL AND p_err = 'OFF_BY_ONE' THEN
      SELECT x->>'id' INTO v_opt FROM jsonb_array_elements(v_opts) x
      WHERE (x->>'lbl') IS NOT NULL AND abs((x->>'lbl')::int - v_correct) = 1
      ORDER BY (x->>'lbl')::int DESC LIMIT 1;
    ELSIF v_correct IS NOT NULL THEN
      SELECT x->>'id' INTO v_opt FROM jsonb_array_elements(v_opts) x
      WHERE (x->>'lbl') IS NOT NULL AND abs((x->>'lbl')::int - v_correct) >= 2
      ORDER BY abs((x->>'lbl')::int - v_correct), (x->>'lbl')::int LIMIT 1;
    END IF;
    IF v_opt IS NULL THEN
      SELECT x->>'id' INTO v_opt FROM jsonb_array_elements(v_opts) x WHERE x->>'id' <> ak->>'optionId' LIMIT 1;
    END IF;
    RETURN jsonb_build_object('type', 'MULTIPLE_CHOICE', 'optionId', v_opt);

  ELSIF p_type = 'TAP_TO_COUNT' THEN
    v_n := jsonb_array_length(qd->'objects');
    IF p_ok THEN
      RETURN jsonb_build_object('type', 'TAP_TO_COUNT', 'optionId', ak->>'optionId', 'objectIds', ak->'objectIds');
    END IF;
    IF p_err = 'OBJECT_SELECTION_INCOMPLETE' THEN
      v_sel := GREATEST(v_n - 1, 1);
      SELECT x->>'id' INTO v_opt FROM jsonb_array_elements(v_opts) x WHERE (x->>'lbl')::int = v_sel LIMIT 1;
      IF v_opt IS NULL THEN
        SELECT x->>'id' INTO v_opt FROM jsonb_array_elements(v_opts) x
        WHERE x->>'id' <> ak->>'optionId' ORDER BY (x->>'lbl')::int NULLS LAST LIMIT 1;
      END IF;
    ELSE
      v_sel := v_n;
      SELECT x->>'id' INTO v_opt FROM jsonb_array_elements(v_opts) x WHERE (x->>'lbl')::int = v_n + 1 LIMIT 1;
      IF v_opt IS NULL THEN
        SELECT x->>'id' INTO v_opt FROM jsonb_array_elements(v_opts) x
        WHERE x->>'id' <> ak->>'optionId' ORDER BY (x->>'lbl')::int DESC NULLS LAST LIMIT 1;
      END IF;
    END IF;
    RETURN jsonb_build_object('type', 'TAP_TO_COUNT', 'optionId', v_opt, 'objectIds',
      (SELECT jsonb_agg(t.x->'id' ORDER BY t.i) FROM jsonb_array_elements(qd->'objects') WITH ORDINALITY t(x, i)
       WHERE t.i <= v_sel));

  ELSIF p_type = 'DRAG_DROP' THEN
    v_n := jsonb_array_length(qd->'objects');
    v_target := COALESCE((qd->>'targetCount')::int, (ak->>'count')::int);
    IF p_ok THEN v_sel := v_target;
    ELSIF v_target < v_n THEN v_sel := v_target + 1;
    ELSE v_sel := v_target - 1;
    END IF;
    RETURN jsonb_build_object('type', 'DRAG_DROP', 'itemIds',
      (SELECT jsonb_agg(t.x->'id' ORDER BY t.i) FROM jsonb_array_elements(qd->'objects') WITH ORDINALITY t(x, i)
       WHERE t.i <= v_sel));

  ELSIF p_type = 'FILL_BLANK' THEN
    v_val := (ak->>'value')::int;
    IF NOT p_ok THEN v_val := v_val + CASE WHEN p_err = 'OFF_BY_ONE' THEN 1 ELSE 3 END; END IF;
    RETURN jsonb_build_object('type', 'FILL_BLANK', 'value', v_val);

  ELSIF p_type = 'ORDERING' THEN
    v_numbers := ak->'numbers';
    IF p_ok THEN RETURN jsonb_build_object('type', 'ORDERING', 'numbers', v_numbers); END IF;
    RETURN jsonb_build_object('type', 'ORDERING', 'numbers',
      (SELECT jsonb_agg(CASE s.i WHEN 1 THEN v_numbers->1 WHEN 2 THEN v_numbers->0 ELSE v_numbers->(s.i - 1) END ORDER BY s.i)
       FROM generate_series(1, jsonb_array_length(v_numbers)) s(i)));

  ELSIF p_type = 'MATCHING' THEN
    v_pairs := ak->'pairs';
    IF p_ok THEN RETURN jsonb_build_object('type', 'MATCHING', 'pairs', v_pairs); END IF;
    RETURN jsonb_build_object('type', 'MATCHING', 'pairs',
      jsonb_build_array(
        jsonb_build_object('leftId', v_pairs->0->>'leftId', 'rightId', v_pairs->1->>'rightId'),
        jsonb_build_object('leftId', v_pairs->1->>'leftId', 'rightId', v_pairs->0->>'rightId')
      ) || (v_pairs - 0 - 0));

  ELSIF p_type = 'SPEAK_NUMBER' THEN
    v_val := (ak->>'value')::int;
    IF NOT p_ok THEN v_val := CASE WHEN v_val >= 3 THEN v_val - 2 ELSE v_val + 2 END; END IF;
    RETURN jsonb_build_object('type', 'SPEAK_NUMBER', 'transcript', v_words[v_val + 1],
      'recognitionStatus', 'RECOGNIZED');

  ELSIF p_type = 'WRITE_NUMBER' THEN
    v_val := (ak->>'value')::int;
    IF NOT p_ok THEN v_val := CASE WHEN v_val >= 3 THEN v_val - 2 ELSE v_val + 2 END; END IF;
    RETURN jsonb_build_object('type', 'WRITE_NUMBER', 'recognizedValue', v_val::text,
      'recognitionStatus', 'RECOGNIZED');
  END IF;
  RAISE EXCEPTION 'Demo seed does not support exercise type %', p_type;
END
$fn$;

CREATE OR REPLACE FUNCTION pg_temp.demo_level(p_skill text, p_correct int, p_total int, p_direct int, p_reps int)
RETURNS text LANGUAGE sql IMMUTABLE AS $fn$
  SELECT CASE p_skill
    WHEN 'NUM-01' THEN CASE WHEN p_total >= 5 AND p_correct >= 4 AND p_direct >= 2 AND p_reps >= 2 THEN 'MASTERED'
      WHEN p_correct >= 3 THEN 'NEARLY_MASTERED' ELSE 'DEVELOPING' END
    WHEN 'NUM-02' THEN CASE WHEN p_correct >= 10 THEN 'MASTERED' WHEN p_correct >= 8 THEN 'NEARLY_MASTERED' ELSE 'DEVELOPING' END
    WHEN 'NUM-03' THEN CASE WHEN p_correct >= 10 THEN 'MASTERED' WHEN p_correct >= 8 THEN 'NEARLY_MASTERED' ELSE 'DEVELOPING' END
    WHEN 'NUM-05' THEN CASE WHEN p_correct >= 4 AND p_direct >= 1 THEN 'MASTERED'
      WHEN p_correct >= 3 THEN 'NEARLY_MASTERED' ELSE 'DEVELOPING' END
    WHEN 'NUM-06' THEN CASE WHEN p_correct >= 4 THEN 'MASTERED' WHEN p_correct >= 3 THEN 'NEARLY_MASTERED' ELSE 'DEVELOPING' END
    ELSE CASE WHEN p_correct >= 4 AND p_reps >= 2 THEN 'MASTERED'
      WHEN p_correct >= 3 THEN 'NEARLY_MASTERED' ELSE 'DEVELOPING' END
  END
$fn$;

DO $seed$
#variable_conflict use_column
DECLARE
  v_teacher bigint; v_grade bigint; v_class bigint; v_pw text;
  v_parent bigint; v_parent2 bigint; v_id bigint;
  v_day0 timestamptz := (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) AT TIME ZONE 'Asia/Ho_Chi_Minh';
  c record; l record; s record; q record; a record;
  v_title text; v_pid bigint; v_aid bigint;
  v_answer jsonb; v_inter jsonb; v_submitted timestamptz; v_started timestamptz;
  v_attempt bigint; v_session bigint; v_err_id bigint;
  v_wrong boolean; v_err text; v_total int; v_correct int; v_direct int; v_reps int;
  v_earned numeric; v_max numeric; v_level text; v_completed timestamptz; v_begin timestamptz;
  v_set record; v_hint record; i int;
BEGIN
  SELECT id, password_hash INTO v_teacher, v_pw FROM aitutor.users
  WHERE username = 'demo_teacher' AND role = 'TEACHER' AND status = 'ACTIVE';
  SELECT id INTO v_grade FROM aitutor.grades WHERE grade_number = 1;
  IF v_teacher IS NULL OR v_grade IS NULL THEN RAISE EXCEPTION 'demo_teacher or Grade 1 is missing'; END IF;

  -- ---------------------------------------------------------------- accounts
  CREATE TEMP TABLE demo_cast(idx int PRIMARY KEY, username text, full_name text, id bigint) ON COMMIT DROP;
  INSERT INTO demo_cast(idx, username, full_name) VALUES
    (1, 'demo_hs01', 'Gia Hân'),   (2, 'demo_hs02', 'Minh Khôi'),  (3, 'demo_hs03', 'Bảo Anh'),
    (4, 'demo_hs04', 'Tuấn Kiệt'), (5, 'demo_hs05', 'Thanh Mai'),  (6, 'demo_hs06', 'Quốc Huy'),
    (7, 'demo_hs07', 'Khánh Linh'), (8, 'demo_hs08', 'Nhật Nam'),  (9, 'demo_hs09', 'Thảo Vy'),
    (10, 'demo_hs10', 'Hoàng Bách'), (11, 'demo_hs11', 'Ngọc Diệp'), (12, 'demo_hs12', 'Minh Châu'),
    (13, 'demo_hs13', 'Phúc An');
  FOR c IN SELECT * FROM demo_cast ORDER BY idx LOOP
    v_id := NULL;
    UPDATE aitutor.users SET full_name = c.full_name, status = 'ACTIVE', grade_id = v_grade,
      email_verified_at = COALESCE(email_verified_at, now()), updated_at = now()
    WHERE username = c.username AND role = 'STUDENT' RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      INSERT INTO aitutor.users(username, email, password_hash, full_name, role, status, grade_id,
        email_verified_at, teacher_approval_status)
      VALUES (c.username, c.username || '@demo.aitutor.invalid', v_pw, c.full_name, 'STUDENT', 'ACTIVE',
        v_grade, now(), 'NOT_APPLICABLE') RETURNING id INTO v_id;
    END IF;
    UPDATE demo_cast SET id = v_id WHERE idx = c.idx;
  END LOOP;

  v_id := NULL;
  UPDATE aitutor.users SET full_name = 'Lê Thu Hà', updated_at = now()
  WHERE username = 'demo_parent' AND role = 'PARENT' RETURNING id INTO v_parent;
  IF v_parent IS NULL THEN
    INSERT INTO aitutor.users(username, email, password_hash, full_name, role, status,
      email_verified_at, teacher_approval_status)
    VALUES ('demo_parent', 'demo_parent@demo.aitutor.invalid', v_pw, 'Lê Thu Hà', 'PARENT', 'ACTIVE',
      now(), 'NOT_APPLICABLE') RETURNING id INTO v_parent;
  END IF;
  INSERT INTO aitutor.users(username, email, password_hash, full_name, role, status,
    email_verified_at, teacher_approval_status)
  VALUES ('demo_parent2', 'demo_parent2@demo.aitutor.invalid', v_pw, 'Nguyễn Văn Long', 'PARENT', 'ACTIVE',
    now(), 'NOT_APPLICABLE')
  ON CONFLICT (username) DO UPDATE SET full_name = EXCLUDED.full_name, status = 'ACTIVE', updated_at = now()
  RETURNING id INTO v_parent2;

  INSERT INTO aitutor.parent_student_links(parent_id, student_id, linked_at)
  SELECT v_parent, id, v_day0 - interval '25 days' FROM demo_cast WHERE idx = 3;

  -- ---------------------------------------------------------------- class
  INSERT INTO aitutor.classrooms(name, class_code, grade_id, teacher_id, school_year)
  VALUES ('Lớp 1A', 'C-' || substr(md5(random()::text || clock_timestamp()::text), 1, 16), v_grade, v_teacher, '2026-2027')
  RETURNING id INTO v_class;
  INSERT INTO aitutor.classroom_students(classroom_id, student_id, joined_at)
  SELECT v_class, id, v_day0 - interval '30 days' + make_interval(mins => idx) FROM demo_cast WHERE idx <= 9;

  -- ---------------------------------------------------------------- assignments (topics 1 and 2 only)
  CREATE TEMP TABLE demo_lesson(
    seq int PRIMARY KEY, lesson_id bigint, skill text, days_ago int, prac_due int, assess_due int,
    total int, n_items int, practice_asg bigint, assess_asg bigint, assessment_id bigint, set_id bigint
  ) ON COMMIT DROP;
  INSERT INTO demo_lesson(seq, lesson_id, skill, days_ago, prac_due, assess_due, total) VALUES
    (1, 1, 'NUM-01', 21, -15, -14, 5),  (2, 2, 'NUM-02', 19, -13, -12, 11),
    (3, 3, 'NUM-03', 17, -11, -10, 11), (4, 4, 'NUM-04', 15, -9, -8, 5),
    (5, 14, 'NUM-14', 13, -7, -6, 5),   (6, 5, 'NUM-05', 11, -5, -4, 5),
    (7, 6, 'NUM-06', 8, -2, -1, 5),     (8, 7, 'NUM-07', 4, 1, 3, 5);
  UPDATE demo_lesson d SET assessment_id = (SELECT x.id FROM aitutor.assessments x
    WHERE x.code = CASE d.skill WHEN 'NUM-01' THEN 'assessment-num-01-a' ELSE 'assessment-skill-' || lower(d.skill) END
      AND x.status = 'PUBLISHED');
  UPDATE demo_lesson d SET set_id = (SELECT min(qs.id) FROM aitutor.assessment_question_sets qs
    WHERE qs.assessment_id = d.assessment_id AND qs.status = 'PUBLISHED');
  IF EXISTS (SELECT 1 FROM demo_lesson WHERE assessment_id IS NULL) THEN
    RAISE EXCEPTION 'A published assessment is missing for a demo lesson';
  END IF;

  FOR l IN SELECT * FROM demo_lesson ORDER BY seq LOOP
    SELECT title INTO v_title FROM aitutor.lessons WHERE id = l.lesson_id AND status = 'PUBLISHED';
    IF v_title IS NULL THEN RAISE EXCEPTION 'Lesson % is not published', l.lesson_id; END IF;

    INSERT INTO aitutor.assignments(teacher_id, classroom_id, title, description, assignment_type, status,
      assigned_at, available_from, due_at)
    VALUES (v_teacher, v_class, 'Luyện tập: ' || v_title, 'Luyện tập sau giờ học trên lớp.', 'PRACTICE', 'PUBLISHED',
      v_day0 - make_interval(days => l.days_ago) + interval '8 hours 30 minutes',
      v_day0 - make_interval(days => l.days_ago) + interval '8 hours 30 minutes',
      v_day0 + make_interval(days => l.prac_due) + interval '20 hours')
    RETURNING id INTO v_pid;
    INSERT INTO aitutor.assignment_items(assignment_id, exercise_id, order_index)
    SELECT v_pid, x.exercise_id, row_number() OVER (ORDER BY x.order_index, x.exercise_id)
    FROM aitutor.lesson_exercises x JOIN aitutor.exercises e ON e.id = x.exercise_id AND e.status = 'APPROVED'
    WHERE x.lesson_id = l.lesson_id;
    INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
    SELECT v_pid, id, 'ASSIGNED' FROM demo_cast WHERE idx <= 9;

    INSERT INTO aitutor.assignments(teacher_id, classroom_id, title, description, assignment_type, status,
      assigned_at, available_from, due_at)
    VALUES (v_teacher, v_class, 'Kiểm tra: ' || v_title, 'Bài kiểm tra em tự làm, không dùng gợi ý.', 'ASSESSMENT', 'PUBLISHED',
      v_day0 - make_interval(days => l.days_ago) + interval '9 hours',
      v_day0 - make_interval(days => l.days_ago) + interval '9 hours',
      v_day0 + make_interval(days => l.assess_due) + interval '20 hours')
    RETURNING id INTO v_aid;
    INSERT INTO aitutor.assignment_items(assignment_id, assessment_id, order_index) VALUES (v_aid, l.assessment_id, 1);
    INSERT INTO aitutor.assignment_students(assignment_id, student_id, status)
    SELECT v_aid, id, 'ASSIGNED' FROM demo_cast WHERE idx <= 9;

    UPDATE demo_lesson SET practice_asg = v_pid, assess_asg = v_aid,
      n_items = (SELECT count(*) FROM aitutor.assignment_items WHERE assignment_id = v_pid)
    WHERE seq = l.seq;
  END LOOP;

  -- ---------------------------------------------------------------- who did which practice
  CREATE TEMP TABLE demo_prac(stu int, seq int, done int, PRIMARY KEY (stu, seq)) ON COMMIT DROP;
  INSERT INTO demo_prac SELECT c.idx, d.seq, d.n_items FROM demo_cast c CROSS JOIN demo_lesson d
  WHERE c.idx <= 9 AND d.seq <= 7;
  DELETE FROM demo_prac WHERE stu = 8 AND seq >= 4;               -- Nam fell behind from lesson 4
  UPDATE demo_prac SET done = 5 WHERE stu = 8 AND seq = 3;         -- ...and only half-finished lesson 3
  INSERT INTO demo_prac SELECT c.idx, d.seq, d.n_items FROM demo_cast c CROSS JOIN demo_lesson d
  WHERE d.seq = 8 AND c.idx IN (1, 2, 7);                          -- open work: three finished early
  INSERT INTO demo_prac SELECT 9, 8, 4;                            -- Vy started it

  -- ---------------------------------------------------------------- scripted events
  -- ctx P = practice, A = assessment. att > 1 = a retry. err = error evidence the grader would record.
  CREATE TEMP TABLE demo_ev(stu int, ctx char(1), seq int, pos int, att int, ok boolean, err text,
    hints int, ai int, gap int) ON COMMIT DROP;
  INSERT INTO demo_ev VALUES
    -- Bảo Anh: counts one object short on the tap-to-count questions
    (3, 'P', 1, 2, 1, false, 'OBJECT_SELECTION_INCOMPLETE', 1, 0, 0),
    (3, 'P', 1, 5, 1, false, 'OBJECT_SELECTION_INCOMPLETE', 0, 0, 0),
    (3, 'A', 1, 2, 1, false, 'OBJECT_SELECTION_INCOMPLETE', 0, 0, 0),
    (3, 'A', 1, 5, 1, false, 'OBJECT_SELECTION_INCOMPLETE', 0, 0, 0),
    -- Tuấn Kiệt: same pattern
    (4, 'P', 1, 2, 1, false, 'OBJECT_SELECTION_INCOMPLETE', 0, 0, 0),
    (4, 'P', 1, 5, 1, false, 'OBJECT_SELECTION_INCOMPLETE', 1, 0, 0),
    (4, 'A', 1, 5, 1, false, 'OBJECT_SELECTION_INCOMPLETE', 0, 0, 0),
    -- Thanh Mai: taps every object but picks another number (same wrong answer, different reason)
    (5, 'P', 1, 2, 1, false, 'QUANTITY_CHOICE_MISMATCH', 2, 0, 0),
    (5, 'P', 1, 5, 1, false, 'QUANTITY_CHOICE_MISMATCH', 1, 0, 0),
    (5, 'P', 1, 3, 1, false, NULL, 1, 0, 0),
    -- Quốc Huy: sorts numbers in the wrong order
    (6, 'P', 4, 5, 1, false, 'ORDER_WRONG_POSITION', 1, 0, 0),
    (6, 'P', 4, 6, 1, false, 'ORDER_WRONG_POSITION', 0, 0, 0),
    (6, 'P', 4, 7, 1, false, 'ORDER_WRONG_POSITION', 2, 0, 0),
    (6, 'A', 4, 3, 1, false, 'ORDER_WRONG_POSITION', 0, 0, 0),
    (6, 'A', 4, 4, 1, false, 'ORDER_WRONG_POSITION', 0, 0, 0),
    -- Khánh Linh: one single slip (not a pattern yet)
    (7, 'P', 6, 1, 1, false, 'OFF_BY_ONE', 0, 0, 0),
    -- a few ordinary slips without a recognised pattern
    (2, 'P', 2, 5, 1, false, NULL, 0, 0, 0),
    (2, 'P', 5, 6, 1, false, NULL, 0, 0, 0),
    (8, 'P', 2, 4, 1, false, NULL, 0, 0, 0),
    (9, 'P', 2, 7, 1, false, NULL, 1, 0, 0),
    (9, 'P', 3, 8, 1, false, NULL, 2, 0, 0),
    (9, 'P', 6, 3, 1, false, NULL, 1, 1, 0),
    -- Thảo Vy asks for hints often (editorial hints and the AI tutor), right answers included
    (9, 'P', 1, 1, 1, true, NULL, 1, 0, 0),
    (9, 'P', 1, 4, 1, true, NULL, 2, 0, 0),
    (9, 'P', 2, 2, 1, true, NULL, 1, 1, 0),
    (9, 'P', 3, 5, 1, true, NULL, 2, 0, 0),
    (9, 'P', 4, 2, 1, true, NULL, 1, 0, 0),
    (9, 'P', 4, 5, 1, true, NULL, 2, 1, 0),
    (9, 'P', 5, 3, 1, true, NULL, 1, 0, 0),
    (9, 'P', 6, 6, 1, true, NULL, 2, 1, 0),
    (9, 'P', 7, 4, 1, true, NULL, 1, 0, 0),
    (1, 'P', 4, 8, 1, true, NULL, 1, 0, 0),
    (2, 'P', 4, 6, 1, true, NULL, 1, 0, 0);

  -- which assessment questions each student missed (stu, seq, wrong positions)
  CREATE TEMP TABLE demo_as(stu int, seq int, wrong int[], att int NOT NULL DEFAULT 1, PRIMARY KEY (stu, seq, att)) ON COMMIT DROP;
  INSERT INTO demo_as(stu, seq, wrong) VALUES
    (1,1,'{}'), (1,2,'{}'), (1,3,'{}'), (1,4,'{}'), (1,5,'{}'), (1,6,'{}'), (1,7,'{}'), (1,8,'{}'),
    (2,1,'{3}'), (2,2,'{4,9}'), (2,3,'{6}'), (2,4,'{5}'), (2,5,'{2}'), (2,6,'{2,4}'), (2,7,'{3}'), (2,8,'{2}'),
    (3,1,'{2,3,5}'), (3,2,'{3,8,10}'), (3,3,'{4,9}'), (3,4,'{5}'), (3,5,'{4}'), (3,6,'{2}'), (3,7,'{5}'),
    (4,1,'{3,5}'), (4,2,'{6}'), (4,3,'{9}'), (4,4,'{}'), (4,5,'{1}'), (4,6,'{4}'), (4,7,'{}'),
    (5,1,'{1,3,4}'), (5,2,'{2,7}'), (5,3,'{5,6,10}'), (5,4,'{3}'), (5,5,'{3,5}'), (5,6,'{2}'), (5,7,'{2}'),
    (6,1,'{3}'), (6,2,'{5}'), (6,3,'{}'), (6,4,'{3,4,5}'), (6,5,'{}'), (6,6,'{1}'), (6,7,'{4}'),
    (7,1,'{5}'), (7,2,'{8}'), (7,3,'{2}'), (7,4,'{3}'), (7,5,'{}'), (7,6,'{}'), (7,7,'{}'), (7,8,'{2}'),
    (8,1,'{2}'),
    (9,1,'{3,5}'), (9,2,'{2,5,9}'), (9,3,'{3,7,11}'), (9,4,'{3,5}'), (9,5,'{2,5}'), (9,6,'{1,2,4}'), (9,7,'{2,4}');

  -- A mistake is "current" only while the LATEST attempt on that question is wrong: the next correct answer
  -- clears it. So the children practise again what they got wrong, except in the few lessons listed here,
  -- where the mistakes stay open for the live demo. Practice questions are retried the next day (extra
  -- practice attempts); a retried assessment is a second, all-correct session, so mastery follows the latest one.
  CREATE TEMP TABLE demo_open(stu int, seq int, PRIMARY KEY (stu, seq)) ON COMMIT DROP;
  INSERT INTO demo_open VALUES
    (3, 1),  -- Bảo Anh: counting (lesson 1) still wrong
    (4, 1),  -- Tuấn Kiệt: counting (lesson 1) still wrong
    (5, 1),  -- Thanh Mai: counting (lesson 1) still wrong
    (6, 4),  -- Quốc Huy: ordering numbers (lesson 4) still wrong
    (7, 6),  -- Khánh Linh: one single slip in the lesson 6 practice
    (9, 2);  -- Thảo Vy: reading numbers 0-10 (lesson 2) still wrong
  INSERT INTO demo_as(stu, seq, wrong, att)
  SELECT x.stu, x.seq, '{}', 2 FROM demo_as x
  WHERE x.att = 1 AND cardinality(x.wrong) > 0
    AND NOT EXISTS (SELECT 1 FROM demo_open o WHERE o.stu = x.stu AND o.seq = x.seq);
  INSERT INTO demo_ev(stu, ctx, seq, pos, att, ok, err, hints, ai, gap)
  SELECT e.stu, 'P', e.seq, e.pos, 2, true, NULL, 0, 0, 1 FROM demo_ev e
  WHERE e.ctx = 'P' AND e.att = 1 AND NOT e.ok
    AND NOT EXISTS (SELECT 1 FROM demo_open o WHERE o.stu = e.stu AND o.seq = e.seq);
  -- ---------------------------------------------------------------- practice attempts
  CREATE TEMP TABLE demo_spec ON COMMIT DROP AS
    SELECT p.stu, p.seq, x.pos, 1 AS att, COALESCE(e.ok, true) AS ok, e.err,
           COALESCE(e.hints, 0) AS hints, COALESCE(e.ai, 0) AS ai, 0 AS gap
    FROM demo_prac p CROSS JOIN LATERAL generate_series(1, p.done) x(pos)
    LEFT JOIN demo_ev e ON e.ctx = 'P' AND e.stu = p.stu AND e.seq = p.seq AND e.pos = x.pos AND e.att = 1
    UNION ALL
    SELECT e.stu, e.seq, e.pos, e.att, e.ok, e.err, e.hints, e.ai, e.gap FROM demo_ev e
    WHERE e.ctx = 'P' AND e.att > 1;

  FOR s IN
    SELECT sp.*, c.id AS student_id, l.lesson_id, l.days_ago, l.practice_asg,
           ex.exercise_id, ex.exercise_type, ex.version_id, ex.question_data, ex.answer_key
    FROM demo_spec sp
    JOIN demo_cast c ON c.idx = sp.stu
    JOIN demo_lesson l ON l.seq = sp.seq
    JOIN LATERAL (
      SELECT t.exercise_id, e.exercise_type, v.id AS version_id, v.question_data, v.answer_key
      FROM (SELECT x.exercise_id, row_number() OVER (ORDER BY x.order_index, x.exercise_id) AS pos
            FROM aitutor.lesson_exercises x JOIN aitutor.exercises ee ON ee.id = x.exercise_id AND ee.status = 'APPROVED'
            WHERE x.lesson_id = l.lesson_id) t
      JOIN aitutor.exercises e ON e.id = t.exercise_id
      JOIN LATERAL (SELECT id, question_data, answer_key FROM aitutor.exercise_versions
                    WHERE exercise_id = e.id ORDER BY version_number DESC LIMIT 1) v ON true
      WHERE t.pos = sp.pos) ex ON true
    ORDER BY sp.stu, sp.seq, sp.pos, sp.att
  LOOP
    v_submitted := v_day0 - make_interval(days => s.days_ago) + make_interval(days => 1 + (s.stu % 3) + s.gap)
      + interval '17 hours' + make_interval(mins => s.stu * 11 + s.pos * 3);
    v_started := v_submitted - make_interval(secs => 45 + (s.pos * 13) % 60);
    v_answer := pg_temp.demo_answer(s.exercise_type, s.question_data, s.answer_key, s.ok, s.err);
    v_inter := CASE s.exercise_type
      WHEN 'TAP_TO_COUNT' THEN jsonb_build_object('kind', 'TAP_TO_COUNT',
        'targetCount', jsonb_array_length(s.question_data->'objects'),
        'responseCount', (SELECT (o->>'label')::int FROM jsonb_array_elements(s.question_data->'options') o
                          WHERE o->>'id' = v_answer->>'optionId'),
        'selectedCount', jsonb_array_length(v_answer->'objectIds'))
      WHEN 'DRAG_DROP' THEN jsonb_build_object('kind', 'DRAG_DROP',
        'targetCount', COALESCE((s.question_data->>'targetCount')::int, (s.answer_key->>'count')::int),
        'selectedCount', jsonb_array_length(v_answer->'itemIds'))
      WHEN 'MULTIPLE_CHOICE' THEN jsonb_build_object('kind', 'CHOICE_ONLY')
      ELSE jsonb_build_object('kind', s.exercise_type) END;
    INSERT INTO aitutor.attempts(student_id, exercise_id, exercise_version_id, lesson_id, assignment_id,
      attempt_number, answer_data, is_correct, score, status, started_at, submitted_at, context,
      representation_id, counted_evidence, interaction_evidence)
    VALUES (s.student_id, s.exercise_id, s.version_id, s.lesson_id, s.practice_asg, s.att, v_answer, s.ok,
      CASE WHEN s.ok THEN 1 ELSE 0 END, 'SUBMITTED', v_started, v_submitted, 'PRACTICE',
      s.question_data->>'representationId', s.exercise_type IN ('TAP_TO_COUNT', 'DRAG_DROP'), v_inter)
    RETURNING id INTO v_attempt;

    IF s.err IS NOT NULL THEN
      INSERT INTO aitutor.error_evidences(attempt_id, error_type_id, confidence, detected_at)
      SELECT v_attempt, et.id, 1.000, v_submitted FROM aitutor.error_types et WHERE et.code = s.err;
      IF NOT FOUND THEN RAISE EXCEPTION 'Unknown error type %', s.err; END IF;
    END IF;
    FOR i IN 1..s.hints LOOP
      SELECT h.id, h.hint_content INTO v_hint FROM aitutor.exercise_hints h
      WHERE h.exercise_version_id = s.version_id AND h.level = i AND h.status = 'APPROVED';
      IF v_hint.id IS NOT NULL THEN
        INSERT INTO aitutor.hint_usages(attempt_id, exercise_hint_id, level, source, displayed_content, requested_at)
        VALUES (v_attempt, v_hint.id, i, 'EDITORIAL', v_hint.hint_content, v_started + make_interval(secs => 12 * i));
      END IF;
    END LOOP;
    FOR i IN 1..s.ai LOOP
      INSERT INTO aitutor.hint_usages(attempt_id, exercise_hint_id, level, source, displayed_content, requested_at)
      VALUES (v_attempt, NULL, s.hints + i, 'AI',
        jsonb_build_object('text', 'Em thử chỉ vào từng đồ vật hoặc từng số và làm thật chậm nhé.', 'supportLevel', 'LOW'),
        v_started + make_interval(secs => 12 * (s.hints + i)));
    END LOOP;
  END LOOP;

  -- ---------------------------------------------------------------- assessments
  CREATE TEMP TABLE demo_reps(r text) ON COMMIT DROP;
  FOR a IN
    SELECT x.stu, x.seq, x.wrong, x.att, c.id AS student_id, l.lesson_id, l.skill, l.days_ago, l.total, l.assess_asg,
           l.assessment_id, l.set_id
    FROM demo_as x JOIN demo_cast c ON c.idx = x.stu JOIN demo_lesson l ON l.seq = x.seq
    ORDER BY x.stu, x.seq, x.att
  LOOP
    v_begin := v_day0 - make_interval(days => a.days_ago) + make_interval(days => 2 + (a.stu % 2) + 3 * (a.att - 1))
      + interval '16 hours' + make_interval(mins => a.stu * 9);
    v_completed := v_begin + make_interval(secs => 55 * a.total);
    v_correct := a.total - cardinality(a.wrong);
    SELECT qs.policy_version, qs.max_score INTO v_set FROM aitutor.assessment_question_sets qs WHERE qs.id = a.set_id;

    INSERT INTO aitutor.assessment_sessions(assessment_id, student_id, skill_id, lesson_id, question_set_version,
      attempt_number, status, started_at, completed_at, correct_count, total_count, question_set_id,
      policy_version, max_score, earned_score, assignment_id)
    SELECT a.assessment_id, a.student_id, sk.id, a.lesson_id, 'assignment-' || a.assess_asg, a.att, 'COMPLETED',
      v_begin, v_completed, v_correct, a.total, a.set_id, v_set.policy_version, v_set.max_score,
      CASE WHEN a.set_id IS NULL THEN NULL ELSE 0 END, a.assess_asg
    FROM aitutor.skills sk WHERE sk.code = a.skill AND sk.grade_id = v_grade
    RETURNING id INTO v_session;

    v_direct := 0; v_earned := 0;
    TRUNCATE demo_reps;
    FOR q IN
      SELECT t.pos, t.exercise_id, t.points, e.exercise_type, v.id AS version_id, v.question_data, v.answer_key
      FROM (
        SELECT sq.order_index AS pos, sq.exercise_id, sq.exercise_version_id, sq.points
        FROM aitutor.assessment_set_questions sq WHERE sq.question_set_id = a.set_id
        UNION ALL
        SELECT ae.pos, ae.exercise_id, (SELECT id FROM aitutor.exercise_versions WHERE exercise_id = ae.exercise_id
                                        ORDER BY version_number DESC LIMIT 1), ae.points
        FROM (SELECT row_number() OVER (ORDER BY order_index)::int AS pos, exercise_id, points
              FROM aitutor.assessment_exercises WHERE assessment_id = a.assessment_id) ae
        WHERE a.set_id IS NULL AND ae.pos <= a.total
      ) t
      JOIN aitutor.exercises e ON e.id = t.exercise_id
      JOIN aitutor.exercise_versions v ON v.id = t.exercise_version_id
      ORDER BY t.pos
    LOOP
      v_wrong := q.pos = ANY (a.wrong);
      SELECT ev.err INTO v_err FROM demo_ev ev
      WHERE ev.ctx = 'A' AND ev.stu = a.stu AND ev.seq = a.seq AND ev.pos = q.pos AND ev.att = a.att;
      v_answer := pg_temp.demo_answer(q.exercise_type, q.question_data, q.answer_key, NOT v_wrong, v_err);
      v_inter := CASE q.exercise_type
        WHEN 'TAP_TO_COUNT' THEN jsonb_build_object('kind', 'TAP_TO_COUNT',
          'targetCount', jsonb_array_length(q.question_data->'objects'),
          'responseCount', (SELECT (o->>'label')::int FROM jsonb_array_elements(q.question_data->'options') o
                            WHERE o->>'id' = v_answer->>'optionId'),
          'selectedCount', jsonb_array_length(v_answer->'objectIds'))
        WHEN 'DRAG_DROP' THEN jsonb_build_object('kind', 'DRAG_DROP',
          'targetCount', COALESCE((q.question_data->>'targetCount')::int, (q.answer_key->>'count')::int),
          'selectedCount', jsonb_array_length(v_answer->'itemIds'))
        WHEN 'MULTIPLE_CHOICE' THEN jsonb_build_object('kind', 'CHOICE_ONLY')
        ELSE jsonb_build_object('kind', q.exercise_type) END;
      INSERT INTO aitutor.assessment_session_questions(session_id, exercise_id, exercise_version_id, order_index)
      VALUES (v_session, q.exercise_id, q.version_id, q.pos);
      INSERT INTO aitutor.attempts(student_id, exercise_id, exercise_version_id, lesson_id, assessment_id,
        assignment_id, assessment_session_id, attempt_number, answer_data, is_correct, score, status,
        started_at, submitted_at, context, representation_id, counted_evidence, interaction_evidence)
      VALUES (a.student_id, q.exercise_id, q.version_id, a.lesson_id, a.assessment_id, a.assess_asg, v_session, 1,
        v_answer, NOT v_wrong, CASE WHEN v_wrong THEN 0 ELSE 1 END, 'SUBMITTED',
        v_begin + make_interval(secs => 55 * (q.pos - 1)), v_begin + make_interval(secs => 55 * q.pos),
        'ASSESSMENT', q.question_data->>'representationId', q.exercise_type IN ('TAP_TO_COUNT', 'DRAG_DROP'), v_inter)
      RETURNING id INTO v_attempt;
      INSERT INTO demo_reps VALUES (q.question_data->>'representationId');
      IF NOT v_wrong THEN
        v_earned := v_earned + COALESCE(q.points, 1);
        IF q.exercise_type IN ('TAP_TO_COUNT', 'DRAG_DROP') THEN v_direct := v_direct + 1; END IF;
      END IF;
      IF v_err IS NOT NULL THEN
        INSERT INTO aitutor.error_evidences(attempt_id, error_type_id, confidence, detected_at)
        SELECT v_attempt, et.id, 1.000, v_begin + make_interval(secs => 55 * q.pos)
        FROM aitutor.error_types et WHERE et.code = v_err;
        IF NOT FOUND THEN RAISE EXCEPTION 'Unknown error type %', v_err; END IF;
      END IF;
    END LOOP;

    IF a.set_id IS NOT NULL THEN
      UPDATE aitutor.assessment_sessions SET earned_score = v_earned WHERE id = v_session;
    END IF;
    SELECT count(DISTINCT r) INTO v_reps FROM demo_reps;
    v_level := pg_temp.demo_level(a.skill, v_correct, a.total, v_direct, v_reps);
    INSERT INTO aitutor.assessment_result_snapshots(session_id, student_id, skill_id, policy_id, policy_version,
      mastery_level, question_count, valid_count, correct_count, independent_correct_count, representation_count,
      normalized_score, evidence_summary, completed_at)
    SELECT v_session, a.student_id, sk.id, a.skill,
      COALESCE(v_set.policy_version, 'num01-v1'), v_level, a.total, a.total, v_correct, v_direct, v_reps,
      v_correct::numeric / a.total,
      CASE WHEN a.skill IN ('NUM-02', 'NUM-03', 'NUM-06', 'NUM-07')
        THEN jsonb_build_object('summaryVersion', 1, 'recognition', 'CLIENT_REPORTED_UNVERIFIED')
        ELSE jsonb_build_object('summaryVersion', 1) END, v_completed
    FROM aitutor.skills sk WHERE sk.code = a.skill AND sk.grade_id = v_grade;
    INSERT INTO aitutor.mastery(student_id, skill_id, mastery_level, mastery_score, attempt_count,
      independent_correct_count, last_assessed_at)
    SELECT a.student_id, sk.id, v_level, v_correct::numeric / a.total, a.total, v_direct, v_completed
    FROM aitutor.skills sk WHERE sk.code = a.skill AND sk.grade_id = v_grade
    ON CONFLICT (student_id, skill_id) DO UPDATE SET mastery_level = EXCLUDED.mastery_level,
      mastery_score = EXCLUDED.mastery_score, attempt_count = EXCLUDED.attempt_count,
      independent_correct_count = EXCLUDED.independent_correct_count, last_assessed_at = EXCLUDED.last_assessed_at;
  END LOOP;

  -- ---------------------------------------------------------------- progress of every recipient
  UPDATE aitutor.assignment_students r SET
    status = CASE WHEN w.done >= l.n_items THEN 'COMPLETED' WHEN w.done > 0 THEN 'IN_PROGRESS' ELSE 'ASSIGNED' END,
    completed_at = CASE WHEN w.done >= l.n_items THEN w.last_at END
  FROM demo_lesson l
  JOIN LATERAL (SELECT t.student_id, count(DISTINCT t.exercise_id) AS done, max(t.submitted_at) AS last_at
                FROM aitutor.attempts t WHERE t.assignment_id = l.practice_asg AND t.status = 'SUBMITTED'
                GROUP BY t.student_id) w ON true
  WHERE r.assignment_id = l.practice_asg AND r.student_id = w.student_id;

  UPDATE aitutor.assignment_students r SET status = 'COMPLETED', completed_at = x.completed_at
  FROM aitutor.assessment_sessions x
  WHERE x.assignment_id = r.assignment_id AND x.student_id = r.student_id AND x.status = 'COMPLETED';

  RAISE NOTICE 'seed: class % ready (% students, % lessons)', v_class,
    (SELECT count(*) FROM aitutor.classroom_students WHERE classroom_id = v_class),
    (SELECT count(*) FROM demo_lesson);
END
$seed$;
