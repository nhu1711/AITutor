SET search_path TO aitutor, public;

-- Existing sessions remain unassigned. No learning history is rewritten.
ALTER TABLE assessment_sessions ADD COLUMN assignment_id BIGINT REFERENCES assignments(id);
ALTER TABLE assessments ADD COLUMN created_by_teacher_id BIGINT REFERENCES users(id);
CREATE INDEX idx_assessments_teacher ON assessments(created_by_teacher_id)
  WHERE created_by_teacher_id IS NOT NULL;
CREATE INDEX idx_assessment_sessions_assignment_student
  ON assessment_sessions(assignment_id, student_id)
  WHERE assignment_id IS NOT NULL;
CREATE INDEX idx_attempts_assignment_student
  ON attempts(assignment_id, student_id)
  WHERE assignment_id IS NOT NULL;
