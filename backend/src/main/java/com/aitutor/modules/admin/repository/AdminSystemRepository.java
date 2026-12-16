package com.aitutor.modules.admin.repository;

import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AdminSystemRepository {
  private final JdbcTemplate db;

  public AdminSystemRepository(JdbcTemplate db) {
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

  public Map<String, Object> findDashboardSummary() {
    return db.queryForMap(
        "select "
            + "(select count(*) from aitutor.users) total_users,"
            + "(select count(*) from aitutor.users where role='STUDENT' and status='ACTIVE') active_students,"
            + "(select count(*) from aitutor.users where role='TEACHER' and teacher_approval_status='PENDING') pending_teachers,"
            + "(select count(*) from aitutor.lessons where status='PUBLISHED') published_lessons,"
            + "(select count(*) from aitutor.learning_materials where status='APPROVED') approved_materials,"
            + "(select count(*) from aitutor.assessment_question_sets where status='PUBLISHED') published_assessment_sets,"
            + "coalesce((select v.enabled from aitutor.ai_tutor_active_config a "
            + "join aitutor.ai_tutor_config_versions v on v.id=a.active_version_id where a.singleton_key=true), false) ai_tutor_enabled,"
            + "coalesce((select a.emergency_disabled from aitutor.ai_tutor_active_config a where a.singleton_key=true), false) ai_tutor_emergency_disabled,"
            + "(select count(*) from aitutor.ai_tutor_sessions) total_ai_sessions,"
            + "coalesce((select sum(case when (token_usage->>'totalTokens') ~ '^[0-9]+$' "
            + "then (token_usage->>'totalTokens')::bigint else 0 end) from aitutor.ai_tutor_interactions), 0) total_ai_tokens");
  }

  public long countAuditLogs(String actionFilter) {
    Long count;
    if (actionFilter != null && !actionFilter.isBlank()) {
      count =
          db.queryForObject(
              "select count(*) from aitutor.audit_logs a where a.action ilike ?",
              Long.class,
              "%" + actionFilter.trim() + "%");
    } else {
      count = db.queryForObject("select count(*) from aitutor.audit_logs", Long.class);
    }
    return count == null ? 0L : count;
  }

  public List<Map<String, Object>> listAuditLogs(String actionFilter, int limit, int offset) {
    if (actionFilter != null && !actionFilter.isBlank()) {
      return db.queryForList(
          "select a.id, a.actor_user_id, u.full_name actor_full_name, u.email actor_email,"
              + "a.action, a.metadata::text metadata_json, a.created_at "
              + "from aitutor.audit_logs a "
              + "left join aitutor.users u on u.id=a.actor_user_id "
              + "where a.action ilike ? "
              + "order by a.created_at desc, a.id desc limit ? offset ?",
          "%" + actionFilter.trim() + "%",
          limit,
          offset);
    }
    return db.queryForList(
        "select a.id, a.actor_user_id, u.full_name actor_full_name, u.email actor_email,"
            + "a.action, a.metadata::text metadata_json, a.created_at "
            + "from aitutor.audit_logs a "
            + "left join aitutor.users u on u.id=a.actor_user_id "
            + "order by a.created_at desc, a.id desc limit ? offset ?",
        limit,
        offset);
  }
}
