package com.aitutor.modules.aitutor.repository;

import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AiTutorRepository {
  private final JdbcTemplate db;

  public AiTutorRepository(JdbcTemplate db) {
    this.db = db;
  }

  public Map<String, Object> findOwnedAttemptContext(long attemptId, long studentId) {
    var rows =
        db.queryForList(
            "select a.id attempt_id,a.student_id,a.exercise_id,a.exercise_version_id,"
                + "a.lesson_id,a.assessment_id,a.context,a.status,a.attempt_number,a.hint_count,"
                + "e.code exercise_code,e.title exercise_title,"
                + "v.question_data::text question_json,v.answer_key::text answer_key_json,"
                + "l.title lesson_title,l.topic_id,t.grade_id,"
                + "s.id skill_id,s.code skill_code,s.name skill_name "
                + "from aitutor.attempts a "
                + "join aitutor.exercises e on e.id=a.exercise_id "
                + "join aitutor.exercise_versions v on v.id=a.exercise_version_id "
                + "left join aitutor.lessons l on l.id=a.lesson_id "
                + "left join aitutor.topics t on t.id=l.topic_id "
                + "left join lateral ("
                + "  select sk.id,sk.code,sk.name from aitutor.exercise_skills es "
                + "  join aitutor.skills sk on sk.id=es.skill_id "
                + "  where es.exercise_id=e.id order by es.weight desc,sk.id limit 1"
                + ") s on true "
                + "where a.id=? and a.student_id=?",
            attemptId,
            studentId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public int countPreviousPracticeTries(long studentId, long exerciseId) {
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.attempts "
                + "where student_id=? and exercise_id=? and context='PRACTICE' and status='SUBMITTED'",
            Integer.class,
            studentId,
            exerciseId);
    return count == null ? 0 : count;
  }

  public List<String> listRecentErrorCodes(long studentId, long exerciseId) {
    return db.queryForList(
        "select distinct et.code from aitutor.error_evidences ee "
            + "join aitutor.attempts a on a.id=ee.attempt_id "
            + "join aitutor.error_types et on et.id=ee.error_type_id "
            + "where a.student_id=? and a.exercise_id=? order by et.code limit 5",
        String.class,
        studentId,
        exerciseId);
  }

  public List<Map<String, Object>> listUsedHints(long attemptId) {
    return db.queryForList(
        "select level,source,displayed_content::text content_json "
            + "from aitutor.hint_usages where attempt_id=? order by level",
        attemptId);
  }

  public Map<String, Object> findApprovedEditorialHint(long exerciseVersionId, int targetLevel) {
    var rows =
        db.queryForList(
            "select id,level,hint_content::text content_json from aitutor.exercise_hints "
                + "where exercise_version_id=? and status='APPROVED' and level>=? "
                + "order by level asc limit 1",
            exerciseVersionId,
            targetLevel);
    if (!rows.isEmpty()) return rows.get(0);
    var fallback =
        db.queryForList(
            "select id,level,hint_content::text content_json from aitutor.exercise_hints "
                + "where exercise_version_id=? and status='APPROVED' "
                + "order by level desc limit 1",
            exerciseVersionId);
    return fallback.isEmpty() ? null : fallback.get(0);
  }

  public void recordHintUsageAi(long attemptId, int level, String contentJson) {
    db.update(
        "insert into aitutor.hint_usages(attempt_id,exercise_hint_id,level,source,displayed_content) "
            + "values (?,null,?,'AI',?::jsonb) on conflict (attempt_id,level) do nothing",
        attemptId,
        level,
        contentJson);
  }

  public void recordHintUsageEditorial(
      long attemptId, long exerciseHintId, int level, String contentJson) {
    db.update(
        "insert into aitutor.hint_usages(attempt_id,exercise_hint_id,level,source,displayed_content) "
            + "values (?,?,?,'EDITORIAL',?::jsonb) on conflict (attempt_id,level) do nothing",
        attemptId,
        exerciseHintId,
        level,
        contentJson);
  }

  public Map<String, Object> findSessionByAttempt(long attemptId) {
    var rows =
        db.queryForList(
            "select id,attempt_id,student_id,exercise_version_id,skill_id,config_version_id,"
                + "status,current_support_level,turn_count,created_at,ended_at "
                + "from aitutor.ai_tutor_sessions where attempt_id=?",
            attemptId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public long createSession(
      long attemptId,
      long studentId,
      long exerciseVersionId,
      Long skillId,
      long configVersionId) {
    Long id =
        db.queryForObject(
            "insert into aitutor.ai_tutor_sessions("
                + "attempt_id,student_id,exercise_version_id,skill_id,config_version_id) "
                + "values (?,?,?,?,?) returning id",
            Long.class,
            attemptId,
            studentId,
            exerciseVersionId,
            skillId,
            configVersionId);
    if (id == null) throw new IllegalStateException("Không tạo được phiên AI Tutor.");
    return id;
  }

  public void updateSessionProgress(long sessionId, int supportLevel, int turnCount) {
    db.update(
        "update aitutor.ai_tutor_sessions set current_support_level=?,turn_count=? where id=?",
        supportLevel,
        turnCount,
        sessionId);
  }

  public void endSession(long sessionId) {
    db.update(
        "update aitutor.ai_tutor_sessions set status='ENDED',ended_at=now() where id=?",
        sessionId);
  }

  public List<Map<String, Object>> listInteractions(long sessionId) {
    return db.queryForList(
        "select id,turn_number,role,request_type,response_type,support_level,message,"
            + "outcome,created_at from aitutor.ai_tutor_interactions "
            + "where session_id=? order by turn_number asc,id asc",
        sessionId);
  }

  public long insertInteraction(
      long sessionId,
      int turnNumber,
      String role,
      String requestType,
      String responseType,
      Integer supportLevel,
      String message,
      String outcome,
      String promptVersion,
      Long configVersionId,
      String providerModel,
      Integer latencyMs,
      String tokenUsageJson) {
    Long id =
        db.queryForObject(
            "insert into aitutor.ai_tutor_interactions("
                + "session_id,turn_number,role,request_type,response_type,support_level,"
                + "message,outcome,prompt_version,config_version_id,provider_model,"
                + "latency_ms,token_usage) "
                + "values (?,?,?,?,?,?,?,?,?,?,?,?,?::jsonb) returning id",
            Long.class,
            sessionId,
            turnNumber,
            role,
            requestType,
            responseType,
            supportLevel,
            message,
            outcome,
            promptVersion,
            configVersionId,
            providerModel,
            latencyMs,
            tokenUsageJson);
    if (id == null) throw new IllegalStateException("Không lưu được lịch sử tương tác AI Tutor.");
    return id;
  }
}
