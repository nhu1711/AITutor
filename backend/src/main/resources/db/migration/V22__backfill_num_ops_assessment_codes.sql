SET search_path TO aitutor, public;

-- Match the original system assessment by its seeded title and linked skill.
-- Never overwrite an existing code or assign a teacher-created assessment.
DO $$
DECLARE
  item record;
  target_id bigint;
  candidate_count integer;
  public_code text;
BEGIN
  FOR item IN
    SELECT id, code, name FROM skills
    WHERE code ~ '^(NUM-(0[2-9]|1[0-6])|OPS-0[1-9])$'
  LOOP
    public_code := 'assessment-skill-' || lower(item.code);
    SELECT count(DISTINCT a.id), min(a.id) INTO candidate_count, target_id
    FROM assessments a
    JOIN assessment_exercises ae ON ae.assessment_id = a.id
    JOIN exercise_skills es ON es.exercise_id = ae.exercise_id
    WHERE es.skill_id = item.id
      AND a.created_by_teacher_id IS NULL
      AND a.title = 'Kiểm tra ' || translate(left(item.name, 1),
        'ABCDEFGHIJKLMNOPQRSTUVWXYZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ',
        'abcdefghijklmnopqrstuvwxyzàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ')
        || substring(item.name FROM 2)
      AND NOT EXISTS (
        SELECT 1 FROM assessment_exercises other_ae
        JOIN exercise_skills other_es ON other_es.exercise_id = other_ae.exercise_id
        WHERE other_ae.assessment_id = a.id AND other_es.skill_id <> item.id
      );

    IF candidate_count > 1 THEN
      RAISE EXCEPTION 'Ambiguous system assessment for skill %', item.code;
    END IF;
    IF candidate_count = 1 AND EXISTS (
      SELECT 1 FROM assessments WHERE code = public_code AND id <> target_id
    ) THEN
      RAISE EXCEPTION 'Assessment code already in use: %', public_code;
    END IF;
    IF candidate_count = 1 THEN
      UPDATE assessments SET code = public_code WHERE id = target_id AND code IS NULL;
    END IF;
  END LOOP;
END $$;
