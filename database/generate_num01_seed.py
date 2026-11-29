"""Generate the reviewed, insert-only NUM-01 Flyway seed. No database connection."""
import json
from pathlib import Path


def quote(value):
    return "'" + value.replace("'", "''") + "'"


def exercise(code, title, kind, count, symbol, label, representation, *, source=0, target=None):
    object_count = source or count
    objects = [{"id": f"{code.lower()}-object-{i + 1}", "label": label, "symbol": symbol}
               for i in range(object_count)]
    question = {"id": code.lower(), "versionId": f"{code.lower()}-v1", "representationId": representation,
                "code": code, "title": title, "type": kind, "difficulty": "MEDIUM",
                "instruction": (f"Đưa đủ {target} {label} vào khay, rồi nhấn Kiểm tra." if kind == "DRAG_DROP"
                                else f"Chạm từng {label}, rồi chọn số lượng." if kind == "TAP_TO_COUNT"
                                else f"Đếm tất cả {label} rồi chọn đáp án đúng."),
                "instructionTts": f"Hãy đếm {label} rồi trả lời.", "objects": objects,
                "skillId": "skill-num-01"}
    if kind == "DRAG_DROP":
        question.update(dropZoneLabel="Khay của em", targetCount=target)
        answer = {"type": kind, "count": target}
    else:
        options = [count - 1, count, count + 1]
        question["options"] = [{"id": f"count-{n}", "label": str(n)} for n in options]
        answer = {"type": kind, "optionId": f"count-{count}", "objectIds": [o["id"] for o in objects]}
    return question, answer


practice = [
    ("EX-N01-01", "Cùng đếm quả táo", "MULTIPLE_CHOICE", 3, "🍎", "quả táo", "apple-row", 0, None),
    ("EX-N01-02", "Chạm đếm ngôi sao", "TAP_TO_COUNT", 5, "⭐", "ngôi sao", "star-scatter", 0, None),
    ("EX-N01-03", "Kéo đồ vật vào khay", "DRAG_DROP", 4, "🔵", "quả bóng", "ball-tray", 6, 4),
    ("EX-N01-04", "Cùng đếm con cá", "MULTIPLE_CHOICE", 6, "🐟", "con cá", "fish-two-rows", 0, None),
    ("EX-N01-05", "Chạm đếm các ngôi sao", "TAP_TO_COUNT", 7, "⭐", "ngôi sao", "star-scatter-large", 0, None),
    ("EX-N01-06", "Kéo đồ vật vào khay", "DRAG_DROP", 9, "🍅", "quả cà chua", "tomato-tray", 11, 9),
    ("EX-N01-07", "Cùng đếm đồ vật", "MULTIPLE_CHOICE", 10, "🌼", "bông hoa", "flower-two-groups", 0, None),
]
assessment_a = [
    ("ASMT-N01-01", "Cùng đếm bông hoa", "MULTIPLE_CHOICE", 4, "🌷", "bông hoa", "flower-four", 0, None),
    ("ASMT-N01-02", "Chạm đếm con bướm", "TAP_TO_COUNT", 6, "🦋", "con bướm", "butterfly-six", 0, None),
    ("ASMT-N01-03", "Cùng đếm hình tròn", "MULTIPLE_CHOICE", 8, "🔴", "hình tròn", "circle-eight", 0, None),
    ("ASMT-N01-04", "Kéo đồ vật vào khay", "DRAG_DROP", 9, "🟣", "đồ vật", "purple-nine", 11, 9),
    ("ASMT-N01-05", "Chạm đếm ngôi sao", "TAP_TO_COUNT", 10, "⭐", "ngôi sao", "star-ten", 0, None),
]
assessment_b = [
    ("ASMT-N01-B-01", "Cùng đếm chiếc lá", "MULTIPLE_CHOICE", 5, "🍃", "chiếc lá", "leaf-five", 0, None),
    ("ASMT-N01-B-02", "Chạm đếm quả bóng", "TAP_TO_COUNT", 7, "⚽", "quả bóng", "ball-seven", 0, None),
    ("ASMT-N01-B-03", "Kéo khối hình vào khay", "DRAG_DROP", 8, "🟦", "khối hình", "block-eight", 10, 8),
    ("ASMT-N01-B-04", "Cùng đếm bông hoa", "MULTIPLE_CHOICE", 6, "🌻", "bông hoa", "flower-six", 0, None),
    ("ASMT-N01-B-05", "Chạm đếm con cá", "TAP_TO_COUNT", 9, "🐠", "con cá", "fish-nine", 0, None),
]

