SET search_path TO aitutor, public;

-- Published question sets and completed result snapshots are immutable. Copy each current
-- published set into a new version, then retire v1 for future sessions. Existing sessions
-- remain pinned to their original set and policy_version.
DO $$
DECLARE
  source_set record;
  new_set_id bigint;
  next_version integer;
BEGIN
  FOR source_set IN
    SELECT DISTINCT ON (qs.assessment_id, qs.set_code)
      qs.id, qs.assessment_id, qs.skill_id, qs.lesson_id, qs.set_code, s.code skill_code
    FROM assessment_question_sets qs
    JOIN skills s ON s.id=qs.skill_id
    WHERE s.code IN ('NUM-12', 'NUM-13')
      AND qs.status='PUBLISHED'
      AND qs.policy_version=lower(replace(s.code, '-', '')) || '-v1'
    ORDER BY qs.assessment_id, qs.set_code, qs.version_number DESC
  LOOP
    SELECT coalesce(max(version_number), 0)+1 INTO next_version
    FROM assessment_question_sets
    WHERE assessment_id=source_set.assessment_id AND set_code=source_set.set_code;

    INSERT INTO assessment_question_sets(
      assessment_id, skill_id, lesson_id, set_code, version_number, policy_version
    ) VALUES (
      source_set.assessment_id, source_set.skill_id, source_set.lesson_id,
      source_set.set_code, next_version,
      lower(replace(source_set.skill_code, '-', '')) || '-v2'
    ) RETURNING id INTO new_set_id;

    INSERT INTO assessment_set_questions(question_set_id, order_index, exercise_id, exercise_version_id, points)
    SELECT new_set_id, order_index, exercise_id, exercise_version_id, points
    FROM assessment_set_questions WHERE question_set_id=source_set.id;

    UPDATE assessment_question_sets SET status='PUBLISHED' WHERE id=new_set_id;

    UPDATE assessment_set_selections sel
    SET question_set_id=new_set_id, selected_at=now()
    WHERE sel.assessment_id=source_set.assessment_id
      AND sel.question_set_id IN (
        SELECT old.id FROM assessment_question_sets old
        WHERE old.assessment_id=source_set.assessment_id
          AND old.set_code=source_set.set_code
          AND old.policy_version=lower(replace(source_set.skill_code, '-', '')) || '-v1'
      );

    UPDATE assessment_question_sets old SET status='RETIRED'
    WHERE old.assessment_id=source_set.assessment_id
      AND old.set_code=source_set.set_code
      AND old.policy_version=lower(replace(source_set.skill_code, '-', '')) || '-v1'
      AND old.status='PUBLISHED';
  END LOOP;
END $$;
