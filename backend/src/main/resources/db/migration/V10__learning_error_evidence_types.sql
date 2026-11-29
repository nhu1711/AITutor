SET search_path TO aitutor, public;

-- These codes describe observable answer mismatches, not a diagnosis of why a child erred.
INSERT INTO error_types(code,name,description) VALUES
  ('OBJECT_SELECTION_INCOMPLETE','Chưa chọn đủ đồ vật','Số đồ vật được chạm ít hơn số đồ vật trong câu hỏi.'),
  ('QUANTITY_CHOICE_MISMATCH','Số chọn không khớp thao tác','Số được chọn khác số đồ vật đã chạm.'),
  ('TARGET_COUNT_MISMATCH','Số đồ vật trong khay chưa đúng','Số đồ vật được đưa vào khay khác số lượng yêu cầu.')
ON CONFLICT (code) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_error_evidences_attempt_type
  ON error_evidences(attempt_id,error_type_id);
