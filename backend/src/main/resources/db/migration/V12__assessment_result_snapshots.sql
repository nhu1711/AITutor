-- Historical sessions deliberately receive no fabricated snapshot.
ALTER TABLE aitutor.assessment_sessions
  ADD CONSTRAINT uq_assessment_session_identity UNIQUE (id, student_id, skill_id);

CREATE TABLE aitutor.assessment_result_snapshots (
  session_id bigint PRIMARY KEY,
  student_id bigint NOT NULL,
  skill_id bigint NOT NULL,
  policy_id varchar(80) NOT NULL CHECK (length(trim(policy_id)) > 0),
  policy_version varchar(80) NOT NULL CHECK (length(trim(policy_version)) > 0),
  mastery_level varchar(20) NOT NULL CHECK (mastery_level IN ('MASTERED','NEARLY_MASTERED','DEVELOPING')),
  question_count integer NOT NULL CHECK (question_count > 0),
  valid_count integer NOT NULL CHECK (valid_count = question_count),
  correct_count integer NOT NULL CHECK (correct_count BETWEEN 0 AND valid_count),
  independent_correct_count integer NOT NULL CHECK (independent_correct_count BETWEEN 0 AND correct_count),
  representation_count integer NOT NULL CHECK (representation_count BETWEEN 0 AND question_count),
  normalized_score numeric(8,6) NOT NULL CHECK (normalized_score BETWEEN 0 AND 1),
  evidence_summary jsonb NOT NULL CHECK (jsonb_typeof(evidence_summary) = 'object' AND pg_column_size(evidence_summary) <= 4096),
  completed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (session_id, student_id, skill_id)
    REFERENCES aitutor.assessment_sessions(id, student_id, skill_id) ON DELETE RESTRICT
);

CREATE FUNCTION aitutor.validate_assessment_result_snapshot() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE s aitutor.assessment_sessions%ROWTYPE;
BEGIN
  SELECT * INTO s FROM aitutor.assessment_sessions WHERE id = NEW.session_id FOR SHARE;
  IF NOT FOUND OR s.status <> 'COMPLETED' OR s.completed_at IS DISTINCT FROM NEW.completed_at
     OR s.total_count IS DISTINCT FROM NEW.question_count OR s.correct_count IS DISTINCT FROM NEW.correct_count
     OR (s.policy_version IS NOT NULL AND s.policy_version <> NEW.policy_version) THEN
    RAISE EXCEPTION 'Snapshot does not match a completed assessment session';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER assessment_result_validate BEFORE INSERT ON aitutor.assessment_result_snapshots
FOR EACH ROW EXECUTE FUNCTION aitutor.validate_assessment_result_snapshot();

CREATE FUNCTION aitutor.reject_assessment_result_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Assessment result snapshots are immutable';
END $$;
CREATE TRIGGER assessment_result_immutable BEFORE UPDATE OR DELETE ON aitutor.assessment_result_snapshots
FOR EACH ROW EXECUTE FUNCTION aitutor.reject_assessment_result_mutation();
REVOKE ALL ON aitutor.assessment_result_snapshots FROM PUBLIC;
