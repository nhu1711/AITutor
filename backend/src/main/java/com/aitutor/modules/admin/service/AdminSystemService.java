package com.aitutor.modules.admin.service;

import com.aitutor.modules.admin.dto.AdminSystemDtos.AdminAuditLogItem;
import com.aitutor.modules.admin.dto.AdminSystemDtos.AdminDashboardSummaryResponse;
import com.aitutor.modules.admin.repository.AdminSystemRepository;
import jakarta.servlet.http.HttpSession;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class AdminSystemService {
  private final AdminAuthService auth;
  private final AdminSystemRepository repo;

  public AdminSystemService(AdminAuthService auth, AdminSystemRepository repo) {
    this.auth = auth;
    this.repo = repo;
  }

  @Transactional(readOnly = true)
  public AdminDashboardSummaryResponse getDashboardSummary(HttpSession session) {
    requireAdmin(session);
    var s = repo.findDashboardSummary();
    var recent = repo.listAuditLogs(null, 6).stream().map(this::toAuditItem).toList();
    return new AdminDashboardSummaryResponse(
        longVal(s.get("total_users")),
        longVal(s.get("active_students")),
        longVal(s.get("pending_teachers")),
        longVal(s.get("published_lessons")),
        longVal(s.get("approved_materials")),
        longVal(s.get("published_assessment_sets")),
        Boolean.TRUE.equals(s.get("ai_tutor_enabled")),
        Boolean.TRUE.equals(s.get("ai_tutor_emergency_disabled")),
        longVal(s.get("total_ai_sessions")),
        longVal(s.get("total_ai_tokens")),
        recent);
  }

  @Transactional(readOnly = true)
  public List<AdminAuditLogItem> listAuditLogs(
      HttpSession session, String action, Integer limit) {
    requireAdmin(session);
    int safeLimit = limit == null ? 50 : Math.max(1, Math.min(200, limit));
    return repo.listAuditLogs(action, safeLimit).stream().map(this::toAuditItem).toList();
  }

  private void requireAdmin(HttpSession session) {
    long actorId = auth.mfaUser(session);
    if (!repo.activeAdmin(actorId)) {
      throw new AccessDeniedException("Tài khoản quản trị không còn hiệu lực.");
    }
  }

  private AdminAuditLogItem toAuditItem(Map<String, Object> row) {
    Long actorId = row.get("actor_user_id") instanceof Number n ? n.longValue() : null;
    String actorFullName =
        row.get("actor_full_name") == null ? null : String.valueOf(row.get("actor_full_name"));
    String actorEmail =
        row.get("actor_email") == null ? null : String.valueOf(row.get("actor_email"));
    String action = row.get("action") == null ? "" : String.valueOf(row.get("action"));
    String metadata =
        row.get("metadata_json") == null ? "{}" : String.valueOf(row.get("metadata_json"));
    return new AdminAuditLogItem(
        longVal(row.get("id")),
        actorId,
        actorFullName,
        actorEmail,
        action,
        metadata,
        toInstant(row.get("created_at")));
  }

  private static long longVal(Object value) {
    return value instanceof Number n ? n.longValue() : 0L;
  }

  private static Instant toInstant(Object value) {
    if (value instanceof Instant instant) return instant;
    if (value instanceof OffsetDateTime odt) return odt.toInstant();
    if (value instanceof Timestamp ts) return ts.toInstant();
    return Instant.now();
  }
}
