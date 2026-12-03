SET search_path TO aitutor, public;

-- Keep practice and assessment assignments distinct without duplicating the assignment tables.
ALTER TABLE assignments DROP CONSTRAINT assignments_assignment_type_check;
ALTER TABLE assignments ADD CONSTRAINT assignments_assignment_type_check
  CHECK (assignment_type IN ('PRACTICE','ASSESSMENT','REMEDIAL','ENRICHMENT'));
ALTER TABLE assignments ADD COLUMN available_from TIMESTAMPTZ;

-- Student assignment links need a stable public identifier, independent of database IDs.
ALTER TABLE assessments ADD COLUMN code VARCHAR(80);
UPDATE assessments SET code='assessment-num-01-a'
  WHERE id=(SELECT MIN(id) FROM assessments
    WHERE title='Kiểm tra đếm đối tượng trong phạm vi 10') AND code IS NULL
    AND NOT EXISTS (SELECT 1 FROM assessments WHERE code='assessment-num-01-a');
CREATE UNIQUE INDEX ux_assessments_code ON assessments(code) WHERE code IS NOT NULL;
