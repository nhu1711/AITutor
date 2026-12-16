package com.aitutor.modules.admin.repository;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AdminAiTutorConfigRepository {
  private final JdbcTemplate db;

  public AdminAiTutorConfigRepository(JdbcTemplate db) {
    this.db = db;
  }

  public boolean activeAdmin(long id) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.users u "
                + "join aitutor.admin_mfa_credentials m on m.user_id=u.id "
                + "where u.id=? and u.role='ADMIN' and u.status='ACTIVE' and m.enabled_at is not null)",
            Boolean.class,
            id));
  }

  public Map<String, Object> findActivePointer(boolean lock) {
    var rows =
        db.queryForList(
            "select a.active_version_id,a.emergency_disabled,a.updated_by,a.updated_at,"
                + "v.version_number active_version_number "
                + "from aitutor.ai_tutor_active_config a "
                + "join aitutor.ai_tutor_config_versions v on v.id=a.active_version_id "
                + "where a.singleton_key=true"
                + (lock ? " for update" : ""));
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean isEmergencyDisabled() {
    Boolean flag =
        db.queryForObject(
            "select emergency_disabled from aitutor.ai_tutor_active_config where singleton_key=true",
            Boolean.class);
    return Boolean.TRUE.equals(flag);
  }

  public Map<String, Object> findActiveVersion() {
    var rows =
        db.queryForList(
            "select v.id,v.version_number,v.enabled,v.disable_mode,"
                + "v.allowed_grade_ids::text grade_ids_json,"
                + "v.allowed_topic_ids::text topic_ids_json,"
                + "v.allowed_skill_codes::text skill_codes_json,"
                + "v.max_support_level,v.allowed_strategies::text strategies_json,"
                + "v.max_turns_per_attempt,v.max_student_message_chars,v.timeout_ms,"
                + "v.allow_approved_hint_fallback,v.change_summary,v.updated_by,v.created_at,"
                + "u.email updated_by_email,a.emergency_disabled active_emergency_disabled "
                + "from aitutor.ai_tutor_active_config a "
                + "join aitutor.ai_tutor_config_versions v on v.id=a.active_version_id "
                + "left join aitutor.users u on u.id=v.updated_by "
                + "where a.singleton_key=true");
    return rows.isEmpty() ? null : rows.get(0);
  }

  public Map<String, Object> findVersionByNumber(int versionNumber) {
    var rows =
        db.queryForList(
            "select v.id,v.version_number,v.enabled,v.disable_mode,"
                + "v.allowed_grade_ids::text grade_ids_json,"
                + "v.allowed_topic_ids::text topic_ids_json,"
                + "v.allowed_skill_codes::text skill_codes_json,"
                + "v.max_support_level,v.allowed_strategies::text strategies_json,"
                + "v.max_turns_per_attempt,v.max_student_message_chars,v.timeout_ms,"
                + "v.allow_approved_hint_fallback,v.change_summary,v.updated_by,v.created_at,"
                + "u.email updated_by_email,(a.active_version_id=v.id) is_active,"
                + "coalesce(a.emergency_disabled,false) active_emergency_disabled "
                + "from aitutor.ai_tutor_config_versions v "
                + "left join aitutor.users u on u.id=v.updated_by "
                + "left join aitutor.ai_tutor_active_config a on a.singleton_key=true "
                + "where v.version_number=?",
            versionNumber);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public List<Map<String, Object>> listHistory() {
    return db.queryForList(
        "select v.id,v.version_number,v.enabled,v.disable_mode,"
            + "v.allowed_grade_ids::text grade_ids_json,"
            + "v.allowed_topic_ids::text topic_ids_json,"
            + "v.allowed_skill_codes::text skill_codes_json,"
            + "v.max_support_level,v.allowed_strategies::text strategies_json,"
            + "v.max_turns_per_attempt,v.max_student_message_chars,v.timeout_ms,"
            + "v.allow_approved_hint_fallback,v.change_summary,v.updated_by,v.created_at,"
            + "u.email updated_by_email,(a.active_version_id=v.id) is_active,"
            + "coalesce(a.emergency_disabled,false) active_emergency_disabled "
            + "from aitutor.ai_tutor_config_versions v "
            + "left join aitutor.users u on u.id=v.updated_by "
            + "left join aitutor.ai_tutor_active_config a on a.singleton_key=true "
            + "order by v.version_number desc");
  }

  public List<Map<String, Object>> listGrades() {
    return db.queryForList(
        "select id,grade_number,name from aitutor.grades order by grade_number,id");
  }

  public List<Map<String, Object>> listTopics() {
    return db.queryForList(
        "select id,grade_id,code,name from aitutor.topics "
            + "where status<>'ARCHIVED' order by grade_id,order_index,id");
  }

  public List<Map<String, Object>> listSkills() {
    return db.queryForList(
        "select id,grade_id,code,name,review_status from aitutor.skills "
            + "where review_status<>'DEPRECATED' order by code");
  }

  public Map<String, Object> findMetricsSummary() {
    return db.queryForMap(
        "select (select count(*) from aitutor.ai_tutor_sessions) total_sessions,"
            + "count(*) filter (where role<>'STUDENT') total_responses,"
            + "count(*) filter (where outcome='AI_HINT_GENERATED') ai_generated_count,"
            + "count(*) filter (where outcome='APPROVED_HINT_FALLBACK') fallback_count,"
            + "count(*) filter (where outcome='SAFETY_BLOCKED') safety_blocked_count,"
            + "count(*) filter (where outcome='OUT_OF_SCOPE') out_of_scope_count,"
            + "count(*) filter (where outcome='AI_UNAVAILABLE') unavailable_count,"
            + "coalesce(round(avg(latency_ms) filter (where outcome='AI_HINT_GENERATED' and latency_ms is not null)), 0) avg_latency_ms "
            + "from aitutor.ai_tutor_interactions");
  }

  public List<Map<String, Object>> findTopSkillMetrics(int limit) {
    return db.queryForList(
        "select s.code skill_code,s.name skill_name,"
            + "count(distinct sess.id) session_count,"
            + "count(i.id) filter (where i.role<>'STUDENT') interaction_count "
            + "from aitutor.ai_tutor_sessions sess "
            + "join aitutor.skills s on s.id=sess.skill_id "
            + "left join aitutor.ai_tutor_interactions i on i.session_id=sess.id "
            + "group by s.id,s.code,s.name "
            + "order by session_count desc,interaction_count desc,s.code "
            + "limit ?",
        limit);
  }

  public Map<String, Object> findTokenTotals() {
    return db.queryForMap(
        "select "
            + "coalesce(sum(case when (i.token_usage->>'promptTokens') ~ '^[0-9]+$' "
            + "then (i.token_usage->>'promptTokens')::bigint else 0 end), 0) total_prompt_tokens,"
            + "coalesce(sum(case when (i.token_usage->>'candidateTokens') ~ '^[0-9]+$' "
            + "then (i.token_usage->>'candidateTokens')::bigint else 0 end), 0) total_candidate_tokens,"
            + "coalesce(sum(case when (i.token_usage->>'totalTokens') ~ '^[0-9]+$' "
            + "then (i.token_usage->>'totalTokens')::bigint else 0 end), 0) total_tokens,"
            + "(select count(distinct student_id) from aitutor.ai_tutor_sessions) active_ai_users "
            + "from aitutor.ai_tutor_interactions i");
  }

  public List<Map<String, Object>> findUserTokenUsage(boolean ascending, int limit) {
    String direction = ascending ? "asc" : "desc";
    return db.queryForList(
        "select u.id user_id, u.full_name, u.username, u.role,"
            + "count(distinct sess.id) session_count,"
            + "count(i.id) filter (where i.role<>'STUDENT') interaction_count,"
            + "coalesce(sum(case when (i.token_usage->>'promptTokens') ~ '^[0-9]+$' "
            + "then (i.token_usage->>'promptTokens')::bigint else 0 end), 0) prompt_tokens,"
            + "coalesce(sum(case when (i.token_usage->>'candidateTokens') ~ '^[0-9]+$' "
            + "then (i.token_usage->>'candidateTokens')::bigint else 0 end), 0) candidate_tokens,"
            + "coalesce(sum(case when (i.token_usage->>'totalTokens') ~ '^[0-9]+$' "
            + "then (i.token_usage->>'totalTokens')::bigint else 0 end), 0) total_tokens "
            + "from aitutor.ai_tutor_sessions sess "
            + "join aitutor.users u on u.id=sess.student_id "
            + "left join aitutor.ai_tutor_interactions i on i.session_id=sess.id "
            + "group by u.id, u.full_name, u.username, u.role "
            + "order by total_tokens "
            + direction
            + ", interaction_count "
            + direction
            + ", u.id asc "
            + "limit ?",
        limit);
  }

  public List<Long> findGradeOneIds() {
    return db.queryForList("select id from aitutor.grades where grade_number=1", Long.class);
  }

  public int countExistingGrades(List<Long> ids) {
    if (ids == null || ids.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.grades where id in (" + placeholders + ")",
            Integer.class,
            ids.toArray());
    return count == null ? 0 : count;
  }

  public int countExistingTopics(List<Long> ids) {
    if (ids == null || ids.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.topics where id in (" + placeholders + ")",
            Integer.class,
            ids.toArray());
    return count == null ? 0 : count;
  }

  public int countExistingSkillsByCodes(List<String> codes) {
    if (codes == null || codes.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(codes.size(), "?"));
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.skills where code in (" + placeholders + ")",
            Integer.class,
            codes.toArray());
    return count == null ? 0 : count;
  }

  public long insertConfigVersion(
      int versionNumber,
      boolean enabled,
      String disableMode,
      String gradeIdsJson,
      String topicIdsJson,
      String skillCodesJson,
      int maxSupportLevel,
      String strategiesJson,
      int maxTurnsPerAttempt,
      int maxStudentMessageChars,
      int timeoutMs,
      boolean allowApprovedHintFallback,
      String changeSummary,
      long updatedBy) {
    Long id =
        db.queryForObject(
            "insert into aitutor.ai_tutor_config_versions("
                + "version_number,enabled,disable_mode,allowed_grade_ids,allowed_topic_ids,"
                + "allowed_skill_codes,max_support_level,allowed_strategies,max_turns_per_attempt,"
                + "max_student_message_chars,timeout_ms,allow_approved_hint_fallback,"
                + "change_summary,updated_by) "
                + "values(?,?,?,?::jsonb,?::jsonb,?::jsonb,?,?::jsonb,?,?,?,?,?,?) returning id",
            Long.class,
            versionNumber,
            enabled,
            disableMode,
            gradeIdsJson,
            topicIdsJson,
            skillCodesJson,
            maxSupportLevel,
            strategiesJson,
            maxTurnsPerAttempt,
            maxStudentMessageChars,
            timeoutMs,
            allowApprovedHintFallback,
            changeSummary,
            updatedBy);
    if (id == null) throw new IllegalStateException("Không tạo được phiên bản cấu hình AI Tutor.");
    return id;
  }

  public void updateActivePointer(long activeVersionId, boolean emergencyDisabled, long updatedBy) {
    db.update(
        "update aitutor.ai_tutor_active_config "
            + "set active_version_id=?,emergency_disabled=?,updated_by=?,updated_at=now() "
            + "where singleton_key=true",
        activeVersionId,
        emergencyDisabled,
        updatedBy);
  }

  public void audit(long actorId, String action, String metadataJson) {
    db.update(
        "insert into aitutor.audit_logs(actor_user_id,action,metadata) values(?,?,?::jsonb)",
        actorId,
        action,
        metadataJson);
  }
}
