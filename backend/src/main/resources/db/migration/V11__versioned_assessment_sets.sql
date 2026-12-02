-- Additive only: existing versions and sessions are not registered or rewritten.
CREATE TABLE aitutor.exercise_version_publications (
  exercise_version_id BIGINT PRIMARY KEY,
  exercise_id BIGINT NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (exercise_version_id, exercise_id)
    REFERENCES aitutor.exercise_versions(id, exercise_id),
  UNIQUE (exercise_version_id, exercise_id)
);
CREATE UNIQUE INDEX ux_exercise_publication_current
  ON aitutor.exercise_version_publications(exercise_id) WHERE is_current;

CREATE TABLE aitutor.assessment_question_sets (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  assessment_id BIGINT NOT NULL REFERENCES aitutor.assessments(id),
  skill_id BIGINT NOT NULL REFERENCES aitutor.skills(id),
  lesson_id BIGINT NOT NULL REFERENCES aitutor.lessons(id),
  set_code VARCHAR(40) NOT NULL CHECK (btrim(set_code) <> ''),
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  status VARCHAR(12) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'PUBLISHED', 'RETIRED')),
  policy_version VARCHAR(80) NOT NULL CHECK (btrim(policy_version) <> ''),
  published_at TIMESTAMPTZ,
  max_score NUMERIC(10,2),
  FOREIGN KEY (lesson_id, skill_id) REFERENCES aitutor.lesson_skills(lesson_id, skill_id),
  UNIQUE (assessment_id, set_code, version_number),
  UNIQUE (id, assessment_id, skill_id, lesson_id),
  CHECK ((status = 'DRAFT' AND published_at IS NULL AND max_score IS NULL)
    OR (status IN ('PUBLISHED', 'RETIRED') AND published_at IS NOT NULL AND max_score IS NOT NULL AND max_score > 0))
);
CREATE INDEX idx_assessment_question_set_selection
  ON aitutor.assessment_question_sets(assessment_id, skill_id, lesson_id, status, set_code);

CREATE TABLE aitutor.assessment_set_questions (
  question_set_id BIGINT NOT NULL REFERENCES aitutor.assessment_question_sets(id),
  order_index INTEGER NOT NULL CHECK (order_index > 0),
  exercise_id BIGINT NOT NULL,
  exercise_version_id BIGINT NOT NULL,
  points NUMERIC(8,2) NOT NULL DEFAULT 1 CHECK (points > 0),
  PRIMARY KEY (question_set_id, order_index),
  UNIQUE (question_set_id, exercise_id),
  FOREIGN KEY (exercise_version_id, exercise_id)
    REFERENCES aitutor.exercise_version_publications(exercise_version_id, exercise_id)
);
CREATE INDEX idx_assessment_set_questions_version
  ON aitutor.assessment_set_questions(exercise_version_id);

ALTER TABLE aitutor.assessment_sessions
  ADD COLUMN question_set_id BIGINT,
  ADD COLUMN policy_version VARCHAR(80),
  ADD COLUMN max_score NUMERIC(10,2),
  ADD COLUMN earned_score NUMERIC(10,2),
  ADD CONSTRAINT assessment_session_set_identity_fk
    FOREIGN KEY (question_set_id, assessment_id, skill_id, lesson_id)
    REFERENCES aitutor.assessment_question_sets(id, assessment_id, skill_id, lesson_id),
  ADD CONSTRAINT assessment_session_new_metadata_check CHECK (
    (question_set_id IS NULL AND policy_version IS NULL AND max_score IS NULL AND earned_score IS NULL)
    OR (question_set_id IS NOT NULL AND policy_version IS NOT NULL AND btrim(policy_version) <> ''
      AND max_score IS NOT NULL AND max_score > 0
      AND (earned_score IS NULL OR (earned_score >= 0 AND earned_score <= max_score)))
  );
CREATE INDEX idx_assessment_sessions_question_set
  ON aitutor.assessment_sessions(question_set_id) WHERE question_set_id IS NOT NULL;

-- Serialize a publication with edits of the same version, including concurrent sessions.
CREATE FUNCTION aitutor.guard_published_exercise_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, aitutor AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('aitutor.exercise_version:' || OLD.id::text, 0));
  IF EXISTS (SELECT 1 FROM aitutor.exercise_version_publications WHERE exercise_version_id = OLD.id) THEN
    RAISE EXCEPTION 'Published exercise versions are immutable' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_published_exercise_version
  BEFORE UPDATE OR DELETE ON aitutor.exercise_versions
  FOR EACH ROW EXECUTE FUNCTION aitutor.guard_published_exercise_version();

