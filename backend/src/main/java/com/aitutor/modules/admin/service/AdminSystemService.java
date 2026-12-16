package com.aitutor.modules.admin.service;

import com.aitutor.modules.admin.dto.AdminSystemDtos.AdminAuditLogItem;
import com.aitutor.modules.admin.dto.AdminSystemDtos.AdminAuditLogPageResponse;
import com.aitutor.modules.admin.dto.AdminSystemDtos.AdminDashboardSummaryResponse;
import com.aitutor.modules.admin.repository.AdminSystemRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.HttpSession;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class AdminSystemService {
  private static final List<String> SENSITIVE_KEY_FRAGMENTS =
      List.of(
          "password",
          "secret",
          "token",
          "otp",
          "mfa",
          "recovery",
          "answerkey",
          "answer_key",
          "credential",
          "hash");

  private final AdminAuthService auth;
  private final AdminSystemRepository repo;
  private final ObjectMapper objectMapper;

  public AdminSystemService(
      AdminAuthService auth, AdminSystemRepository repo, ObjectMapper objectMapper) {
    this.auth = auth;
    this.repo = repo;
    this.objectMapper = objectMapper;
  }

  @Transactional(readOnly = true)
  public AdminDashboardSummaryResponse getDashboardSummary(HttpSession session) {
    requireAdmin(session);
    var s = repo.findDashboardSummary();
    var recent = repo.listAuditLogs(null, 6, 0).stream().map(this::toAuditItem).toList();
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
  public AdminAuditLogPageResponse listAuditLogs(
      HttpSession session, String action, Integer page, Integer size) {
    requireAdmin(session);
    int safeSize = size == null ? 20 : Math.max(1, Math.min(100, size));
    long totalCount = repo.countAuditLogs(action);
    int totalPages = totalCount == 0 ? 1 : (int) Math.ceil((double) totalCount / safeSize);
    int requestedPage = page == null ? 0 : Math.max(0, page);
    int safePage = Math.min(requestedPage, totalPages - 1);
    int offset = safePage * safeSize;
    List<AdminAuditLogItem> items =
        repo.listAuditLogs(action, safeSize, offset).stream().map(this::toAuditItem).toList();
    return new AdminAuditLogPageResponse(items, totalCount, safePage, safeSize, totalPages);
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
    String rawMetadata =
        row.get("metadata_json") == null ? "{}" : String.valueOf(row.get("metadata_json"));
    String sanitizedMetadata = redactMetadataJson(rawMetadata);
    return new AdminAuditLogItem(
        longVal(row.get("id")),
        actorId,
        actorFullName,
        actorEmail,
        action,
        sanitizedMetadata,
        toInstant(row.get("created_at")));
  }

  private String redactMetadataJson(String rawJson) {
    if (rawJson == null || rawJson.isBlank() || "{}".equals(rawJson.trim())) {
      return "{}";
    }
    try {
      JsonNode node = objectMapper.readTree(rawJson);
      JsonNode sanitized = redactNode(node);
      return objectMapper.writeValueAsString(sanitized);
    } catch (Exception ignored) {
      return "{}";
    }
  }

  private JsonNode redactNode(JsonNode node) {
    if (node instanceof ObjectNode obj) {
      ObjectNode copy = objectMapper.createObjectNode();
      Iterator<Map.Entry<String, JsonNode>> fields = obj.fields();
      while (fields.hasNext()) {
        Map.Entry<String, JsonNode> entry = fields.next();
        if (isSensitiveKey(entry.getKey())) {
          copy.put(entry.getKey(), "[REDACTED]");
        } else {
          copy.set(entry.getKey(), redactNode(entry.getValue()));
        }
      }
      return copy;
    }
    if (node instanceof ArrayNode arr) {
      ArrayNode copy = objectMapper.createArrayNode();
      for (JsonNode child : arr) {
        copy.add(redactNode(child));
      }
      return copy;
    }
    return node;
  }

  private static boolean isSensitiveKey(String key) {
    if (key == null) return false;
    String lower = key.toLowerCase(Locale.ROOT);
    for (String fragment : SENSITIVE_KEY_FRAGMENTS) {
      if (lower.contains(fragment)) {
        return true;
      }
    }
    return false;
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
