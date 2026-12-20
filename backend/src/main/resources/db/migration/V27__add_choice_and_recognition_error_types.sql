SET search_path TO aitutor, public;

-- Recognition codes describe the client-reported value; they do not validate speech or handwriting.
INSERT INTO error_types(code, name, description) VALUES
  ('NUMBER_CHOICE_WRONG', 'Chọn số khác đáp án', 'Nhãn số đã chọn khác nhãn số của đáp án.'),
  ('SPOKEN_NUMBER_MISMATCH', 'Số đọc được nhận diện khác đáp án', 'Số được nhận diện từ lời nói khác đáp án; nhận diện chưa được kiểm chứng.'),
  ('DIGITS_REVERSED', 'Hai chữ số được nhận diện đảo vị trí', 'Giá trị được nhận diện có hai chữ số đổi vị trí so với đáp án; nhận diện chưa được kiểm chứng.'),
  ('WRITTEN_NUMBER_MISMATCH', 'Số viết được nhận diện khác đáp án', 'Số được nhận diện từ chữ viết khác đáp án; nhận diện chưa được kiểm chứng.')
ON CONFLICT (code) DO NOTHING;

WITH forms(code, exercise_type) AS (VALUES
  ('OFF_BY_ONE', 'MULTIPLE_CHOICE'),
  ('NUMBER_CHOICE_WRONG', 'MULTIPLE_CHOICE'),
  ('OFF_BY_ONE', 'SPEAK_NUMBER'),
  ('SPOKEN_NUMBER_MISMATCH', 'SPEAK_NUMBER'),
  ('OFF_BY_ONE', 'WRITE_NUMBER'),
  ('DIGITS_REVERSED', 'WRITE_NUMBER'),
  ('WRITTEN_NUMBER_MISMATCH', 'WRITE_NUMBER')
)
INSERT INTO error_type_skills(error_type_id, skill_id)
SELECT DISTINCT et.id, s.id
FROM forms f
JOIN error_types et ON et.code=f.code
JOIN exercises e ON e.exercise_type=f.exercise_type AND e.status='APPROVED'
JOIN exercise_skills es ON es.exercise_id=e.id
JOIN skills s ON s.id=es.skill_id AND s.review_status='APPROVED'
WHERE f.exercise_type<>'MULTIPLE_CHOICE' OR EXISTS (
  SELECT 1 FROM exercise_versions v
  WHERE v.exercise_id=e.id
    AND v.version_number=(SELECT max(v2.version_number) FROM exercise_versions v2 WHERE v2.exercise_id=e.id)
    AND jsonb_typeof(v.question_data->'options')='array'
    AND jsonb_array_length(v.question_data->'options')>=2
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(v.question_data->'options') item
      WHERE coalesce(item->>'label','') !~ '^(0|[1-9][0-9]{0,2})$'
    )
)
ON CONFLICT DO NOTHING;