CREATE FUNCTION aitutor.publish_exercise_version(p_version_id BIGINT) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, aitutor AS $$
DECLARE v_exercise_id BIGINT;
BEGIN
  -- A row lock serializes current-version changes per exercise.
  SELECT exercise_id INTO v_exercise_id FROM aitutor.exercise_versions WHERE id = p_version_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Exercise version not found' USING ERRCODE = '23503'; END IF;
  PERFORM 1 FROM aitutor.exercises WHERE id = v_exercise_id FOR UPDATE;
  PERFORM pg_advisory_xact_lock(hashtextextended('aitutor.exercise_version:' || p_version_id::text, 0));
  PERFORM 1 FROM aitutor.exercise_versions WHERE id = p_version_id AND exercise_id = v_exercise_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Exercise version changed' USING ERRCODE = '23503'; END IF;
  -- A no-value-change row update creates an MVCC conflict for editors using an
  -- older REPEATABLE READ snapshot. No existing version is touched by V11 itself.
  IF NOT EXISTS (SELECT 1 FROM aitutor.exercise_version_publications WHERE exercise_version_id = p_version_id) THEN
    UPDATE aitutor.exercise_versions SET question_data = question_data WHERE id = p_version_id;
  END IF;
  UPDATE aitutor.exercise_version_publications SET is_current = FALSE
    WHERE exercise_id = v_exercise_id AND is_current AND exercise_version_id <> p_version_id;
  INSERT INTO aitutor.exercise_version_publications(exercise_version_id, exercise_id, is_current)
    VALUES (p_version_id, v_exercise_id, TRUE)
    ON CONFLICT (exercise_version_id) DO UPDATE SET is_current = TRUE;
END $$;

CREATE FUNCTION aitutor.guard_publication_history() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, aitutor AS $$
BEGIN
  IF TG_OP = 'DELETE' OR NEW.exercise_version_id <> OLD.exercise_version_id
     OR NEW.exercise_id <> OLD.exercise_id OR NEW.published_at <> OLD.published_at THEN
    RAISE EXCEPTION 'Publication history is immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_publication_history
  BEFORE UPDATE OR DELETE ON aitutor.exercise_version_publications
  FOR EACH ROW EXECUTE FUNCTION aitutor.guard_publication_history();

-- Lock parent rows in a deterministic order, including when moving a draft question.
CREATE FUNCTION aitutor.guard_set_questions() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, aitutor AS $$
DECLARE v_status TEXT; v_old BIGINT; v_new BIGINT;
BEGIN
  IF TG_OP <> 'INSERT' THEN v_old := OLD.question_set_id; END IF;
  IF TG_OP <> 'DELETE' THEN v_new := NEW.question_set_id; END IF;
  FOR v_status IN SELECT status FROM aitutor.assessment_question_sets
      WHERE id IN (v_old, v_new) ORDER BY id FOR UPDATE LOOP
    IF v_status <> 'DRAFT' THEN
      RAISE EXCEPTION 'Published question set is immutable' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_set_questions
  BEFORE INSERT OR UPDATE OR DELETE ON aitutor.assessment_set_questions
  FOR EACH ROW EXECUTE FUNCTION aitutor.guard_set_questions();

CREATE FUNCTION aitutor.guard_question_set() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, aitutor AS $$
DECLARE v_count BIGINT; v_min INTEGER; v_max INTEGER; v_total NUMERIC;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'DRAFT' THEN RAISE EXCEPTION 'Set must start as draft' USING ERRCODE = '23514'; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'DRAFT' THEN RAISE EXCEPTION 'Published set cannot be deleted' USING ERRCODE = '23514'; END IF;
    RETURN OLD;
  END IF;
  IF OLD.status IN ('PUBLISHED', 'RETIRED') THEN
    IF OLD.status = 'PUBLISHED' AND NEW.status = 'RETIRED'
       AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Published set is immutable' USING ERRCODE = '23514';
  END IF;
  IF NEW.status = 'RETIRED' THEN RAISE EXCEPTION 'Draft cannot be retired' USING ERRCODE = '23514'; END IF;
  IF NEW.status = 'PUBLISHED' THEN
    SELECT count(*), min(order_index), max(order_index), sum(points)
      INTO v_count, v_min, v_max, v_total FROM aitutor.assessment_set_questions WHERE question_set_id = OLD.id;
    IF v_count = 0 OR v_min <> 1 OR v_max <> v_count OR v_total <= 0 THEN
      RAISE EXCEPTION 'Set must have contiguous questions and positive total' USING ERRCODE = '23514';
    END IF;
    NEW.published_at := now(); NEW.max_score := v_total;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_question_set
  BEFORE INSERT OR UPDATE OR DELETE ON aitutor.assessment_question_sets
  FOR EACH ROW EXECUTE FUNCTION aitutor.guard_question_set();

