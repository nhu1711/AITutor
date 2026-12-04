package com.aitutor.modules.admin.service;

import com.aitutor.modules.admin.dto.AdminMaterialDtos.AdminMaterialItem;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.ComponentInput;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.CreateMaterialRequest;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.LessonOrderInput;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.MaterialComponentItem;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.MaterialLessonRef;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.MaterialReferences;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.MaterialSkillRef;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.UpdateMaterialRequest;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.UpdateMaterialStatusRequest;
import com.aitutor.modules.admin.repository.AdminMaterialRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpSession;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class AdminMaterialService {
  private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z0-9_-]{2,50}$");
  private static final Pattern MIME_PATTERN = Pattern.compile("^[a-zA-Z0-9.+-]+/[a-zA-Z0-9.+-]+$");
  private static final Set<String> MATERIAL_TYPES =
      Set.of("TEXT", "IMAGE", "VIDEO", "AUDIO", "MULTIMEDIA", "INTERACTIVE", "LINK");
  private static final Set<String> MATERIAL_STATUSES = Set.of("DRAFT", "APPROVED", "ARCHIVED");
  private static final Set<String> COMPONENT_TYPES =
      Set.of("TEXT", "IMAGE", "VIDEO", "AUDIO", "TTS", "INTERACTIVE", "EMBED");
  private static final Set<String> URL_REQUIRED_TYPES = Set.of("IMAGE", "VIDEO", "AUDIO", "EMBED");

  private final AdminAuthService auth;
  private final AdminMaterialRepository repo;
  private final ObjectMapper json;

  public AdminMaterialService(
      AdminAuthService auth, AdminMaterialRepository repo, ObjectMapper json) {
    this.auth = auth;
    this.repo = repo;
    this.json = json;
  }

  private long requireAdmin(HttpSession session) {
    long actorId = auth.mfaUser(session);
    if (!repo.activeAdmin(actorId)) throw new AuthenticationRequiredException();
    return actorId;
  }

  @Transactional(readOnly = true)
  public List<AdminMaterialItem> list(HttpSession session) {
    requireAdmin(session);
    var componentsByMaterial = new HashMap<Long, List<MaterialComponentItem>>();
    for (var row : repo.listComponents()) {
      componentsByMaterial
          .computeIfAbsent(longVal(row.get("material_id")), ignored -> new ArrayList<>())
          .add(toComponent(row));
    }
    var lessonsByMaterial = new HashMap<Long, List<MaterialLessonRef>>();
    for (var row : repo.listLessonLinks()) {
      lessonsByMaterial
          .computeIfAbsent(longVal(row.get("material_id")), ignored -> new ArrayList<>())
          .add(toLessonRef(row));
    }
    var skillsByMaterial = new HashMap<Long, List<MaterialSkillRef>>();
    for (var row : repo.listSkillLinks()) {
      skillsByMaterial
          .computeIfAbsent(longVal(row.get("material_id")), ignored -> new ArrayList<>())
          .add(toSkillRef(row));
    }
    var refsByMaterial = new HashMap<Long, Long>();
    for (var row : repo.listHistoricalReferenceCounts()) {
      refsByMaterial.put(longVal(row.get("material_id")), longVal(row.get("ref_count")));
    }
    return repo.listMaterials().stream()
        .map(
            row -> {
              long id = longVal(row.get("id"));
              return toMaterial(
                  row,
                  refsByMaterial.getOrDefault(id, 0L),
                  componentsByMaterial.getOrDefault(id, List.of()),
                  lessonsByMaterial.getOrDefault(id, List.of()),
                  skillsByMaterial.getOrDefault(id, List.of()));
            })
        .toList();
  }

  @Transactional(readOnly = true)
  public MaterialReferences references(HttpSession session) {
    requireAdmin(session);
    var lessons = repo.listAllLessons().stream().map(this::toLessonRef).toList();
    var skills = repo.listAllSkills().stream().map(this::toSkillRef).toList();
    return new MaterialReferences(lessons, skills);
  }

  @Transactional
  public AdminMaterialItem create(HttpSession session, CreateMaterialRequest request) {
    long actorId = requireAdmin(session);
    String code = normalizeCode(request.code());
    String title = requireText(request.title(), "Tiêu đề học liệu không được để trống.");
    String materialType =
        normalizeEnum(request.materialType(), MATERIAL_TYPES, "Loại học liệu không hợp lệ.");
    String status =
        request.status() == null || request.status().isBlank()
            ? "DRAFT"
            : normalizeEnum(request.status(), MATERIAL_STATUSES, "Trạng thái học liệu không hợp lệ.");
    if (repo.codeExists(code)) throw new IllegalArgumentException("Mã học liệu đã tồn tại.");
    Map<Long, Integer> lessonOrders = validateLessonOrders(request.lessonOrders(), request.lessonIds());
    List<Long> skillIds = validateSkillIds(request.skillIds());
    List<ComponentInput> components = validateComponents(request.components());

    long id = repo.createMaterial(code, title, materialType, trimOrNull(request.description()), status);
    saveComponents(id, components);
    if (!lessonOrders.isEmpty()) repo.replaceLessons(id, lessonOrders);
    if (!skillIds.isEmpty()) repo.replaceSkills(id, skillIds);
    repo.audit(
        actorId,
        "ADMIN_MATERIAL_CREATED",
        encode(Map.of("materialId", id, "code", code, "status", status)));
    return loadOne(id);
  }

  @Transactional
  public AdminMaterialItem update(HttpSession session, long id, UpdateMaterialRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findMaterial(id, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy học liệu.");
    String title = requireText(request.title(), "Tiêu đề học liệu không được để trống.");
    String materialType =
        normalizeEnum(request.materialType(), MATERIAL_TYPES, "Loại học liệu không hợp lệ.");
    String status =
        normalizeEnum(request.status(), MATERIAL_STATUSES, "Trạng thái học liệu không hợp lệ.");

    long refCount = repo.historicalReferenceCount(id);
    boolean wasApproved = "APPROVED".equals(existing.get("status"));
    if (refCount > 0 && "DRAFT".equals(status)) {
      throw new IllegalArgumentException(
          "Không thể chuyển về bản nháp học liệu đã được gắn với bài giao hoặc gợi ý học tập. Hãy giữ Đã phê duyệt hoặc chuyển Lưu trữ.");
    }
    if (wasApproved && refCount > 0 && request.components() != null) {
      throw new IllegalArgumentException(
          "Học liệu đã phê duyệt và đang được tham chiếu trong bài giao/gợi ý không thể ghi đè thành phần nội dung. Hãy lưu trữ bản cũ và tạo học liệu mới.");
    }

    boolean hasLessonPayload = request.lessonOrders() != null || request.lessonIds() != null;
    Map<Long, Integer> lessonOrders =
        hasLessonPayload ? validateLessonOrders(request.lessonOrders(), request.lessonIds()) : null;
    List<Long> skillIds = validateSkillIds(request.skillIds());
    List<ComponentInput> components =
        request.components() == null ? null : validateComponents(request.components());

    boolean bumpVersion = wasApproved && components != null;
    repo.updateMaterial(
        id, title, materialType, trimOrNull(request.description()), status, bumpVersion);
    if (components != null) {
      repo.deleteComponents(id);
      saveComponents(id, components);
    }
    if (lessonOrders != null) repo.replaceLessons(id, lessonOrders);
    if (request.skillIds() != null) repo.replaceSkills(id, skillIds);
    repo.audit(
        actorId,
        "ADMIN_MATERIAL_UPDATED",
        encode(
            Map.of(
                "materialId", id,
                "code", String.valueOf(existing.get("code")),
                "status", status)));
    return loadOne(id);
  }

  @Transactional
  public AdminMaterialItem updateStatus(
      HttpSession session, long id, UpdateMaterialStatusRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findMaterial(id, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy học liệu.");
    String status =
        normalizeEnum(request.status(), MATERIAL_STATUSES, "Trạng thái học liệu không hợp lệ.");
    if ("DRAFT".equals(status) && repo.historicalReferenceCount(id) > 0) {
      throw new IllegalArgumentException(
          "Không thể chuyển về bản nháp học liệu đã được gắn với bài giao hoặc gợi ý học tập.");
    }
    repo.updateStatus(id, status);
    repo.audit(
        actorId,
        "ADMIN_MATERIAL_STATUS_UPDATED",
        encode(
            Map.of(
                "materialId", id,
                "code", String.valueOf(existing.get("code")),
                "status", status)));
    return loadOne(id);
  }

  private void saveComponents(long materialId, List<ComponentInput> components) {
    int order = 0;
    for (var component : components) {
      String type = component.componentType().trim().toUpperCase(Locale.ROOT);
      Long mediaId = null;
      String url = trimOrNull(component.storageUrl());
      if (url != null) {
        mediaId =
            repo.createMediaResource(
                url,
                trimOrNull(component.mimeType()),
                trimOrNull(component.altText()),
                trimOrNull(component.transcript()),
                component.durationSeconds(),
                trimOrNull(component.rightsNote()));
      }
      var payload = new LinkedHashMap<String, Object>();
      String text = trimOrNull(component.text());
      if (text != null) payload.put("text", text);
      if (url != null) payload.put("url", url);
      repo.insertComponent(materialId, type, ++order, encode(payload), mediaId);
    }
  }

  private List<ComponentInput> validateComponents(List<ComponentInput> inputs) {
    if (inputs == null || inputs.isEmpty()) return List.of();
    var validated = new ArrayList<ComponentInput>();
    for (var item : inputs) {
      String type =
          normalizeEnum(item.componentType(), COMPONENT_TYPES, "Loại thành phần học liệu không hợp lệ.");
      String text = trimOrNull(item.text());
      String url = trimOrNull(item.storageUrl());
      String mime = trimOrNull(item.mimeType());
      if (("TEXT".equals(type) || "TTS".equals(type)) && text == null) {
        throw new IllegalArgumentException("Thành phần văn bản/TTS phải có nội dung chữ.");
      }
      if (URL_REQUIRED_TYPES.contains(type) && url == null) {
        throw new IllegalArgumentException("Thành phần " + type + " bắt buộc có đường dẫn tài nguyên.");
      }
      if (url != null) validateMediaUrl(url);
      if (mime != null && !MIME_PATTERN.matcher(mime).matches()) {
        throw new IllegalArgumentException("Định dạng MIME không hợp lệ (ví dụ: image/png, video/mp4).");
      }
      if (item.durationSeconds() != null && item.durationSeconds().compareTo(BigDecimal.ZERO) < 0) {
        throw new IllegalArgumentException("Thời lượng media không được âm.");
      }
      validated.add(item);
    }
    return validated;
  }

  private void validateMediaUrl(String url) {
    String lower = url.toLowerCase(Locale.ROOT);
    boolean allowed =
        lower.startsWith("https://") || lower.startsWith("http://") || url.startsWith("/");
    if (!allowed || url.chars().anyMatch(ch -> ch < 32 || Character.isWhitespace(ch))) {
      throw new IllegalArgumentException(
          "Đường dẫn media phải bắt đầu bằng https://, http:// hoặc / và không chứa khoảng trắng.");
    }
  }

  private Map<Long, Integer> validateLessonOrders(
      List<LessonOrderInput> lessonOrders, List<Long> fallbackLessonIds) {
    var result = new LinkedHashMap<Long, Integer>();
    if (lessonOrders != null) {
      for (var item : lessonOrders) {
        if (item.lessonId() == null || item.lessonId() <= 0) {
          throw new IllegalArgumentException("Mã bài học liên kết không hợp lệ.");
        }
        if (item.orderIndex() != null && item.orderIndex() < 0) {
          throw new IllegalArgumentException("Thứ tự học liệu trong bài học không được âm.");
        }
        result.put(item.lessonId(), item.orderIndex());
      }
    } else if (fallbackLessonIds != null) {
      for (long lessonId : dedupePositiveIds(fallbackLessonIds)) {
        result.put(lessonId, null);
      }
    }
    if (!result.isEmpty()) {
      var ids = List.copyOf(result.keySet());
      if (repo.countExistingLessons(ids) != ids.size()) {
        throw new IllegalArgumentException("Có bài học không tồn tại.");
      }
    }
    return result;
  }

  private List<Long> validateSkillIds(List<Long> raw) {
    List<Long> ids = dedupePositiveIds(raw);
    if (!ids.isEmpty() && repo.countExistingSkills(ids) != ids.size()) {
      throw new IllegalArgumentException("Có kỹ năng không tồn tại.");
    }
    return ids;
  }

  private AdminMaterialItem loadOne(long id) {
    var row = repo.findMaterial(id, false);
    if (row == null) throw new IllegalArgumentException("Không tìm thấy học liệu.");
    var components = repo.listComponentsForMaterial(id).stream().map(this::toComponent).toList();
    var lessons =
        repo.listLessonLinks().stream()
            .filter(link -> longVal(link.get("material_id")) == id)
            .map(this::toLessonRef)
            .toList();
    var skills =
        repo.listSkillLinks().stream()
            .filter(link -> longVal(link.get("material_id")) == id)
            .map(this::toSkillRef)
            .toList();
    long refCount = repo.historicalReferenceCount(id);
    return toMaterial(row, refCount, components, lessons, skills);
  }

  private MaterialComponentItem toComponent(Map<String, Object> row) {
    String text = null;
    String contentJson = (String) row.get("content_json");
    if (contentJson != null && !contentJson.isBlank()) {
      try {
        Map<String, Object> map = json.readValue(contentJson, new TypeReference<>() {});
        if (map.get("text") != null) text = String.valueOf(map.get("text"));
      } catch (JsonProcessingException ignored) {
        // Keep text null if content JSON has non-text structure.
      }
    }
    BigDecimal duration =
        row.get("duration_seconds") instanceof BigDecimal bd
            ? bd
            : row.get("duration_seconds") instanceof Number n
                ? new BigDecimal(n.toString())
                : null;
    return new MaterialComponentItem(
        longVal(row.get("id")),
        String.valueOf(row.get("component_type")),
        ((Number) row.get("order_index")).intValue(),
        text,
        row.get("media_resource_id") instanceof Number n ? n.longValue() : null,
        (String) row.get("storage_url"),
        (String) row.get("mime_type"),
        (String) row.get("alt_text"),
        (String) row.get("transcript"),
        duration,
        (String) row.get("rights_note"));
  }

  private MaterialLessonRef toLessonRef(Map<String, Object> row) {
    Integer orderIndex =
        row.get("order_index") instanceof Number n ? n.intValue() : null;
    return new MaterialLessonRef(
        longVal(row.get("lesson_id")),
        String.valueOf(row.get("lesson_code")),
        String.valueOf(row.get("lesson_title")),
        (String) row.get("topic_name"),
        orderIndex);
  }

  private MaterialSkillRef toSkillRef(Map<String, Object> row) {
    return new MaterialSkillRef(
        longVal(row.get("skill_id")),
        String.valueOf(row.get("skill_code")),
        String.valueOf(row.get("skill_name")));
  }

  private AdminMaterialItem toMaterial(
      Map<String, Object> row,
      long referencedCount,
      List<MaterialComponentItem> components,
      List<MaterialLessonRef> lessons,
      List<MaterialSkillRef> skills) {
    return new AdminMaterialItem(
        longVal(row.get("id")),
        String.valueOf(row.get("code")),
        String.valueOf(row.get("title")),
        String.valueOf(row.get("material_type")),
        (String) row.get("description"),
        String.valueOf(row.get("origin")),
        String.valueOf(row.get("status")),
        ((Number) row.get("version")).intValue(),
        instant(row.get("created_at")),
        referencedCount,
        List.copyOf(components),
        List.copyOf(lessons),
        List.copyOf(skills));
  }

  private String normalizeCode(String raw) {
    String code = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
    if (!CODE_PATTERN.matcher(code).matches()) {
      throw new IllegalArgumentException(
          "Mã học liệu chỉ gồm chữ in hoa, số, dấu gạch ngang hoặc gạch dưới (2–50 ký tự).");
    }
    return code;
  }

  private String requireText(String raw, String message) {
    if (raw == null || raw.isBlank()) throw new IllegalArgumentException(message);
    return raw.trim();
  }

  private String trimOrNull(String raw) {
    return raw == null || raw.isBlank() ? null : raw.trim();
  }

  private String normalizeEnum(String raw, Set<String> allowed, String message) {
    String value = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
    if (!allowed.contains(value)) throw new IllegalArgumentException(message);
    return value;
  }

  private List<Long> dedupePositiveIds(List<Long> raw) {
    if (raw == null || raw.isEmpty()) return List.of();
    var unique = new LinkedHashSet<Long>();
    for (Long id : raw) {
      if (id == null || id <= 0) throw new IllegalArgumentException("Danh sách mã liên kết không hợp lệ.");
      unique.add(id);
    }
    return List.copyOf(unique);
  }

  private long longVal(Object value) {
    return ((Number) value).longValue();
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