lines = ["SET search_path TO aitutor, public;",
         "INSERT INTO grades(grade_number,name) VALUES (1,'Lớp 1') ON CONFLICT (grade_number) DO NOTHING;",
         "INSERT INTO subjects(code,name,description) VALUES ('MATH','Toán','Khám phá số và phép tính.') ON CONFLICT (code) DO NOTHING;",
         "INSERT INTO grade_subjects(grade_id,subject_id) SELECT g.id,s.id FROM grades g,subjects s WHERE g.grade_number=1 AND s.code='MATH' ON CONFLICT DO NOTHING;",
         "INSERT INTO topics(grade_id,subject_id,code,name,description,order_index,status) SELECT g.id,s.id,'TOP-NUM10','Các số từ 0 đến 10','Cùng đếm đồ vật.',1,'PUBLISHED' FROM grades g,subjects s WHERE g.grade_number=1 AND s.code='MATH' ON CONFLICT (code) DO NOTHING;",
         "INSERT INTO learning_outcomes(subject_id,grade_id,code,description) SELECT s.id,g.id,'M1-N01','Đếm, đọc, viết số trong phạm vi 10.' FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT (code) DO NOTHING;",
         "INSERT INTO skills(code,name,observable_indicator,subject_id,grade_id,review_status) SELECT 'NUM-01','Đếm đối tượng trong phạm vi 10','Chỉ và đếm từng đối tượng.',s.id,g.id,'APPROVED' FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT (code) DO NOTHING;",
         "INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-01' ON CONFLICT DO NOTHING;",
         "INSERT INTO lessons(topic_id,code,title,description,order_index,status) SELECT t.id,'L-NUM-COUNT','Đếm đối tượng trong phạm vi 10','Chỉ từng đồ vật, đếm lần lượt rồi chọn số lượng.',1,'PUBLISHED' FROM topics t WHERE t.code='TOP-NUM10' ON CONFLICT (code) DO NOTHING;",
         "INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'PRIMARY' FROM lessons l,skills s WHERE l.code='L-NUM-COUNT' AND s.code='NUM-01' ON CONFLICT DO NOTHING;",
         "INSERT INTO learning_materials(code,title,material_type,status) VALUES ('MAT-NUM-COUNT','Cùng đếm từng đồ vật','TEXT','APPROVED') ON CONFLICT (code) DO NOTHING;",
         "INSERT INTO lesson_materials(lesson_id,material_id,order_index) SELECT l.id,m.id,1 FROM lessons l,learning_materials m WHERE l.code='L-NUM-COUNT' AND m.code='MAT-NUM-COUNT' ON CONFLICT DO NOTHING;",
         "INSERT INTO material_components(material_id,component_type,order_index,content) SELECT m.id,'TEXT',1,'{\"text\":\"Em hãy chỉ từng đồ vật và đếm thật chậm nhé.\"}'::jsonb FROM learning_materials m WHERE m.code='MAT-NUM-COUNT' AND NOT EXISTS (SELECT 1 FROM material_components c WHERE c.material_id=m.id AND c.order_index=1);",
         "INSERT INTO assessments(title,description,status,version,hints_allowed) SELECT 'Kiểm tra đếm đối tượng trong phạm vi 10','Em sẽ làm 5 nhiệm vụ độc lập.','PUBLISHED',1,false WHERE NOT EXISTS (SELECT 1 FROM assessments WHERE title='Kiểm tra đếm đối tượng trong phạm vi 10');"]

for order, row in enumerate(practice + assessment_a + assessment_b, 1):
    code, title, kind, count, symbol, label, representation, source, target = row
    question, answer = exercise(code, title, kind, count, symbol, label, representation, source=source, target=target)
    question["id"] = code.lower().replace("ex-n01", "exercise-n01").replace("asmt-n01", "asmt-n01")
    question["versionId"] = question["id"] + "-v1"
    lines.append(f"INSERT INTO exercises(code,title,exercise_type,difficulty,status) VALUES ({quote(code)},{quote(title)},{quote(kind)},'MEDIUM','APPROVED') ON CONFLICT (code) DO NOTHING;")
    lines.append("INSERT INTO exercise_versions(exercise_id,version_number,question_data,answer_key) "
                 f"SELECT e.id,1,{quote(json.dumps(question, ensure_ascii=False))}::jsonb,{quote(json.dumps(answer, ensure_ascii=False))}::jsonb FROM exercises e WHERE e.code={quote(code)} "
                 "ON CONFLICT (exercise_id,version_number) DO NOTHING;")
    lines.append(f"INSERT INTO exercise_skills(exercise_id,skill_id) SELECT e.id,s.id FROM exercises e,skills s WHERE e.code={quote(code)} AND s.code='NUM-01' ON CONFLICT DO NOTHING;")
    if order <= 7:
        lines.append(f"INSERT INTO lesson_exercises(lesson_id,exercise_id,order_index) SELECT l.id,e.id,{order} FROM lessons l,exercises e WHERE l.code='L-NUM-COUNT' AND e.code={quote(code)} ON CONFLICT DO NOTHING;")
        for level, support, hint in [(1,"LOW","Hãy chỉ vào từng đồ vật khi em đếm."), (2,"LOW","Mỗi đồ vật chỉ được đếm một lần."), (3,"MEDIUM","Đếm chậm từ 1 và nhớ số cuối cùng."), (4,"HIGH",f"Hãy kiểm tra lại: có {count} {label}.")]:
            lines.append("INSERT INTO exercise_hints(exercise_version_id,level,hint_content) "
                         f"SELECT v.id,{level},{quote(json.dumps({'text': hint, 'supportLevel': support}, ensure_ascii=False))}::jsonb "
                         f"FROM exercise_versions v JOIN exercises e ON e.id=v.exercise_id WHERE e.code={quote(code)} AND v.version_number=1 ON CONFLICT (exercise_version_id,level) DO NOTHING;")
    else:
        lines.append("INSERT INTO assessment_exercises(assessment_id,exercise_id,order_index) "
                     f"SELECT a.id,e.id,{order - 7} FROM assessments a,exercises e WHERE a.title='Kiểm tra đếm đối tượng trong phạm vi 10' AND e.code={quote(code)} ON CONFLICT DO NOTHING;")

destination = Path(__file__).resolve().parents[1] / "backend/src/main/resources/db/migration/V8__seed_num01.sql"
destination.write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"Wrote {destination} ({len(practice)} practice, {len(assessment_a) + len(assessment_b)} assessment exercises)")
