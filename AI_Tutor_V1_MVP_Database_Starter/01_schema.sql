-- AI TUTOR | PostgreSQL 15+ | BASED ON ORIGINAL CLASS DIAGRAM V1
-- Scope: sign-in model, curriculum, learning materials, interactive practice, tiered hints,
-- assessments, teacher assignments, error evidence and mastery. NO GAME MODULE.
BEGIN;
CREATE SCHEMA IF NOT EXISTS aitutor;
SET search_path TO aitutor, public;

-- 1. USER & CLASSROOM (v1 preserved, normalizing list<User> as enrollment)
CREATE TABLE IF NOT EXISTS grades (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  grade_number SMALLINT NOT NULL UNIQUE CHECK (grade_number BETWEEN 1 AND 12),
  name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  email VARCHAR(255) UNIQUE,
  password_hash TEXT, -- store only a secure hash; external auth provider can be used instead
  full_name VARCHAR(150) NOT NULL,
  role VARCHAR(12) NOT NULL CHECK (role IN ('STUDENT','TEACHER','PARENT','ADMIN')),
  status VARCHAR(12) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE','LOCKED')),
  grade_id BIGINT REFERENCES grades(id),
  phone_number VARCHAR(30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (role <> 'STUDENT' OR grade_id IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS classrooms (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  class_code VARCHAR(40) NOT NULL UNIQUE,
  grade_id BIGINT NOT NULL REFERENCES grades(id),
  teacher_id BIGINT NOT NULL REFERENCES users(id),
  school_year VARCHAR(15)
);
CREATE TABLE IF NOT EXISTS classroom_students (
  classroom_id BIGINT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(classroom_id,student_id)
);

-- 2. CURRICULUM: subject -> topic -> lesson; TT32 outcomes and fine-grained skills
CREATE TABLE IF NOT EXISTS subjects (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  status VARCHAR(12) NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','INACTIVE'))
);
CREATE TABLE IF NOT EXISTS grade_subjects (
  grade_id BIGINT NOT NULL REFERENCES grades(id),
  subject_id BIGINT NOT NULL REFERENCES subjects(id),
  PRIMARY KEY(grade_id,subject_id)
);
CREATE TABLE IF NOT EXISTS topics (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  grade_id BIGINT NOT NULL,
  subject_id BIGINT NOT NULL,
  code VARCHAR(40) NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  order_index INT NOT NULL DEFAULT 0,
  status VARCHAR(12) NOT NULL DEFAULT 'PUBLISHED' CHECK(status IN ('DRAFT','PUBLISHED','ARCHIVED')),
  FOREIGN KEY(grade_id,subject_id) REFERENCES grade_subjects(grade_id,subject_id)
);
CREATE TABLE IF NOT EXISTS learning_outcomes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_id BIGINT NOT NULL REFERENCES subjects(id),
  grade_id BIGINT NOT NULL REFERENCES grades(id),
  code VARCHAR(30) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  source_document VARCHAR(100) NOT NULL DEFAULT 'TT32/2018',
  source_page VARCHAR(25),
  FOREIGN KEY (grade_id,subject_id) REFERENCES grade_subjects(grade_id,subject_id)
);
CREATE TABLE IF NOT EXISTS skills (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  observable_indicator TEXT,
  evidence_example TEXT,
  subject_id BIGINT NOT NULL REFERENCES subjects(id),
  grade_id BIGINT NOT NULL REFERENCES grades(id),
  review_status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (review_status IN ('DRAFT','TEACHER_REVIEWED','APPROVED','DEPRECATED')),
  FOREIGN KEY(grade_id,subject_id) REFERENCES grade_subjects(grade_id,subject_id)
);
CREATE TABLE IF NOT EXISTS outcome_skills (
  outcome_id BIGINT NOT NULL REFERENCES learning_outcomes(id) ON DELETE CASCADE,
  skill_id BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  PRIMARY KEY(outcome_id, skill_id)
);
CREATE TABLE IF NOT EXISTS skill_prerequisites (
  skill_id BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  prerequisite_skill_id BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  PRIMARY KEY(skill_id,prerequisite_skill_id),
  CHECK(skill_id <> prerequisite_skill_id)
);
CREATE TABLE IF NOT EXISTS lessons (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  topic_id BIGINT NOT NULL REFERENCES topics(id),
  code VARCHAR(40) NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  order_index INT NOT NULL DEFAULT 0,
  status VARCHAR(12) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED','ARCHIVED')),
  version INT NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE TABLE IF NOT EXISTS lesson_skills (
  lesson_id BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  skill_id BIGINT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  role VARCHAR(12) NOT NULL DEFAULT 'PRIMARY' CHECK(role IN ('PRIMARY','SUPPORTING')),
  PRIMARY KEY(lesson_id,skill_id)
);

-- 3. LEARNING MATERIAL: reusable, sequenced text, images, videos, audio and interactive explainers
CREATE TABLE IF NOT EXISTS learning_materials (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  title TEXT NOT NULL,
  material_type VARCHAR(20) NOT NULL DEFAULT 'MULTIMEDIA' CHECK(material_type IN ('TEXT','IMAGE','VIDEO','AUDIO','MULTIMEDIA','INTERACTIVE','LINK')),
  description TEXT,
  origin VARCHAR(12) NOT NULL DEFAULT 'EDITORIAL' CHECK(origin IN ('EDITORIAL','AI')),
  status VARCHAR(12) NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','APPROVED','ARCHIVED')),
  version INT NOT NULL DEFAULT 1 CHECK(version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS lesson_materials (
  lesson_id BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  material_id BIGINT NOT NULL REFERENCES learning_materials(id) ON DELETE RESTRICT,
  order_index INT NOT NULL DEFAULT 0,
  PRIMARY KEY(lesson_id,material_id)
);
CREATE TABLE IF NOT EXISTS material_skills (
  material_id BIGINT NOT NULL REFERENCES learning_materials(id) ON DELETE CASCADE,
  skill_id BIGINT NOT NULL REFERENCES skills(id),
  PRIMARY KEY(material_id,skill_id)
);
CREATE TABLE IF NOT EXISTS media_resources (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  storage_url TEXT NOT NULL,
  mime_type VARCHAR(120),
  alt_text TEXT,
  transcript TEXT,
  duration_seconds NUMERIC(10,2) CHECK(duration_seconds IS NULL OR duration_seconds >= 0),
  rights_note TEXT
);
CREATE TABLE IF NOT EXISTS material_components (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  material_id BIGINT NOT NULL REFERENCES learning_materials(id) ON DELETE CASCADE,
  component_type VARCHAR(20) NOT NULL CHECK(component_type IN ('TEXT','IMAGE','VIDEO','AUDIO','TTS','INTERACTIVE','EMBED')),
  order_index INT NOT NULL DEFAULT 0,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  media_resource_id BIGINT REFERENCES media_resources(id),
  UNIQUE(material_id,order_index)
);

-- 4. EXERCISES: reusable across lessons, assessment; various interaction renderers
CREATE TABLE IF NOT EXISTS exercises (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  title TEXT NOT NULL,
  exercise_type VARCHAR(30) NOT NULL CHECK (exercise_type IN (
    'MULTIPLE_CHOICE','MULTI_SELECT','DRAG_DROP','MATCHING','ORDERING',
    'FILL_BLANK','SORTING','NUMBER_LINE','TEN_FRAME','GROUP_SPLIT',
    'CLOCK_INTERACTION','MEASUREMENT')),
  difficulty VARCHAR(8) NOT NULL DEFAULT 'EASY' CHECK(difficulty IN ('EASY','MEDIUM','HARD')),
  status VARCHAR(12) NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','APPROVED','ARCHIVED')),
  origin VARCHAR(12) NOT NULL DEFAULT 'EDITORIAL' CHECK(origin IN ('EDITORIAL','AI')),
  instruction_audio_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS exercise_versions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  exercise_id BIGINT NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  version_number INT NOT NULL CHECK(version_number >= 1),
  question_data JSONB NOT NULL,
  answer_key JSONB NOT NULL,
  grading_rule JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(exercise_id,version_number),
  UNIQUE(id,exercise_id)
);
CREATE TABLE IF NOT EXISTS exercise_skills (
  exercise_id BIGINT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  skill_id BIGINT NOT NULL REFERENCES skills(id),
  weight NUMERIC(4,3) NOT NULL DEFAULT 1 CHECK(weight > 0 AND weight <= 1),
  PRIMARY KEY(exercise_id,skill_id)
);
CREATE TABLE IF NOT EXISTS lesson_exercises (
  lesson_id BIGINT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  exercise_id BIGINT NOT NULL REFERENCES exercises(id),
  order_index INT NOT NULL DEFAULT 0,
  PRIMARY KEY(lesson_id,exercise_id)
);

-- 5. MULTI-LEVEL HINTS: templates + immutable displayed content, including AI-generated hints
CREATE TABLE IF NOT EXISTS exercise_hints (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  exercise_version_id BIGINT NOT NULL REFERENCES exercise_versions(id) ON DELETE CASCADE,
  level SMALLINT NOT NULL CHECK(level BETWEEN 1 AND 5),
  hint_type VARCHAR(20) NOT NULL DEFAULT 'TEXT' CHECK(hint_type IN ('TEXT','AUDIO','VISUAL','ACTION','MULTIMODAL')),
  hint_content JSONB NOT NULL,
  source VARCHAR(12) NOT NULL DEFAULT 'EDITORIAL' CHECK(source IN ('EDITORIAL','AI')),
  status VARCHAR(12) NOT NULL DEFAULT 'APPROVED' CHECK(status IN ('DRAFT','APPROVED','ARCHIVED')),
  UNIQUE(exercise_version_id,level)
);
CREATE TABLE IF NOT EXISTS assessments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  status VARCHAR(12) NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','ASSIGNED','CLOSED','PUBLISHED')),
  start_at TIMESTAMPTZ,
  due_at TIMESTAMPTZ,
  version INT NOT NULL DEFAULT 1,
  hints_allowed BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE IF NOT EXISTS assessment_exercises (
  assessment_id BIGINT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  exercise_id BIGINT NOT NULL REFERENCES exercises(id),
  order_index INT NOT NULL DEFAULT 0,
  points NUMERIC(8,2) NOT NULL DEFAULT 1 CHECK(points > 0),
  PRIMARY KEY(assessment_id,exercise_id)
);

-- 6. ASSIGNMENT: teacher selects approved materials/exercises/assessments, no editing rights
CREATE TABLE IF NOT EXISTS assignments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teacher_id BIGINT NOT NULL REFERENCES users(id),
  classroom_id BIGINT REFERENCES classrooms(id),
  title TEXT NOT NULL,
  description TEXT,
  assignment_type VARCHAR(12) NOT NULL DEFAULT 'PRACTICE' CHECK(assignment_type IN ('PRACTICE','REMEDIAL','ENRICHMENT')),
  status VARCHAR(12) NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','PUBLISHED','CLOSED')),
  assigned_at TIMESTAMPTZ,
  due_at TIMESTAMPTZ
);
-- Exactly one assigned resource per item; use physical FK to prevent orphan polymorphic IDs.
CREATE TABLE IF NOT EXISTS assignment_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  assignment_id BIGINT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  lesson_id BIGINT REFERENCES lessons(id),
  material_id BIGINT REFERENCES learning_materials(id),
  exercise_id BIGINT REFERENCES exercises(id),
  assessment_id BIGINT REFERENCES assessments(id),
  order_index INT NOT NULL DEFAULT 0,
  CHECK(num_nonnulls(lesson_id,material_id,exercise_id,assessment_id)=1)
);
CREATE TABLE IF NOT EXISTS assignment_students (
  assignment_id BIGINT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL REFERENCES users(id),
  status VARCHAR(12) NOT NULL DEFAULT 'ASSIGNED' CHECK(status IN ('ASSIGNED','IN_PROGRESS','COMPLETED')),
  completed_at TIMESTAMPTZ,
  PRIMARY KEY(assignment_id,student_id)
);

-- 7. LEARNING DOMAIN: attempt preserves exercise version; hint records preserve actual prompt shown
CREATE TABLE IF NOT EXISTS attempts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES users(id),
  exercise_id BIGINT NOT NULL REFERENCES exercises(id),
  exercise_version_id BIGINT NOT NULL,
  lesson_id BIGINT REFERENCES lessons(id),
  assessment_id BIGINT REFERENCES assessments(id),
  assignment_id BIGINT REFERENCES assignments(id),
  attempt_number INT NOT NULL DEFAULT 1 CHECK(attempt_number > 0),
  answer_data JSONB,
  is_correct BOOLEAN,
  score NUMERIC(8,3),
  status VARCHAR(12) NOT NULL DEFAULT 'IN_PROGRESS' CHECK(status IN ('IN_PROGRESS','SUBMITTED','GRADED')),
  hint_count INT NOT NULL DEFAULT 0 CHECK(hint_count >= 0),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  FOREIGN KEY(exercise_version_id,exercise_id) REFERENCES exercise_versions(id,exercise_id)
);
CREATE TABLE IF NOT EXISTS hint_usages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempt_id BIGINT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  exercise_hint_id BIGINT REFERENCES exercise_hints(id),
  level SMALLINT NOT NULL CHECK(level BETWEEN 1 AND 5),
  source VARCHAR(12) NOT NULL CHECK(source IN ('EDITORIAL','AI')),
  displayed_content JSONB NOT NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK(source='AI' OR exercise_hint_id IS NOT NULL),
  UNIQUE(attempt_id,level)
);
CREATE TABLE IF NOT EXISTS learning_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES users(id),
  attempt_id BIGINT REFERENCES attempts(id) ON DELETE SET NULL,
  lesson_id BIGINT REFERENCES lessons(id),
  event_type VARCHAR(40) NOT NULL,
  event_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS error_types (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT
);
CREATE TABLE IF NOT EXISTS error_evidences (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempt_id BIGINT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  error_type_id BIGINT NOT NULL REFERENCES error_types(id),
  description TEXT,
  confidence NUMERIC(4,3) CHECK(confidence BETWEEN 0 AND 1),
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- AIGeneration is not a game module; links a generated explanation/hint/question to its record.
CREATE TABLE IF NOT EXISTS ai_generations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT REFERENCES users(id),
  attempt_id BIGINT REFERENCES attempts(id),
  skill_id BIGINT REFERENCES skills(id),
  generation_type VARCHAR(20) NOT NULL CHECK(generation_type IN ('HINT','EXPLANATION','EXERCISE','MATERIAL')),
  model_name TEXT,
  prompt_version VARCHAR(40),
  generated_content JSONB NOT NULL,
  validation_status VARCHAR(15) NOT NULL DEFAULT 'PENDING' CHECK(validation_status IN ('PENDING','PASSED','REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. STUDENT MODEL & PERSONALIZATION (v1 preserved)
CREATE TABLE IF NOT EXISTS mastery (
  student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id BIGINT NOT NULL REFERENCES skills(id),
  mastery_level VARCHAR(16) NOT NULL DEFAULT 'NOT_STARTED' CHECK(mastery_level IN ('NOT_STARTED','DEVELOPING','NEARLY_MASTERED','MASTERED')),
  mastery_score NUMERIC(5,4) NOT NULL DEFAULT 0 CHECK(mastery_score BETWEEN 0 AND 1),
  attempt_count INT NOT NULL DEFAULT 0 CHECK(attempt_count >= 0),
  independent_correct_count INT NOT NULL DEFAULT 0 CHECK(independent_correct_count >= 0),
  last_assessed_at TIMESTAMPTZ,
  PRIMARY KEY(student_id,skill_id)
);
CREATE TABLE IF NOT EXISTS recommendations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES users(id),
  skill_id BIGINT REFERENCES skills(id),
  reason TEXT NOT NULL,
  recommendation_type VARCHAR(20) NOT NULL CHECK(recommendation_type IN ('REVIEW','PRACTICE','LEARN','ASSESS')),
  lesson_id BIGINT REFERENCES lessons(id),
  material_id BIGINT REFERENCES learning_materials(id),
  exercise_id BIGINT REFERENCES exercises(id),
  priority SMALLINT NOT NULL DEFAULT 3 CHECK(priority BETWEEN 1 AND 5),
  status VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACCEPTED','MODIFIED','REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  CHECK(num_nonnulls(lesson_id,material_id,exercise_id)<=1)
);

-- Index frequent student flows, join edges, and retrieval of hint tiers
CREATE INDEX IF NOT EXISTS idx_topics_subject_grade ON topics(subject_id,grade_id,order_index);
CREATE INDEX IF NOT EXISTS idx_lessons_topic ON lessons(topic_id,order_index);
CREATE INDEX IF NOT EXISTS idx_attempts_student_time ON attempts(student_id,started_at DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_exercise ON attempts(exercise_id);
CREATE INDEX IF NOT EXISTS idx_events_student_time ON learning_events(student_id,occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_hint_usage_attempt ON hint_usages(attempt_id,level);
CREATE INDEX IF NOT EXISTS idx_mastery_skill ON mastery(skill_id);
CREATE INDEX IF NOT EXISTS idx_assignment_students_student ON assignment_students(student_id);
CREATE INDEX IF NOT EXISTS idx_exercise_versions_exercise ON exercise_versions(exercise_id,version_number DESC);

-- Trigger: increment hint_count according to logged usages; do not trust frontend's count.
CREATE OR REPLACE FUNCTION sync_attempt_hint_count() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  UPDATE attempts SET hint_count = (SELECT COUNT(*) FROM hint_usages WHERE attempt_id = NEW.attempt_id)
  WHERE id = NEW.attempt_id;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_hint_count ON hint_usages;
CREATE TRIGGER trg_hint_count AFTER INSERT ON hint_usages
FOR EACH ROW EXECUTE FUNCTION sync_attempt_hint_count();

-- Do not accidentally let an invalid/preexisting hint belong to a different exercise version.
CREATE OR REPLACE FUNCTION guard_hint_usage() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE valid_version BIGINT;
BEGIN
  SELECT exercise_version_id INTO valid_version FROM attempts WHERE id=NEW.attempt_id;
  IF NEW.exercise_hint_id IS NOT NULL AND
     NOT EXISTS(SELECT 1 FROM exercise_hints h WHERE h.id=NEW.exercise_hint_id AND h.exercise_version_id=valid_version) THEN
    RAISE EXCEPTION 'Hint does not belong to the attempted exercise version';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_guard_hint_usage ON hint_usages;
CREATE TRIGGER trg_guard_hint_usage BEFORE INSERT OR UPDATE ON hint_usages
FOR EACH ROW EXECUTE FUNCTION guard_hint_usage();
COMMIT;

-- 9. SAFETY GUARDS FOR THE MVP (application authorization still required)
BEGIN;
SET search_path TO aitutor, public;
-- Hints are not shown during independent assessments, even when an API calls the table incorrectly.
CREATE OR REPLACE FUNCTION guard_assessment_hint_usage() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM attempts a
    JOIN assessments t ON t.id = a.assessment_id
    WHERE a.id = NEW.attempt_id AND t.hints_allowed = FALSE
  ) THEN
    RAISE EXCEPTION 'Hints are disabled for independent assessment attempts';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_guard_assessment_hint ON hint_usages;
CREATE TRIGGER trg_guard_assessment_hint BEFORE INSERT OR UPDATE ON hint_usages
FOR EACH ROW EXECUTE FUNCTION guard_assessment_hint_usage();

-- Only resources that passed editorial approval can be assigned by teachers.
CREATE OR REPLACE FUNCTION guard_assignment_content() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.lesson_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM lessons l WHERE l.id=NEW.lesson_id AND l.status='PUBLISHED') THEN
    RAISE EXCEPTION 'Cannot assign an unpublished lesson';
  END IF;
  IF NEW.material_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM learning_materials m WHERE m.id=NEW.material_id AND m.status='APPROVED') THEN
    RAISE EXCEPTION 'Cannot assign an unapproved material';
  END IF;
  IF NEW.exercise_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM exercises e WHERE e.id=NEW.exercise_id AND e.status='APPROVED') THEN
    RAISE EXCEPTION 'Cannot assign an unapproved exercise';
  END IF;
  IF NEW.assessment_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM assessments t WHERE t.id=NEW.assessment_id AND t.status IN ('PUBLISHED','ASSIGNED')) THEN
    RAISE EXCEPTION 'Cannot assign an unpublished assessment';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_guard_assignment_content ON assignment_items;
CREATE TRIGGER trg_guard_assignment_content BEFORE INSERT OR UPDATE ON assignment_items
FOR EACH ROW EXECUTE FUNCTION guard_assignment_content();

-- Validate teacher ownership and role for assignments.
CREATE OR REPLACE FUNCTION guard_assignment_teacher() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM users WHERE id=NEW.teacher_id AND role='TEACHER') THEN
   RAISE EXCEPTION 'Assignment owner must be a TEACHER';
 END IF;
 IF NEW.classroom_id IS NOT NULL AND NOT EXISTS (
   SELECT 1 FROM classrooms c WHERE c.id=NEW.classroom_id AND c.teacher_id=NEW.teacher_id
 ) THEN
   RAISE EXCEPTION 'Teacher does not own this classroom';
 END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_guard_assignment_teacher ON assignments;
CREATE TRIGGER trg_guard_assignment_teacher BEFORE INSERT OR UPDATE ON assignments
FOR EACH ROW EXECUTE FUNCTION guard_assignment_teacher();
COMMIT;
