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
    TOPIC_BY_CODE("select name,description from aitutor.topics where code=? and status='PUBLISHED'"),
    LESSON_BY_CODES("select l.title,l.description,s.name skill_name,s.observable_indicator,o.description outcome_description "
        + "from aitutor.lessons l join aitutor.lesson_skills ls on ls.lesson_id=l.id "
        + "join aitutor.skills s on s.id=ls.skill_id left join aitutor.outcome_skills os on os.skill_id=s.id "
        + "left join aitutor.learning_outcomes o on o.id=os.outcome_id "
        + "where l.code=? and l.status='PUBLISHED' and s.code=? limit 1"),
    MATERIAL_BY_CODES("select m.title,c.content::text content from aitutor.learning_materials m "
        + "join aitutor.lesson_materials lm on lm.material_id=m.id "
        + "join aitutor.lessons l on l.id=lm.lesson_id join aitutor.material_components c on c.material_id=m.id "
        + "where l.code=? and m.code=? and m.status='APPROVED' order by c.order_index limit 1"),
    MATERIAL_COMPONENTS_BY_CODES("select m.title,c.component_type,c.content::text content from aitutor.learning_materials m "
        + "join aitutor.lesson_materials lm on lm.material_id=m.id join aitutor.lessons l on l.id=lm.lesson_id "
        + "join aitutor.material_components c on c.material_id=m.id where l.code=? and m.code=? "
        + "and m.status='APPROVED' and c.component_type in ('TEXT','TTS') order by c.order_index"),
    APPROVED_LESSON_MATERIALS("select m.id material_id,m.code material_code,m.title,m.description,"
        + "lm.order_index lesson_order,c.component_type,c.order_index component_order,"
        + "c.content::text content,mr.storage_url,mr.mime_type,mr.alt_text,mr.transcript "
        + "from aitutor.learning_materials m "
        + "join aitutor.lesson_materials lm on lm.material_id=m.id "
        + "join aitutor.lessons l on l.id=lm.lesson_id "
        + "join aitutor.material_components c on c.material_id=m.id "
        + "left join aitutor.media_resources mr on mr.id=c.media_resource_id "
        + "where l.code=? and m.status='APPROVED' "
        + "order by lm.order_index,m.id,c.order_index,c.id"),
    PRACTICE_EXERCISE_CLAUSE("e.id in (select le.exercise_id from aitutor.lesson_exercises le "
        + "join aitutor.lessons l on l.id=le.lesson_id where l.code=?)"),
    ORDERED_PRACTICE_QUESTIONS("select v.question_data::text question from aitutor.lesson_exercises le "
        + "join aitutor.lessons l on l.id=le.lesson_id join aitutor.exercises e on e.id=le.exercise_id "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id and v.version_number=1 "
        + "where l.code=? and e.status='APPROVED' order by le.order_index,e.code"),
    ASSESSMENT_SET_A_CLAUSE("e.code like 'ASMT-N01-0%' "),
    LESSON_ID_BY_CODE("select id from aitutor.lessons where code=? and status='PUBLISHED'"),
    SKILL_ID_BY_CODE("select id from aitutor.skills where code=?"),
    PREREQUISITE_CODES("select p.code from aitutor.skill_prerequisites sp join aitutor.skills s on s.id=sp.skill_id "
        + "join aitutor.skills p on p.id=sp.prerequisite_skill_id where s.code=? order by p.code"),
    OUTCOMES_BY_SKILL("select o.code,o.description from aitutor.learning_outcomes o join aitutor.outcome_skills os on os.outcome_id=o.id join aitutor.skills s on s.id=os.skill_id where s.code=? order by o.code"),
    ASSESSMENT_ID_BY_LESSON_SKILL("select distinct a.id from aitutor.assessments a "
        + "join aitutor.assessment_exercises ae on ae.assessment_id=a.id "
        + "join aitutor.exercise_skills es on es.exercise_id=ae.exercise_id "
        + "join aitutor.skills s on s.id=es.skill_id join aitutor.lesson_skills ls on ls.skill_id=s.id "
        + "join aitutor.lessons l on l.id=ls.lesson_id where a.title=? and l.code=? and s.code=?"),
    ASSESSMENT_BY_CODES("select distinct a.id,a.title,a.description,s.id skill_id,l.id lesson_id from aitutor.assessments a "
        + "join aitutor.assessment_question_sets qs on qs.assessment_id=a.id join aitutor.skills s on s.id=qs.skill_id "
        + "join aitutor.lessons l on l.id=qs.lesson_id where l.code=? and s.code=? and a.status='PUBLISHED'"),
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
    COMPLETED_PRACTICE_IDS("select distinct v.question_data->>'id' exercise_id from aitutor.attempts a "
        + "join aitutor.exercise_versions v on v.id=a.exercise_version_id "
        + "join aitutor.lesson_exercises le on le.lesson_id=a.lesson_id and le.exercise_id=a.exercise_id "
        + "where a.student_id=? and a.lesson_id=? and a.context='PRACTICE' and a.status in ('SUBMITTED','GRADED') "
        + "and v.question_data->>'id' is not null"),
    PRACTICE_CATALOG_STATS("select l.code lesson_code,"
        + "coalesce((select count(distinct le.exercise_id) from aitutor.lesson_exercises le "
        + "join aitutor.exercises e on e.id=le.exercise_id where le.lesson_id=l.id and e.status='APPROVED'),0) exercise_count,"
        + "coalesce((select count(distinct a.exercise_id) from aitutor.attempts a "
        + "join aitutor.lesson_exercises le on le.lesson_id=a.lesson_id and le.exercise_id=a.exercise_id "
        + "where a.student_id=? and a.lesson_id=l.id and a.context='PRACTICE' and a.status in ('SUBMITTED','GRADED')),0) completed_count,"
        + "coalesce((select m.mastery_level from aitutor.lesson_skills ls "
        + "join aitutor.mastery m on m.skill_id=ls.skill_id and m.student_id=? "
        + "where ls.lesson_id=l.id order by case when ls.role='PRIMARY' then 0 else 1 end, ls.skill_id limit 1),'NOT_STARTED') mastery_level "
        + "from aitutor.lessons l where l.status='PUBLISHED'"),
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
    SELECTION_TABLE_EXISTS("select to_regclass('aitutor.assessment_set_selections') is not null present"),
    SELECTED_ASSESSMENT_SET("select question_set_id from aitutor.assessment_set_selections where assessment_id=? and skill_id=? and lesson_id=?"),
    ASSESSMENT_SET_SCOPE("select distinct qs.skill_id,qs.lesson_id,s.code skill_code "
        + "from aitutor.assessment_question_sets qs join aitutor.skills s on s.id=qs.skill_id "
        + "where qs.assessment_id=? order by qs.skill_id,qs.lesson_id"),
    ABANDON_SESSION("update aitutor.assessment_sessions set status='ABANDONED' where id=? and status='IN_PROGRESS'"),
    ABANDON_SESSION_ATTEMPTS("update aitutor.attempts set status='ABANDONED' where assessment_session_id=? and status='IN_PROGRESS'"),
    ASSESSMENT_SETS("select qs.id,qs.set_code,qs.version_number,qs.status,qs.policy_version,qs.max_score,a.status assessment_status,a.hints_allowed "
        + "from aitutor.assessment_question_sets qs join aitutor.lesson_skills ls on ls.lesson_id=qs.lesson_id and ls.skill_id=qs.skill_id "
        + "join aitutor.assessments a on a.id=qs.assessment_id where qs.assessment_id=? and qs.skill_id=? and qs.lesson_id=? "
        + "order by qs.set_code,qs.version_number desc"),
    SET_QUESTIONS("select q.order_index,q.exercise_id numeric_id,q.exercise_version_id version_numeric_id,q.points,e.code "
        + "from aitutor.assessment_set_questions q join aitutor.exercises e on e.id=q.exercise_id "
        + "join aitutor.exercise_version_publications p on p.exercise_version_id=q.exercise_version_id and p.exercise_id=q.exercise_id "
        + "where q.question_set_id=? order by q.order_index"),
    LEGACY_ASSESSMENT_QUESTIONS("select ae.order_index,ae.points,e.id numeric_id,v.id version_numeric_id,e.code, "
        + "v.question_data::text question,v.answer_key::text answer_key,v.grading_rule::text grading_rule "
        + "from aitutor.assessment_exercises ae join aitutor.exercises e on e.id=ae.exercise_id "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id and v.version_number=1 "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id and es.skill_id=? "
        + "join aitutor.lesson_skills ls on ls.skill_id=es.skill_id and ls.lesson_id=? "
        + "where ae.assessment_id=? and e.status='APPROVED' order by ae.order_index"),
    INSERT_VERSIONED_SESSION("insert into aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,question_set_version,attempt_number,total_count,question_set_id,policy_version,max_score) "
        + "values (?,?,?,?,?,?,?,?,?,?) returning id"),
    VERSIONED_ATTEMPT_MISMATCH("select count(*) n from aitutor.attempts a join aitutor.assessment_sessions s on s.id=a.assessment_session_id "
        + "where s.id=? and (a.student_id<>s.student_id or a.lesson_id is distinct from s.lesson_id or a.assessment_id is distinct from s.assessment_id "
        + "or not exists (select 1 from aitutor.assessment_session_questions q where q.session_id=s.id "
        + "and q.exercise_id=a.exercise_id and q.exercise_version_id=a.exercise_version_id))"),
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
    COMPLETE_VERSIONED_SESSION("update aitutor.assessment_sessions set status='COMPLETED',completed_at=now(),correct_count=?,earned_score=? where id=?"),
    SKILL_CODE_BY_ID("select code from aitutor.skills where id=?"),
    INSERT_RESULT_SNAPSHOT("insert into aitutor.assessment_result_snapshots(session_id,student_id,skill_id,policy_id,policy_version,mastery_level,question_count,valid_count,correct_count,independent_correct_count,representation_count,normalized_score,evidence_summary,completed_at) "
        + "select id,student_id,skill_id,?,?,?,?,?,?,?,?,?,?::jsonb,completed_at from aitutor.assessment_sessions where id=?"),
    RESULT_SNAPSHOT("select * from aitutor.assessment_result_snapshots where session_id=?"),
    UPDATE_ASSIGNMENT_ASSESSMENT_PROGRESS("update aitutor.assignment_students set status='COMPLETED',"
        + "completed_at=now() where assignment_id=? and student_id=?"),
    ASSESSMENT_CODE("select code from aitutor.assessments where id=?"),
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
