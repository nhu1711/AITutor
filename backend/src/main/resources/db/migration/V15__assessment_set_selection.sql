-- One explicitly selected published version per assessment. Existing sessions remain pinned.
CREATE TABLE aitutor.assessment_set_selections (
  assessment_id BIGINT PRIMARY KEY,
  question_set_id BIGINT NOT NULL,
  skill_id BIGINT NOT NULL,
  lesson_id BIGINT NOT NULL,
  selected_by BIGINT NOT NULL REFERENCES aitutor.users(id),
  selected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (question_set_id, assessment_id, skill_id, lesson_id)
    REFERENCES aitutor.assessment_question_sets(id, assessment_id, skill_id, lesson_id)
);

CREATE FUNCTION aitutor.guard_assessment_set_selection() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, aitutor AS $$
BEGIN
  PERFORM 1 FROM aitutor.assessment_question_sets
    WHERE id = NEW.question_set_id AND status = 'PUBLISHED' FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected question set must be published' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER guard_assessment_set_selection
  BEFORE INSERT OR UPDATE ON aitutor.assessment_set_selections
  FOR EACH ROW EXECUTE FUNCTION aitutor.guard_assessment_set_selection();

REVOKE ALL ON aitutor.assessment_set_selections FROM PUBLIC;
