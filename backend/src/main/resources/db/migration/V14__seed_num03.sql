-- NUM-03 content only. Existing records are never overwritten; conflicting codes fail migration.
-- Handwriting results are client-reported and the num03-v1 thresholds are experimental.
DO $$
DECLARE
  v_grade bigint; v_subject bigint; v_topic bigint; v_outcome bigint; v_skill bigint; v_lesson bigint;
  v_material bigint; v_assessment bigint; v_exercise bigint; v_version bigint; v_set bigint;
  v_id text; v_code text; v_repr text; v_question jsonb; v_set_code text; v_position integer;
  v_number integer; v_offset integer; v_hint integer;
  v_hints text[] := ARRAY['Hãy viết chậm từng nét trong ô.',
    'Em có thể xóa để viết lại.', 'Quan sát hình dạng chữ số trước khi viết.',
    'Em hãy viết lại chữ số thật rõ nhé.'];
  v_levels text[] := ARRAY['LOW','LOW','MEDIUM','HIGH'];
  v_order integer[] := ARRAY[0,4,8,1,5,9,2,6,10,3,7];
BEGIN
  SELECT id INTO STRICT v_grade FROM aitutor.grades WHERE grade_number=1;
  SELECT id INTO STRICT v_subject FROM aitutor.subjects WHERE code='MATH';
  SELECT id INTO STRICT v_topic FROM aitutor.topics WHERE code='TOP-NUM10';
  SELECT id INTO STRICT v_outcome FROM aitutor.learning_outcomes WHERE code='M1-N01';
  INSERT INTO aitutor.skills(code,name,observable_indicator,subject_id,grade_id,review_status)
    VALUES ('NUM-03','Viết/chọn ký hiệu số từ 0 đến 10','Viết các chữ số từ 0 đến 10.',v_subject,v_grade,'DRAFT') RETURNING id INTO v_skill;
  INSERT INTO aitutor.outcome_skills(outcome_id,skill_id) VALUES (v_outcome,v_skill);
  INSERT INTO aitutor.skill_prerequisites(skill_id,prerequisite_skill_id)
    SELECT v_skill,id FROM aitutor.skills WHERE code IN ('NUM-01','NUM-02');
  IF (SELECT count(*) FROM aitutor.skill_prerequisites WHERE skill_id=v_skill) <> 2 THEN
    RAISE EXCEPTION 'Missing NUM-03 prerequisites';
  END IF;
  INSERT INTO aitutor.lessons(topic_id,code,title,description,order_index,status)
    VALUES (v_topic,'LESSON-NUM-WRITE','Viết/chọn ký hiệu số từ 0 đến 10','Tập viết chữ số trên bảng.',3,'PUBLISHED') RETURNING id INTO v_lesson;
  INSERT INTO aitutor.lesson_skills(lesson_id,skill_id,role) VALUES (v_lesson,v_skill,'PRIMARY');
  INSERT INTO aitutor.learning_materials(code,title,material_type,status)
    VALUES ('MAT-NUM-WRITE','Viết/chọn ký hiệu số từ 0 đến 10','TEXT','APPROVED') RETURNING id INTO v_material;
  INSERT INTO aitutor.lesson_materials(lesson_id,material_id,order_index) VALUES (v_lesson,v_material,1);
  INSERT INTO aitutor.material_skills(material_id,skill_id) VALUES (v_material,v_skill);
  INSERT INTO aitutor.material_components(material_id,component_type,order_index,content) VALUES
    (v_material,'TEXT',1,jsonb_build_object('text','Tập viết chữ số trên bảng.')),
    (v_material,'TEXT',2,jsonb_build_object('text','Quan sát hình dạng chữ số, rồi dùng chuột hoặc ngón tay viết vào ô. Chọn Xóa và viết lại khi cần.'));
  IF EXISTS (SELECT 1 FROM aitutor.assessments WHERE title='Kiểm tra viết/chọn ký hiệu số từ 0 đến 10') THEN
    RAISE EXCEPTION 'Conflicting NUM-03 assessment title; review existing data';
  END IF;
  INSERT INTO aitutor.assessments(title,description,status,hints_allowed)
    VALUES ('Kiểm tra viết/chọn ký hiệu số từ 0 đến 10','Em hãy tự làm từng câu nhé.','PUBLISHED',false) RETURNING id INTO v_assessment;
  FOR v_number IN 0..10 LOOP
    v_id := CASE WHEN v_number=5 THEN 'exercise-n03-write-5' ELSE 'skill-num-03-write_number-' || v_number END;
    v_code := CASE WHEN v_number=5 THEN 'EX-N03-WRITE-5' ELSE upper(v_id) END;
    v_repr := CASE WHEN v_number=5 THEN 'handwritten-digit-5' ELSE 'write_number-' || v_number END;
    v_question := jsonb_build_object('id',v_id,'versionId',v_id || '-v1','representationId',v_repr,'code',v_code,
      'title','Em tập viết số','type','WRITE_NUMBER','difficulty','EASY','instruction','Hãy viết số ' || v_number || ' vào ô bên dưới.',
      'instructionTts','Hãy viết số ' || v_number || ' vào ô bên dưới.','displayedNumber',v_number,'objects','[]'::jsonb,'skillId','skill-num-03');
    INSERT INTO aitutor.exercises(code,title,exercise_type,difficulty,status) VALUES(v_code,'Em tập viết số','WRITE_NUMBER','EASY','APPROVED') RETURNING id INTO v_exercise;
    INSERT INTO aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key)
      VALUES(v_exercise,1,v_question,jsonb_build_object('value',v_number)) RETURNING id INTO v_version;
    PERFORM aitutor.publish_exercise_version(v_version);
    INSERT INTO aitutor.exercise_skills(exercise_id,skill_id) VALUES(v_exercise,v_skill);
    INSERT INTO aitutor.lesson_exercises(lesson_id,exercise_id,order_index) VALUES(v_lesson,v_exercise,CASE WHEN v_number=5 THEN 1 WHEN v_number>5 THEN v_number+1 ELSE v_number+2 END);
    FOR v_hint IN 1..4 LOOP
      INSERT INTO aitutor.exercise_hints(exercise_version_id,level,hint_content)
        VALUES(v_version,v_hint,jsonb_build_object('text',v_hints[v_hint],'supportLevel',v_levels[v_hint]));
    END LOOP;
    v_id := 'assessment-skill-num-03-' || v_number;
    v_code := 'ASMT-N03-' || lpad(v_number::text,2,'0');
    v_question := jsonb_build_object('id',v_id,'versionId',v_id || '-v1','representationId','WRITE_NUMBER-' || v_number,
      'code','EX-N03-WRITE-5','title','Em tập viết số','type','WRITE_NUMBER','difficulty','EASY',
      'instruction','Hãy viết số ' || v_number || ' vào ô bên dưới.','instructionTts','Hãy viết số ' || v_number || ' vào ô bên dưới.',
      'displayedNumber',v_number,'objects','[]'::jsonb,'skillId','skill-num-03');
    INSERT INTO aitutor.exercises(code,title,exercise_type,difficulty,status) VALUES(v_code,'Em tập viết số','WRITE_NUMBER','EASY','APPROVED') RETURNING id INTO v_exercise;
    INSERT INTO aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key)
      VALUES(v_exercise,1,v_question,jsonb_build_object('value',v_number)) RETURNING id INTO v_version;
    PERFORM aitutor.publish_exercise_version(v_version);
    INSERT INTO aitutor.exercise_skills(exercise_id,skill_id) VALUES(v_exercise,v_skill);
    INSERT INTO aitutor.assessment_exercises(assessment_id,exercise_id,order_index,points)
      VALUES(v_assessment,v_exercise,v_number+1,1);
  END LOOP;
  FOREACH v_set_code IN ARRAY ARRAY['A','B'] LOOP
    INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version)
      VALUES(v_assessment,v_skill,v_lesson,v_set_code,1,'num03-v1') RETURNING id INTO v_set;
    v_offset := CASE WHEN v_set_code='A' THEN 0 ELSE 5 END;
    FOR v_position IN 1..11 LOOP
      v_number := v_order[((v_position-1+v_offset) % 11)+1];
      SELECT e.id,v.id INTO STRICT v_exercise,v_version FROM aitutor.exercises e
        JOIN aitutor.exercise_versions v ON v.exercise_id=e.id AND v.version_number=1
        WHERE e.code='ASMT-N03-' || lpad(v_number::text,2,'0');
      INSERT INTO aitutor.assessment_set_questions(question_set_id,order_index,exercise_id,exercise_version_id,points)
        VALUES(v_set,v_position,v_exercise,v_version,1);
    END LOOP;
    UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=v_set;
  END LOOP;
END $$;
