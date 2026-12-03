package com.aitutor.modules.learning.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class LearningRepository {
  public enum Sql {
    STUDENT_ACCESS("select role,status from aitutor.users where id=?"),
    GRADE_ONE("select id from aitutor.grades where grade_number=1"),
    SUBJECT_MATH("select s.name,s.description from aitutor.subjects s join aitutor.grade_subjects gs on gs.subject_id=s.id "
        + "join aitutor.grades g on g.id=gs.grade_id where g.grade_number=1 and s.code='MATH' and s.status='ACTIVE'"),
    TOPIC_NUM10("select name,description from aitutor.topics where code='TOP-NUM10' and status='PUBLISHED'"),
    LESSON_NUM01("select l.title,l.description,s.name skill_name,s.observable_indicator,o.description outcome_description "
        + "from aitutor.lessons l join aitutor.lesson_skills ls on ls.lesson_id=l.id "
        + "join aitutor.skills s on s.id=ls.skill_id left join aitutor.outcome_skills os on os.skill_id=s.id "
        + "left join aitutor.learning_outcomes o on o.id=os.outcome_id "
        + "where l.code='L-NUM-COUNT' and l.status='PUBLISHED' and s.code='NUM-01' limit 1"),
    MATERIAL_NUM01("select m.title,c.content::text content from aitutor.learning_materials m "
        + "join aitutor.lesson_materials lm on lm.material_id=m.id "
        + "join aitutor.lessons l on l.id=lm.lesson_id join aitutor.material_components c on c.material_id=m.id "
        + "where l.code='L-NUM-COUNT' and m.code='MAT-NUM-COUNT' and m.status='APPROVED' order by c.order_index limit 1"),
    PRACTICE_EXERCISE_CLAUSE("e.id in (select le.exercise_id from aitutor.lesson_exercises le "
        + "join aitutor.lessons l on l.id=le.lesson_id where l.code='L-NUM-COUNT')"),
    ASSESSMENT_SET_A_CLAUSE("e.code like 'ASMT-N01-0%' "),
    LESSON_ID("select id from aitutor.lessons where code='L-NUM-COUNT' and status='PUBLISHED'"),
    SKILL_ID("select id from aitutor.skills where code='NUM-01'"),
    ASSESSMENT_ID("select id from aitutor.assessments where title='Kiểm tra đếm đối tượng trong phạm vi 10'"),
    OWNED_ATTEMPT("select a.*,e.code exercise_code,v.question_data::text question,v.answer_key::text answer_key "
        + "from aitutor.attempts a join aitutor.exercises e on e.id=a.exercise_id "
        + "join aitutor.exercise_versions v on v.id=a.exercise_version_id where a.id=? and a.student_id=?"),
    PRACTICE_LINK("select 1 from aitutor.lesson_exercises where lesson_id=? and exercise_id=?"),
    LOCK_STUDENT_OPEN("select id from aitutor.users where id=? for update"),
    ACTIVE_PRACTICE("select id from aitutor.attempts where student_id=? and exercise_id=? "
        + "and context='PRACTICE' and status='IN_PROGRESS'"),
    ABANDON_PRACTICE("update aitutor.attempts set status='ABANDONED' where id=?"),
    PRACTICE_ATTEMPT_COUNT("select count(*) n from aitutor.attempts where student_id=? and exercise_id=? "
          + "and context='PRACTICE'"),
    INSERT_PRACTICE("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,attempt_number,context,representation_id) "
          + "values (?,?,?,?,?,'PRACTICE',?) returning id"),
    LOCK_PRACTICE_SUBMIT("select id from aitutor.attempts where id=? and student_id=? for update"),
    SUBMIT_PRACTICE("update aitutor.attempts set answer_data=?::jsonb,is_correct=?,score=?,status='SUBMITTED',submitted_at=now(),"
        + "counted_evidence=?,interaction_evidence=?::jsonb where id=?"),
    ASSIGNMENT_GATE("select status,due_at from aitutor.assignments where id=?"),
    UPDATE_ASSIGNMENT_PRACTICE_PROGRESS("update aitutor.assignment_students x set "
        + "status=case when not exists (select 1 from aitutor.assignment_items i "
        + "where i.assignment_id=x.assignment_id and i.exercise_id is not null "
        + "and not exists (select 1 from aitutor.attempts a where a.assignment_id=x.assignment_id "
        + "and a.student_id=x.student_id and a.exercise_id=i.exercise_id "
        + "and a.context='PRACTICE' and a.status='SUBMITTED')) then 'COMPLETED' else 'IN_PROGRESS' end,"
        + "completed_at=case when not exists (select 1 from aitutor.assignment_items i "
        + "where i.assignment_id=x.assignment_id and i.exercise_id is not null "
        + "and not exists (select 1 from aitutor.attempts a where a.assignment_id=x.assignment_id "
        + "and a.student_id=x.student_id and a.exercise_id=i.exercise_id "
        + "and a.context='PRACTICE' and a.status='SUBMITTED')) then now() else null end "
        + "where x.assignment_id=? and x.student_id=?"),
    INSERT_ERROR_EVIDENCE("insert into aitutor.error_evidences(attempt_id,error_type_id,confidence) "
        + "select ?,et.id,1.0 from aitutor.error_types et where et.code=? and not exists "
        + "(select 1 from aitutor.error_evidences ee where ee.attempt_id=? and ee.error_type_id=et.id)"),
    PRACTICE_HISTORY("select a.*,v.question_data::text question from aitutor.attempts a "
        + "join aitutor.exercise_versions v on v.id=a.exercise_version_id "
        + "where a.student_id=? and a.exercise_id=? and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "order by a.submitted_at desc,a.id desc"),
    PRACTICE_SUMMARY_EXERCISES("select distinct e.code,v.question_data::text question from aitutor.attempts a "
        + "join aitutor.exercises e on e.id=a.exercise_id join aitutor.exercise_versions v on v.id=a.exercise_version_id "
        + "where a.student_id=? and a.lesson_id=? and a.context='PRACTICE' and a.status='SUBMITTED'"),
    HINT_HISTORY("select h.id,h.level,h.displayed_content::text content from aitutor.hint_usages h where h.attempt_id=? order by h.level"),
    LOCK_HINT_ATTEMPT("select id from aitutor.attempts where id=? for update"),
    HINT_COUNT("select count(*) n from aitutor.hint_usages where attempt_id=?"),
    NEXT_HINT("select id,level,hint_content::text content from aitutor.exercise_hints "
        + "where exercise_version_id=? and level=? and status='APPROVED'"),
    INSERT_HINT_USAGE("insert into aitutor.hint_usages(attempt_id,exercise_hint_id,level,source,displayed_content) "
        + "values (?,?,?,'EDITORIAL',?::jsonb) returning id"),
    LOCK_STUDENT_ASSESS("select id from aitutor.users where id=? for update"),
    ACTIVE_ASSESS("select id from aitutor.assessment_sessions where student_id=? and assessment_id=? and status='IN_PROGRESS'"),
    SESSION_COUNT("select count(*) n from aitutor.assessment_sessions where student_id=? and assessment_id=?"),
    ASSESSMENT_SET_CLAUSE("e.code like ?"),
    INSERT_SESSION("insert into aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,question_set_version,attempt_number,total_count) "
        + "values (?,?,?,?,?,?,5) returning id"),
    INSERT_SESSION_QUESTION("insert into aitutor.assessment_session_questions(session_id,exercise_id,exercise_version_id,order_index) values (?,?,?,?)"),
    OWNED_SESSION("select * from aitutor.assessment_sessions where id=? and student_id=?"),
    SESSION_QUESTIONS("select v.question_data::text question from aitutor.assessment_session_questions q "
        + "join aitutor.exercise_versions v on v.id=q.exercise_version_id where q.session_id=? order by q.order_index"),
    SESSION_DRAFT_IDS("select v.question_data->>'id' exercise_id from aitutor.attempts a "
        + "join aitutor.exercise_versions v on v.id=a.exercise_version_id where a.assessment_session_id=? and a.answer_data is not null"),
    LOCK_SESSION_ATTEMPT("select id from aitutor.assessment_sessions where id=? and student_id=? for update"),
    SESSION_QUESTION("select q.exercise_id,q.exercise_version_id,v.question_data::text question from aitutor.assessment_session_questions q "
        + "join aitutor.exercise_versions v on v.id=q.exercise_version_id "
        + "where q.session_id=? and v.question_data->>'id'=?"),
    EXISTING_SESSION_ATTEMPT("select id,answer_data::text answer_data,status from aitutor.attempts where assessment_session_id=? and exercise_id=?"),
    INSERT_ASSESS_ATTEMPT("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,assessment_id,assessment_session_id,assignment_id,context,attempt_number,representation_id) "
          + "values (?,?,?,?,?,?,?,'ASSESSMENT',1,?) returning id"),
    LOCK_SESSION_DRAFT("select id from aitutor.assessment_sessions where id=? and student_id=? for update"),
    SAVE_DRAFT("update aitutor.attempts set answer_data=?::jsonb where id=?"),
    LOCK_SESSION_COMPLETE("select id from aitutor.assessment_sessions where id=? and student_id=? for update"),
    SESSION_ATTEMPTS_FOR_GRADE("select a.*,v.question_data::text question,v.answer_key::text answer_key "
        + "from aitutor.attempts a join aitutor.exercise_versions v on v.id=a.exercise_version_id "
        + "where a.assessment_session_id=? order by a.id"),
    GRADE_SESSION_ATTEMPT("update aitutor.attempts set is_correct=?,score=?,counted_evidence=?,"
        + "interaction_evidence=?::jsonb,status='SUBMITTED',submitted_at=now() where id=?"),
    COMPLETE_SESSION("update aitutor.assessment_sessions set status='COMPLETED',completed_at=now(),correct_count=? where id=?"),
    UPDATE_ASSIGNMENT_ASSESSMENT_PROGRESS("update aitutor.assignment_students set status='COMPLETED',"
        + "completed_at=now() where assignment_id=? and student_id=?"),
    ASSESSMENT_CODE("select code from aitutor.assessments where id=?"),
    SKILL_CODE("select code from aitutor.skills where id=?"),
    UPSERT_MASTERY("insert into aitutor.mastery(student_id,skill_id,mastery_level,mastery_score,attempt_count,independent_correct_count,last_assessed_at) "
        + "values (?,?,?,?,?,?,now()) on conflict (student_id,skill_id) do update set "
        + "mastery_level=excluded.mastery_level,"
        + "mastery_score=excluded.mastery_score,attempt_count=excluded.attempt_count,"
        + "independent_correct_count=excluded.independent_correct_count,last_assessed_at=excluded.last_assessed_at"),
    SESSION_ATTEMPTS_RESULT("select a.*,v.question_data::text question from aitutor.attempts a join aitutor.exercise_versions v on v.id=a.exercise_version_id where a.assessment_session_id=?"),
    LATEST_SESSION("select * from aitutor.assessment_sessions where student_id=? and lesson_id=? "
        + "and status='COMPLETED' order by completed_at desc,id desc limit 1"),
    LATEST_ATTEMPTS("select a.*,v.question_data::text question from aitutor.attempts a "
        + "join aitutor.exercise_versions v on v.id=a.exercise_version_id where a.assessment_session_id=?"),
    MASTERY("select mastery_level,attempt_count,last_assessed_at from aitutor.mastery where student_id=? and skill_id=?");
    final String value;
    Sql(String value) { this.value = value; }
  }

  private final JdbcTemplate db;
  private final ObjectMapper json;

  public LearningRepository(JdbcTemplate db, ObjectMapper json) {
    this.db = db;
    this.json = json;
  }

  public List<Map<String, Object>> rows(Sql query, Object... args) { return rows(query.value, args); }
  public Map<String, Object> one(Sql query, Object... args) { return one(query.value, args); }
  public long id(Sql query, Object... args) { return id(query.value, args); }
  public void update(Sql query, Object... args) { update(query.value, args); }
  public List<Map<String, Object>> exercises(Sql clause, Object... args) { return exercises(clause.value, args); }

  public List<Map<String, Object>> rows(String sql, Object... args) {
    return db.queryForList(sql, args);
  }

  public Map<String, Object> one(String sql, Object... args) {
    var found = rows(sql, args);
    if (found.isEmpty()) throw new IllegalArgumentException("Không tìm thấy dữ liệu.");
    return found.get(0);
  }

  public long id(String sql, Object... args) {
    return ((Number) one(sql, args).values().iterator().next()).longValue();
  }

  public void update(String sql, Object... args) {
    db.update(sql, args);
  }

  public Map<String, Object> object(Object value) {
    try {
      return json.readValue(String.valueOf(value), new TypeReference<>() {});
    } catch (JsonProcessingException error) {
      throw new IllegalStateException("Invalid stored learning JSON", error);
    }
  }

  public String encode(Object value) {
    try {
      return json.writeValueAsString(value);
    } catch (JsonProcessingException error) {
      throw new IllegalArgumentException("Câu trả lời chưa hợp lệ.", error);
    }
  }

  public List<Map<String, Object>> exercises(String clause, Object... args) {
    return rows("select e.id numeric_id,e.code,v.id version_numeric_id,v.question_data::text question,v.answer_key::text answer "
        + "from aitutor.exercises e join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "where v.version_number=(select max(version_number) from aitutor.exercise_versions "
        + "where exercise_id=e.id) and e.status='APPROVED' and " + clause + " order by e.code", args);
  }

  public Map<String, Object> exercise(String publicId) {
    var found = exercises("v.question_data->>'id'=?", publicId);
    if (found.isEmpty()) throw new IllegalArgumentException("Không tìm thấy bài tập.");
    return found.get(0);
  }

  public Map<String, Object> exerciseByVersion(long versionId) {
    return one("select e.id numeric_id,e.code,v.id version_numeric_id,v.question_data::text question,v.answer_key::text answer "
        + "from aitutor.exercises e join aitutor.exercise_versions v on v.exercise_id=e.id where v.id=?", versionId);
  }
}
