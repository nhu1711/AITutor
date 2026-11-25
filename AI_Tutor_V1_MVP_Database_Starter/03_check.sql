SET search_path TO aitutor, public;
-- 23 official coded outcomes and 59 proposed skills
SELECT 'learning_outcomes' AS name, COUNT(*) AS rows FROM learning_outcomes
UNION ALL SELECT 'skills', COUNT(*) FROM skills
UNION ALL SELECT 'topics', COUNT(*) FROM topics
UNION ALL SELECT 'lessons', COUNT(*) FROM lessons
UNION ALL SELECT 'exercises', COUNT(*) FROM exercises
UNION ALL SELECT 'exercise_hints', COUNT(*) FROM exercise_hints;
-- Subject > topic > lesson > skill
SELECT s.name AS subject, t.name AS topic, l.title AS lesson,
       STRING_AGG(sk.code, ', ' ORDER BY sk.code) AS skill_codes
FROM subjects s JOIN topics t ON t.subject_id = s.id
JOIN lessons l ON l.topic_id = t.id
LEFT JOIN lesson_skills ls ON ls.lesson_id = l.id
LEFT JOIN skills sk ON sk.id = ls.skill_id
WHERE l.status='PUBLISHED'
GROUP BY s.name,t.name,l.title,t.order_index,l.order_index
ORDER BY t.order_index,l.order_index;
-- Reusable learning material: same id used in several lessons
SELECT m.code,m.title,COUNT(lm.lesson_id) AS num_lessons
FROM learning_materials m JOIN lesson_materials lm ON lm.material_id=m.id
GROUP BY m.id ORDER BY num_lessons DESC;
-- Multilevel hints for drag/drop
SELECT e.code,eh.level,eh.hint_type,eh.hint_content
FROM exercises e JOIN exercise_versions v ON v.exercise_id=e.id
JOIN exercise_hints eh ON eh.exercise_version_id=v.id
WHERE e.code='EX-ADD-DRAG' ORDER BY eh.level;
