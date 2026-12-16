package com.aitutor.modules.admin.service;

import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorConfigCurrentResponse;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorConfigVersionItem;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorMetricsResponse;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorSkillMetricItem;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorTokenUsageResponse;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorUserTokenUsageItem;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.EmergencyDisableRequest;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.GradeOption;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.MandatoryGuardrail;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.RestoreDefaultsRequest;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.SkillOption;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.TopicOption;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.UpdateAiTutorConfigRequest;
import com.aitutor.modules.admin.repository.AdminAiTutorConfigRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class AdminAiTutorConfigService {
  public static final List<String> SUPPORTED_STRATEGIES =
      List.of(
          "DIAGNOSTIC_QUESTION",
          "GUIDING_QUESTION",
          "FOCUSED_HINT",
          "STEP_BY_STEP_SCAFFOLDING",
          "CONCEPTUAL_EXPLANATION");

  public static final List<MandatoryGuardrail> MANDATORY_GUARDRAILS =
      List.of(
          new MandatoryGuardrail(
              "PRACTICE_ONLY",
              "Chỉ hỗ trợ Luyện tập (BR-06)",
              "AI Tutor luôn bị vô hiệu hóa trong bài Đánh giá độc lập (Assessment)."),
          new MandatoryGuardrail(
              "NO_FIRST_TURN_ANSWER",
              "Không lộ đáp án lượt đầu (BR-07)",
              "AI ưu tiên câu hỏi gợi mở, gợi ý ngắn và scaffolding phù hợp học sinh lớp 1."),
          new MandatoryGuardrail(
              "ANSWER_KEY_ISOLATED",
              "Cô lập đáp án hệ thống",
              "Không gửi answer_key sang LLM; backend dùng validator nội bộ để chặn rò rỉ đáp án."),
          new MandatoryGuardrail(
              "NO_MASTERY_MUTATION",
              "Không can thiệp điểm & Mastery (BR-09, BR-14, BR-17)",
              "AI không chấm bài, không tự cập nhật Mastery và không sửa lịch sử đánh giá."),
          new MandatoryGuardrail(
              "OWNERSHIP_AND_PRIVACY",
              "Quyền sở hữu & bảo vệ dữ liệu trẻ em",
              "Kiểm tra Student sở hữu Attempt ở backend, không gửi PII hoặc dữ liệu học sinh khác."));

  public static final int DEFAULT_MAX_SUPPORT_LEVEL = 3;
  public static final int DEFAULT_MAX_TURNS_PER_ATTEMPT = 6;
  public static final int DEFAULT_MAX_STUDENT_MESSAGE_CHARS = 300;
  public static final int DEFAULT_TIMEOUT_MS = 8000;
  public static final List<String> DEFAULT_SKILL_CODES = List.of("NUM-01");

  private final AdminAuthService auth;
  private final AdminAiTutorConfigRepository repo;
  private final ObjectMapper json;

  public AdminAiTutorConfigService(
      AdminAuthService auth, AdminAiTutorConfigRepository repo, ObjectMapper json) {
    this.auth = auth;
    this.repo = repo;
    this.json = json;
  }

  private long requireAdmin(HttpSession session) {
    long actorId = auth.mfaUser(session);
    if (!repo.activeAdmin(actorId)) throw new AuthenticationRequiredException();
    return actorId;
  }

  /** Used internally by UC-07 to resolve the active config directly from DB (no stale cache). */
  @Transactional(readOnly = true)
  public AiTutorConfigVersionItem resolveActiveConfig() {
    var row = repo.findActiveVersion();
    if (row == null) {
      throw new IllegalStateException("Chưa có cấu hình AI Tutor đang kích hoạt trong hệ thống.");
    }
    return toItem(row, true);
  }

  /** Used internally by UC-07 for BR-18 emergency check before/after LLM invocation. */
  @Transactional(readOnly = true)
  public boolean isEmergencyDisabled() {
    return repo.isEmergencyDisabled();
  }

  @Transactional(readOnly = true)
  public AiTutorConfigCurrentResponse getCurrent(HttpSession session) {
    requireAdmin(session);
    var active = resolveActiveConfig();
    var grades =
        repo.listGrades().stream()
            .map(
                row ->
                    new GradeOption(
                        longVal(row.get("id")),
                        intVal(row.get("grade_number")),
                        String.valueOf(row.get("name"))))
            .toList();
    var topics =
        repo.listTopics().stream()
            .map(
                row ->
                    new TopicOption(
                        longVal(row.get("id")),
                        longVal(row.get("grade_id")),
                        String.valueOf(row.get("code")),
                        String.valueOf(row.get("name"))))
            .toList();
    var skills =
        repo.listSkills().stream()
            .map(
                row ->
                    new SkillOption(
                        longVal(row.get("id")),
                        longVal(row.get("grade_id")),
                        String.valueOf(row.get("code")),
                        String.valueOf(row.get("name")),
                        String.valueOf(row.get("review_status"))))
            .toList();
    return new AiTutorConfigCurrentResponse(
        active,
        active.emergencyDisabled(),
        grades,
        topics,
        skills,
        SUPPORTED_STRATEGIES,
        MANDATORY_GUARDRAILS);
  }

  @Transactional(readOnly = true)
  public List<AiTutorConfigVersionItem> listHistory(HttpSession session) {
    requireAdmin(session);
    return repo.listHistory().stream()
        .map(row -> toItem(row, Boolean.TRUE.equals(row.get("is_active"))))
        .toList();
  }

  @Transactional(readOnly = true)
  public AiTutorConfigVersionItem getVersion(HttpSession session, int versionNumber) {
    requireAdmin(session);
    if (versionNumber < 1) throw new IllegalArgumentException("Số phiên bản không hợp lệ.");
    var row = repo.findVersionByNumber(versionNumber);
    if (row == null) throw new IllegalArgumentException("Không tìm thấy phiên bản cấu hình.");
    return toItem(row, Boolean.TRUE.equals(row.get("is_active")));
  }

  @Transactional(readOnly = true)
  public AiTutorMetricsResponse getMetrics(HttpSession session) {
    requireAdmin(session);
    var summary = repo.findMetricsSummary();
    var topSkills =
        repo.findTopSkillMetrics(8).stream()
            .map(
                row ->
                    new AiTutorSkillMetricItem(
                        String.valueOf(row.get("skill_code")),
                        String.valueOf(row.get("skill_name")),
                        longVal(row.get("session_count")),
                        longVal(row.get("interaction_count"))))
            .toList();
    return new AiTutorMetricsResponse(
        longVal(summary.get("total_sessions")),
        longVal(summary.get("total_responses")),
        longVal(summary.get("ai_generated_count")),
        longVal(summary.get("fallback_count")),
        longVal(summary.get("safety_blocked_count")),
        longVal(summary.get("out_of_scope_count")),
        longVal(summary.get("unavailable_count")),
        intVal(summary.get("avg_latency_ms")),
        topSkills);
  }

  @Transactional(readOnly = true)
  public AiTutorTokenUsageResponse getTokenUsage(
      HttpSession session, String sort, Integer limit) {
    requireAdmin(session);
    boolean ascending = "asc".equalsIgnoreCase(sort);
    int safeLimit = limit == null ? 50 : Math.max(1, Math.min(200, limit));
    var totals = repo.findTokenTotals();
    var users =
        repo.findUserTokenUsage(ascending, safeLimit).stream()
            .map(
                row -> {
                  long uid = longVal(row.get("user_id"));
                  String fullName = row.get("full_name") == null ? "" : String.valueOf(row.get("full_name"));
                  String username = row.get("username") == null ? "" : String.valueOf(row.get("username"));
                  String role = row.get("role") == null ? "STUDENT" : String.valueOf(row.get("role"));
                  return new AiTutorUserTokenUsageItem(
                      uid,
                      "Học sinh #" + uid,
                      fullName,
                      username,
                      role,
                      longVal(row.get("session_count")),
                      longVal(row.get("interaction_count")),
                      longVal(row.get("prompt_tokens")),
                      longVal(row.get("candidate_tokens")),
                      longVal(row.get("total_tokens")));
                })
            .toList();
    return new AiTutorTokenUsageResponse(
        longVal(totals.get("total_prompt_tokens")),
        longVal(totals.get("total_candidate_tokens")),
        longVal(totals.get("total_tokens")),
        longVal(totals.get("active_ai_users")),
        users);
  }

  @Transactional
  public AiTutorConfigVersionItem update(
      HttpSession session, UpdateAiTutorConfigRequest request) {
    long actorId = requireAdmin(session);
    int currentVersion = lockAndVerifyExpectedVersion(request.expectedVersion());

    List<Long> gradeIds = validateGradeIds(request.allowedGradeIds());
    List<Long> topicIds = validateTopicIds(request.allowedTopicIds());
    List<String> skillCodes = validateSkillCodes(request.allowedSkillCodes());
    List<String> strategies = validateStrategies(request.allowedStrategies());

    boolean enabled = Boolean.TRUE.equals(request.enabled());
    String disableMode = enabled ? "NONE" : "NORMAL_DISABLE";
    int nextVersion = currentVersion + 1;
    String summary =
        trimOrDefault(
            request.changeSummary(),
            enabled
                ? "Cập nhật cấu hình và bật AI Tutor (v" + nextVersion + ")"
                : "Cập nhật cấu hình ở trạng thái tắt thông thường (v" + nextVersion + ")");

    long newVersionId =
        repo.insertConfigVersion(
            nextVersion,
            enabled,
            disableMode,
            encode(gradeIds),
            encode(topicIds),
            encode(skillCodes),
            request.maxSupportLevel(),
            encode(strategies),
            request.maxTurnsPerAttempt(),
            request.maxStudentMessageChars(),
            request.timeoutMs(),
            Boolean.TRUE.equals(request.allowApprovedHintFallback()),
            summary,
            actorId);

    // Normal update clears emergency_disabled when Admin explicitly saves a new version.
    repo.updateActivePointer(newVersionId, false, actorId);

    var meta = new LinkedHashMap<String, Object>();
    meta.put("versionNumber", nextVersion);
    meta.put("enabled", enabled);
    meta.put("disableMode", disableMode);
    meta.put("maxSupportLevel", request.maxSupportLevel());
    meta.put("allowedSkillCount", skillCodes.size());
    repo.audit(actorId, "ADMIN_AI_TUTOR_CONFIG_UPDATED", encode(meta));
    return getVersionInternal(nextVersion);
  }

  @Transactional
  public AiTutorConfigVersionItem restoreDefaults(
      HttpSession session, RestoreDefaultsRequest request) {
    long actorId = requireAdmin(session);
    int currentVersion = lockAndVerifyExpectedVersion(request.expectedVersion());
    int nextVersion = currentVersion + 1;

    List<Long> gradeOneIds = repo.findGradeOneIds();
    String summary =
        trimOrDefault(
            request.reason(),
            "Khôi phục cấu hình mặc định an toàn (AI tắt, phạm vi Toán lớp 1 - NUM-01)");

    long newVersionId =
        repo.insertConfigVersion(
            nextVersion,
            false,
            "NORMAL_DISABLE",
            encode(gradeOneIds),
            encode(List.of()),
            encode(DEFAULT_SKILL_CODES),
            DEFAULT_MAX_SUPPORT_LEVEL,
            encode(SUPPORTED_STRATEGIES),
            DEFAULT_MAX_TURNS_PER_ATTEMPT,
            DEFAULT_MAX_STUDENT_MESSAGE_CHARS,
            DEFAULT_TIMEOUT_MS,
            true,
            summary,
            actorId);

    repo.updateActivePointer(newVersionId, false, actorId);
    repo.audit(
        actorId,
        "ADMIN_AI_TUTOR_CONFIG_RESTORED",
        encode(Map.of("versionNumber", nextVersion, "enabled", false)));
    return getVersionInternal(nextVersion);
  }

  @Transactional
  public AiTutorConfigVersionItem emergencyDisable(
      HttpSession session, EmergencyDisableRequest request) {
    long actorId = requireAdmin(session);
    int currentVersion = lockAndVerifyExpectedVersion(request.expectedVersion());
    var current = resolveActiveConfig();
    int nextVersion = currentVersion + 1;

    String summary =
        trimOrDefault(
            request.reason(), "Tắt khẩn cấp AI Tutor vì lý do an toàn (EMERGENCY_DISABLE)");

    long newVersionId =
        repo.insertConfigVersion(
            nextVersion,
            false,
            "EMERGENCY_DISABLE",
            encode(current.allowedGradeIds()),
            encode(current.allowedTopicIds()),
            encode(current.allowedSkillCodes()),
            current.maxSupportLevel(),
            encode(current.allowedStrategies()),
            current.maxTurnsPerAttempt(),
            current.maxStudentMessageChars(),
            current.timeoutMs(),
            current.allowApprovedHintFallback(),
            summary,
            actorId);

    repo.updateActivePointer(newVersionId, true, actorId);
    repo.audit(
        actorId,
        "ADMIN_AI_TUTOR_EMERGENCY_DISABLED",
        encode(Map.of("versionNumber", nextVersion, "reason", summary)));
    return getVersionInternal(nextVersion);
  }

  private int lockAndVerifyExpectedVersion(Integer expectedVersion) {
    var pointer = repo.findActivePointer(true);
    if (pointer == null) {
      throw new IllegalStateException("Chưa khởi tạo cấu hình AI Tutor hoạt động.");
    }
    int activeVersion = intVal(pointer.get("active_version_number"));
    if (expectedVersion == null || expectedVersion != activeVersion) {
      throw new IllegalArgumentException(
          "Cấu hình AI Tutor đã được cập nhật bởi phiên quản trị khác (hiện tại là v"
              + activeVersion
              + "). Vui lòng tải lại trước khi lưu.");
    }
    return activeVersion;
  }

  private AiTutorConfigVersionItem getVersionInternal(int versionNumber) {
    var row = repo.findVersionByNumber(versionNumber);
    if (row == null) {
      throw new IllegalStateException("Không tải lại được phiên bản cấu hình vừa tạo.");
    }
    return toItem(row, Boolean.TRUE.equals(row.get("is_active")));
  }

  private List<Long> validateGradeIds(List<Long> raw) {
    List<Long> ids = dedupePositiveIds(raw);
    if (!ids.isEmpty() && repo.countExistingGrades(ids) != ids.size()) {
      throw new IllegalArgumentException("Có khối lớp không tồn tại.");
    }
    return ids;
  }

  private List<Long> validateTopicIds(List<Long> raw) {
    List<Long> ids = dedupePositiveIds(raw);
    if (!ids.isEmpty() && repo.countExistingTopics(ids) != ids.size()) {
      throw new IllegalArgumentException("Có chủ đề không tồn tại.");
    }
    return ids;
  }

  private List<String> validateSkillCodes(List<String> raw) {
    if (raw == null || raw.isEmpty()) {
      throw new IllegalArgumentException("Phải chọn ít nhất một kỹ năng trong phạm vi hỗ trợ.");
    }
    var unique = new LinkedHashSet<String>();
    for (String item : raw) {
      if (item == null || item.isBlank()) {
        throw new IllegalArgumentException("Mã kỹ năng không hợp lệ.");
      }
      unique.add(item.trim().toUpperCase(Locale.ROOT));
    }
    List<String> codes = List.copyOf(unique);
    if (repo.countExistingSkillsByCodes(codes) != codes.size()) {
      throw new IllegalArgumentException("Có mã kỹ năng không tồn tại trong chương trình học.");
    }
    return codes;
  }

  private List<String> validateStrategies(List<String> raw) {
    if (raw == null || raw.isEmpty()) {
      throw new IllegalArgumentException("Phải bật ít nhất một chiến lược hỗ trợ sư phạm.");
    }
    var unique = new LinkedHashSet<String>();
    for (String item : raw) {
      String normalized = item == null ? "" : item.trim().toUpperCase(Locale.ROOT);
      if (!SUPPORTED_STRATEGIES.contains(normalized)) {
        throw new IllegalArgumentException("Chiến lược hỗ trợ không hợp lệ: " + normalized);
      }
      unique.add(normalized);
    }
    return List.copyOf(unique);
  }

  private AiTutorConfigVersionItem toItem(Map<String, Object> row, boolean isActive) {
    String disableMode = String.valueOf(row.get("disable_mode"));
    boolean emergencyFlag =
        isActive
            ? Boolean.TRUE.equals(row.get("active_emergency_disabled"))
            : "EMERGENCY_DISABLE".equals(disableMode);
    return new AiTutorConfigVersionItem(
        longVal(row.get("id")),
        intVal(row.get("version_number")),
        Boolean.TRUE.equals(row.get("enabled")),
        disableMode,
        emergencyFlag,
        parseLongList((String) row.get("grade_ids_json")),
        parseLongList((String) row.get("topic_ids_json")),
        parseStringList((String) row.get("skill_codes_json")),
        intVal(row.get("max_support_level")),
        parseStringList((String) row.get("strategies_json")),
        intVal(row.get("max_turns_per_attempt")),
        intVal(row.get("max_student_message_chars")),
        intVal(row.get("timeout_ms")),
        Boolean.TRUE.equals(row.get("allow_approved_hint_fallback")),
        (String) row.get("change_summary"),
        row.get("updated_by") instanceof Number n ? n.longValue() : null,
        (String) row.get("updated_by_email"),
        instant(row.get("created_at")),
        isActive);
  }

  private List<Long> dedupePositiveIds(List<Long> raw) {
    if (raw == null || raw.isEmpty()) return List.of();
    var unique = new LinkedHashSet<Long>();
    for (Long id : raw) {
      if (id == null || id <= 0) {
        throw new IllegalArgumentException("Danh sách mã phạm vi không hợp lệ.");
      }
      unique.add(id);
    }
    return List.copyOf(unique);
  }

  private String trimOrDefault(String raw, String fallback) {
    return raw == null || raw.isBlank() ? fallback : raw.trim();
  }

  private List<Long> parseLongList(String rawJson) {
    if (rawJson == null || rawJson.isBlank()) return List.of();
    try {
      return json.readValue(rawJson, new TypeReference<>() {});
    } catch (JsonProcessingException ignored) {
      return List.of();
    }
  }

  private List<String> parseStringList(String rawJson) {
    if (rawJson == null || rawJson.isBlank()) return List.of();
    try {
      return json.readValue(rawJson, new TypeReference<>() {});
    } catch (JsonProcessingException ignored) {
      return List.of();
    }
  }

  private long longVal(Object value) {
    return value instanceof Number n ? n.longValue() : 0L;
  }

  private int intVal(Object value) {
    return value instanceof Number n ? n.intValue() : 0;
  }

  private Instant instant(Object value) {
    if (value instanceof Date date) return date.toInstant();
    if (value instanceof java.time.OffsetDateTime date) return date.toInstant();
    return null;
  }

  private String encode(Object value) {
    try {
      return json.writeValueAsString(value);
    } catch (JsonProcessingException error) {
      return "{}";
    }
  }
}