CREATE FUNCTION aitutor.guard_session_question_set() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, aitutor AS $$
DECLARE v_set aitutor.assessment_question_sets%ROWTYPE; v_question_count BIGINT;
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.question_set_id, NEW.policy_version, NEW.max_score)
      IS DISTINCT FROM (OLD.question_set_id, OLD.policy_version, OLD.max_score) THEN
    RAISE EXCEPTION 'Session question set snapshot cannot change' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' AND NEW.question_set_id IS NOT NULL THEN
    SELECT * INTO v_set FROM aitutor.assessment_question_sets WHERE id = NEW.question_set_id FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Question set is not available' USING ERRCODE = '23514'; END IF;
    SELECT count(*) INTO v_question_count FROM aitutor.assessment_set_questions WHERE question_set_id = NEW.question_set_id;
    IF v_set.status <> 'PUBLISHED' OR NEW.policy_version IS DISTINCT FROM v_set.policy_version
       OR NEW.max_score IS DISTINCT FROM v_set.max_score OR NEW.total_count <> v_question_count THEN
      RAISE EXCEPTION 'Question set is not available' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_session_question_set
  BEFORE INSERT OR UPDATE ON aitutor.assessment_sessions
  FOR EACH ROW EXECUTE FUNCTION aitutor.guard_session_question_set();

-- New sessions can copy only the exact published set, in order; legacy rows are untouched.
CREATE FUNCTION aitutor.guard_versioned_session_question() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, aitutor AS $$
DECLARE v_set_id BIGINT; v_session_id BIGINT; v_old_set_id BIGINT;
BEGIN
  IF TG_OP = 'DELETE' THEN v_session_id := OLD.session_id; ELSE v_session_id := NEW.session_id; END IF;
  IF TG_OP = 'UPDATE' AND NEW.session_id IS DISTINCT FROM OLD.session_id THEN
    SELECT question_set_id INTO v_old_set_id FROM aitutor.assessment_sessions WHERE id = OLD.session_id FOR SHARE;
    SELECT question_set_id INTO v_set_id FROM aitutor.assessment_sessions WHERE id = NEW.session_id FOR SHARE;
    IF v_old_set_id IS NOT NULL OR v_set_id IS NOT NULL THEN
      RAISE EXCEPTION 'Versioned session question cannot be moved' USING ERRCODE = '23514';
    END IF;
  END IF;
  SELECT question_set_id INTO v_set_id FROM aitutor.assessment_sessions WHERE id = v_session_id FOR SHARE;
  IF v_set_id IS NOT NULL THEN
    IF TG_OP <> 'INSERT' THEN
      RAISE EXCEPTION 'Versioned session questions are immutable' USING ERRCODE = '23514';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM aitutor.assessment_set_questions q
      WHERE q.question_set_id = v_set_id AND q.exercise_id = NEW.exercise_id
        AND q.exercise_version_id = NEW.exercise_version_id AND q.order_index = NEW.order_index) THEN
      RAISE EXCEPTION 'Question does not belong to the selected set' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_versioned_session_question
  BEFORE INSERT OR UPDATE OR DELETE ON aitutor.assessment_session_questions
  FOR EACH ROW EXECUTE FUNCTION aitutor.guard_versioned_session_question();

-- PostgreSQL owners/superusers remain privileged; deployment must GRANT EXECUTE only
-- to a trusted publisher role and keep the application role distinct from the owner.
REVOKE ALL ON aitutor.exercise_version_publications FROM PUBLIC;
REVOKE ALL ON aitutor.assessment_question_sets FROM PUBLIC;
REVOKE ALL ON aitutor.assessment_set_questions FROM PUBLIC;
REVOKE ALL ON FUNCTION aitutor.publish_exercise_version(BIGINT) FROM PUBLIC;
