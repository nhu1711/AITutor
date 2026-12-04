SET search_path TO aitutor, public;

-- Approve the 24 seeded Grade 1 NUM-02..16 and OPS-01..09 skills that already
-- have published lessons and assessments so teacher progress, recommendations,
-- and parent views stay consistent with class progress metrics.
UPDATE skills s
SET review_status = 'APPROVED'
WHERE s.code ~ '^(NUM-(0[2-9]|1[0-6])|OPS-0[1-9])$'
  AND s.review_status = 'DRAFT'
  AND EXISTS (
    SELECT 1
    FROM lesson_skills ls
    JOIN lessons l ON l.id = ls.lesson_id
    WHERE ls.skill_id = s.id AND l.status = 'PUBLISHED'
  );
