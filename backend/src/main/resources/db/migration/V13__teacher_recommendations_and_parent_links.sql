SET search_path TO aitutor, public;

-- Reuse recommendations; add ownership and assignment traceability for Teacher review.
ALTER TABLE recommendations ADD COLUMN teacher_id BIGINT REFERENCES users(id);
ALTER TABLE recommendations ADD COLUMN classroom_id BIGINT REFERENCES classrooms(id);
ALTER TABLE recommendations ADD COLUMN recommendation_key VARCHAR(220);
ALTER TABLE recommendations ADD COLUMN assignment_id BIGINT REFERENCES assignments(id);
ALTER TABLE recommendations ADD COLUMN source_evidence_count INT CHECK(source_evidence_count IS NULL OR source_evidence_count >= 0);
ALTER TABLE recommendations ADD COLUMN source_mastery_level VARCHAR(16);
ALTER TABLE recommendations ADD COLUMN evidence_observed_at TIMESTAMPTZ;
UPDATE recommendations SET recommendation_key='legacy:' || id::text WHERE recommendation_key IS NULL;
ALTER TABLE recommendations ALTER COLUMN recommendation_key SET NOT NULL;
CREATE UNIQUE INDEX ux_recommendations_key ON recommendations(recommendation_key);
CREATE INDEX idx_recommendations_teacher_class_status
  ON recommendations(teacher_id,classroom_id,status,created_at DESC);
CREATE UNIQUE INDEX ux_recommendations_one_pending_teacher_skill
  ON recommendations(teacher_id,classroom_id,student_id,skill_id)
  WHERE status='PENDING' AND teacher_id IS NOT NULL AND classroom_id IS NOT NULL;

-- A student explicitly shares a short-lived, single-use code with a parent.
-- Only the hash is persisted; the plaintext code is returned once to the student.
CREATE TABLE parent_link_codes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash CHAR(64) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  redeemed_by_parent_id BIGINT REFERENCES users(id),
  CHECK (expires_at > created_at),
  CHECK ((redeemed_at IS NULL AND redeemed_by_parent_id IS NULL)
      OR (redeemed_at IS NOT NULL AND redeemed_by_parent_id IS NOT NULL))
);
CREATE INDEX idx_parent_link_codes_student_expiry
  ON parent_link_codes(student_id,expires_at DESC);

CREATE TABLE parent_student_links (
  parent_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(parent_id,student_id),
  CHECK (parent_id <> student_id)
);
CREATE INDEX idx_parent_student_links_student ON parent_student_links(student_id,parent_id);
