SET search_path TO aitutor, public;

ALTER TABLE exercises DROP CONSTRAINT IF EXISTS exercises_exercise_type_check;
ALTER TABLE exercises ADD CONSTRAINT exercises_exercise_type_check CHECK (exercise_type IN (
  'MULTIPLE_CHOICE','MULTI_SELECT','DRAG_DROP','MATCHING','ORDERING','FILL_BLANK',
  'SORTING','NUMBER_LINE','TEN_FRAME','GROUP_SPLIT','CLOCK_INTERACTION',
  'MEASUREMENT','TAP_TO_COUNT','SPEAK_NUMBER','WRITE_NUMBER','PLACE_VALUE','OPS_ACTIVITY'));

CREATE TABLE assessment_sessions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  assessment_id BIGINT NOT NULL REFERENCES assessments(id),
  student_id BIGINT NOT NULL REFERENCES users(id),
  skill_id BIGINT NOT NULL REFERENCES skills(id),
  lesson_id BIGINT NOT NULL REFERENCES lessons(id),
  question_set_version VARCHAR(80) NOT NULL,
  attempt_number INT NOT NULL CHECK (attempt_number > 0),
  status VARCHAR(12) NOT NULL DEFAULT 'IN_PROGRESS'
    CHECK (status IN ('IN_PROGRESS','COMPLETED','ABANDONED')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  correct_count INT,
  total_count INT NOT NULL CHECK (total_count > 0),
  UNIQUE (assessment_id, student_id, attempt_number)
);
CREATE UNIQUE INDEX ux_active_assessment_session
  ON assessment_sessions(assessment_id, student_id) WHERE status='IN_PROGRESS';
CREATE TABLE assessment_session_questions (
  session_id BIGINT NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
  exercise_id BIGINT NOT NULL REFERENCES exercises(id),
  exercise_version_id BIGINT NOT NULL,
  order_index INT NOT NULL,
  PRIMARY KEY(session_id, exercise_id),
  UNIQUE(session_id, order_index),
  FOREIGN KEY (exercise_version_id, exercise_id) REFERENCES exercise_versions(id, exercise_id)
);

ALTER TABLE attempts ADD COLUMN context VARCHAR(12) NOT NULL DEFAULT 'PRACTICE'
  CHECK (context IN ('PRACTICE','ASSESSMENT'));
ALTER TABLE attempts DROP CONSTRAINT IF EXISTS attempts_status_check;
ALTER TABLE attempts ADD CONSTRAINT attempts_status_check CHECK (status IN ('IN_PROGRESS','SUBMITTED','GRADED','ABANDONED'));
ALTER TABLE attempts ADD COLUMN assessment_session_id BIGINT REFERENCES assessment_sessions(id);
ALTER TABLE attempts ADD COLUMN representation_id VARCHAR(100);
ALTER TABLE attempts ADD COLUMN counted_evidence BOOLEAN;
ALTER TABLE attempts ADD COLUMN interaction_evidence JSONB;
ALTER TABLE attempts ADD CONSTRAINT attempt_context_session_check CHECK (
  (context='PRACTICE' AND assessment_session_id IS NULL)
  OR (context='ASSESSMENT' AND assessment_session_id IS NOT NULL));
CREATE UNIQUE INDEX ux_assessment_question_attempt
  ON attempts(assessment_session_id, exercise_id) WHERE context='ASSESSMENT';
CREATE UNIQUE INDEX ux_active_practice_attempt
  ON attempts(student_id, exercise_id) WHERE context='PRACTICE' AND status='IN_PROGRESS';
CREATE INDEX idx_attempts_practice_progress
  ON attempts(student_id, exercise_id, submitted_at DESC) WHERE context='PRACTICE';
