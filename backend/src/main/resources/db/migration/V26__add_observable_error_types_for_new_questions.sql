SET search_path TO aitutor, public;

-- These labels describe an observable answer state, never a cause or diagnosis.
INSERT INTO error_types(code, name, description) VALUES
  ('OFF_BY_ONE', 'Kết quả lệch một đơn vị', 'Số đã điền cách đáp án đúng một đơn vị.'),
  ('FILL_VALUE_MISMATCH', 'Số điền chưa đúng', 'Số đã điền khác đáp án.'),
  ('ORDER_WRONG_POSITION', 'Thứ tự số chưa đúng', 'Có ít nhất một số ở vị trí khác đáp án.'),
  ('PLACE_VALUE_SWAPPED', 'Đảo chục và đơn vị', 'Số chục và số đơn vị đã nhập đổi chỗ so với đáp án.'),
  ('PLACE_VALUE_MISMATCH', 'Chục hoặc đơn vị chưa đúng', 'Số chục hoặc số đơn vị đã nhập khác đáp án.'),
  ('OPERATION_RESULT_WRONG', 'Kết quả phép tính chưa đúng', 'Kết quả hoặc lựa chọn cuối khác đáp án.'),
  ('OPERATION_MODEL_MISMATCH', 'Thao tác phép tính chưa khớp', 'Kết quả cuối đúng nhưng thao tác chọn, bước nhảy hoặc khung mười chưa khớp.'),
  ('MATCHING_PAIR_MISMATCH', 'Cặp nối chưa đúng', 'Có ít nhất một cặp nối khác đáp án.'),
  ('SORTING_CATEGORY_MISMATCH', 'Nhóm phân loại chưa đúng', 'Có ít nhất một đồ vật được đưa vào nhóm khác đáp án.')
ON CONFLICT (code) DO NOTHING;

-- Map only to approved skills that actually have an approved exercise of that form.
WITH forms(code, exercise_type) AS (VALUES
  ('OFF_BY_ONE', 'FILL_BLANK'),
  ('FILL_VALUE_MISMATCH', 'FILL_BLANK'),
  ('ORDER_WRONG_POSITION', 'ORDERING'),
  ('PLACE_VALUE_SWAPPED', 'PLACE_VALUE'),
  ('PLACE_VALUE_MISMATCH', 'PLACE_VALUE'),
  ('OPERATION_RESULT_WRONG', 'OPS_ACTIVITY'),
  ('OPERATION_MODEL_MISMATCH', 'OPS_ACTIVITY'),
  ('MATCHING_PAIR_MISMATCH', 'MATCHING'),
  ('SORTING_CATEGORY_MISMATCH', 'SORTING')
)
INSERT INTO error_type_skills(error_type_id, skill_id)
SELECT DISTINCT et.id, s.id
FROM forms f
JOIN error_types et ON et.code = f.code
JOIN exercises e ON e.exercise_type = f.exercise_type AND e.status = 'APPROVED'
JOIN exercise_skills es ON es.exercise_id = e.id
JOIN skills s ON s.id = es.skill_id AND s.review_status = 'APPROVED'
ON CONFLICT DO NOTHING;
