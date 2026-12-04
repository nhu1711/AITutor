SET search_path TO aitutor, public;

-- Additive-only mapping table between observable error categories and curriculum skills (UC-27).
CREATE TABLE IF NOT EXISTS error_type_skills (
  error_type_id BIGINT NOT NULL REFERENCES error_types(id) ON DELETE CASCADE,
  skill_id BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (error_type_id, skill_id)
);

CREATE INDEX IF NOT EXISTS idx_error_type_skills_skill
  ON error_type_skills(skill_id);

-- Backfill the three V10 counting error categories with NUM-01 where present.
INSERT INTO error_type_skills(error_type_id, skill_id)
SELECT et.id, s.id
FROM error_types et
JOIN skills s ON s.code = 'NUM-01'
WHERE et.code IN (
  'OBJECT_SELECTION_INCOMPLETE',
  'QUANTITY_CHOICE_MISMATCH',
  'TARGET_COUNT_MISMATCH'
)
ON CONFLICT DO NOTHING;
