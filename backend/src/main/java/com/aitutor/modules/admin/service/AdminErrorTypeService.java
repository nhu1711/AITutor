package com.aitutor.modules.admin.service;

import com.aitutor.modules.admin.dto.AdminErrorDtos.AdminErrorType;
import com.aitutor.modules.admin.dto.AdminErrorDtos.AdminSkillOption;
import com.aitutor.modules.admin.dto.AdminErrorDtos.CreateErrorTypeRequest;
import com.aitutor.modules.admin.dto.AdminErrorDtos.MappedSkill;
import com.aitutor.modules.admin.dto.AdminErrorDtos.UpdateErrorTypeRequest;
import com.aitutor.modules.admin.dto.AdminErrorDtos.UpdateErrorTypeSkillsRequest;
import com.aitutor.modules.admin.repository.AdminErrorTypeRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpSession;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class AdminErrorTypeService {
  private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z0-9_]{2,40}$");

  private final AdminAuthService auth;
  private final AdminErrorTypeRepository repo;
  private final ObjectMapper json;

  public AdminErrorTypeService(
      AdminAuthService auth, AdminErrorTypeRepository repo, ObjectMapper json) {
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
  public List<AdminErrorType> list(HttpSession session) {
    requireAdmin(session);
    var mappingsByError = new LinkedHashMap<Long, List<MappedSkill>>();
    for (var row : repo.listMappings()) {
      long errorTypeId = ((Number) row.get("error_type_id")).longValue();
      mappingsByError
          .computeIfAbsent(errorTypeId, ignored -> new ArrayList<>())
          .add(toMappedSkill(row));
    }
    return repo.listErrorTypes().stream()
        .map(
            row -> {
              long id = ((Number) row.get("id")).longValue();
              return toErrorType(row, mappingsByError.getOrDefault(id, List.of()));
            })
        .toList();
  }

  @Transactional(readOnly = true)
  public List<AdminSkillOption> skills(HttpSession session) {
    requireAdmin(session);
    return repo.listSkills().stream()
        .map(
            row ->
                new AdminSkillOption(
                    ((Number) row.get("id")).longValue(),
                    String.valueOf(row.get("code")),
                    String.valueOf(row.get("name")),
                    (String) row.get("topic_name"),
                    String.valueOf(row.get("review_status"))))
        .toList();
  }

  @Transactional
  public AdminErrorType create(HttpSession session, CreateErrorTypeRequest request) {
    long actorId = requireAdmin(session);
    String code = request.code().trim().toUpperCase(Locale.ROOT);
    if (!CODE_PATTERN.matcher(code).matches()) {
      throw new IllegalArgumentException(
          "Mã lỗi chỉ gồm chữ in hoa, số và dấu gạch dưới (2–40 ký tự).");
    }
    String name = request.name().trim();
    if (name.isEmpty()) throw new IllegalArgumentException("Tên loại lỗi không được để trống.");
    if (repo.codeExists(code)) throw new IllegalArgumentException("Mã lỗi đã tồn tại.");
    List<Long> uniqueSkills = validateSkillIds(request.skillIds());
    long id = repo.create(code, name, normalizeDescription(request.description()));
    if (!uniqueSkills.isEmpty()) {
      repo.replaceSkills(id, uniqueSkills);
    }
    repo.audit(
        actorId,
        "ADMIN_ERROR_TYPE_CREATED",
        encode(Map.of("errorTypeId", id, "code", code, "skillCount", uniqueSkills.size())));
    return loadOne(id);
  }

  @Transactional
  public AdminErrorType update(HttpSession session, long id, UpdateErrorTypeRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findById(id, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy loại lỗi.");
    String name = request.name().trim();
    if (name.isEmpty()) throw new IllegalArgumentException("Tên loại lỗi không được để trống.");
    repo.update(id, name, normalizeDescription(request.description()));
    repo.audit(
        actorId,
        "ADMIN_ERROR_TYPE_UPDATED",
        encode(Map.of("errorTypeId", id, "code", String.valueOf(existing.get("code")))));
    return loadOne(id);
  }

  @Transactional
  public void delete(HttpSession session, long id) {
    long actorId = requireAdmin(session);
    var existing = repo.findById(id, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy loại lỗi.");
    if (repo.evidenceCount(id) > 0) {
      throw new IllegalArgumentException(
          "Không thể xóa loại lỗi đã có dữ liệu ghi nhận từ học sinh.");
    }
    repo.delete(id);
    repo.audit(
        actorId,
        "ADMIN_ERROR_TYPE_DELETED",
        encode(Map.of("errorTypeId", id, "code", String.valueOf(existing.get("code")))));
  }

  @Transactional
  public AdminErrorType replaceSkills(
      HttpSession session, long id, UpdateErrorTypeSkillsRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findById(id, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy loại lỗi.");
    List<Long> uniqueSkills = validateSkillIds(request.skillIds());
    repo.replaceSkills(id, uniqueSkills);
    repo.audit(
        actorId,
        "ADMIN_ERROR_TYPE_SKILLS_UPDATED",
        encode(
            Map.of(
                "errorTypeId", id,
                "code", String.valueOf(existing.get("code")),
                "skillIds", uniqueSkills)));
    return loadOne(id);
  }

  private AdminErrorType loadOne(long id) {
    var row = repo.findById(id, false);
    if (row == null) throw new IllegalArgumentException("Không tìm thấy loại lỗi.");
    var mapped = repo.listMappingsForErrorType(id).stream().map(this::toMappedSkill).toList();
    return toErrorType(row, mapped);
  }

  private List<Long> validateSkillIds(List<Long> rawIds) {
    if (rawIds == null || rawIds.isEmpty()) return List.of();
    var unique = new LinkedHashSet<Long>();
    for (Long id : rawIds) {
      if (id == null || id <= 0) throw new IllegalArgumentException("Danh sách kỹ năng không hợp lệ.");
      unique.add(id);
    }
    List<Long> result = List.copyOf(unique);
    if (repo.countExistingSkills(result) != result.size()) {
      throw new IllegalArgumentException("Có kỹ năng không tồn tại trong chương trình.");
    }
    return result;
  }

  private String normalizeDescription(String value) {
    if (value == null || value.isBlank()) return null;
    return value.trim();
  }

  private MappedSkill toMappedSkill(Map<String, Object> row) {
    return new MappedSkill(
        ((Number) row.get("skill_id")).longValue(),
        String.valueOf(row.get("skill_code")),
        String.valueOf(row.get("skill_name")),
        (String) row.get("topic_name"));
  }

  private AdminErrorType toErrorType(Map<String, Object> row, List<MappedSkill> skills) {
    return new AdminErrorType(
        ((Number) row.get("id")).longValue(),
        String.valueOf(row.get("code")),
        String.valueOf(row.get("name")),
        (String) row.get("description"),
        row.get("evidence_count") == null ? 0L : ((Number) row.get("evidence_count")).longValue(),
        List.copyOf(skills));
  }

  private String encode(Object metadata) {
    try {
      return json.writeValueAsString(metadata);
    } catch (JsonProcessingException error) {
      return "{}";
    }
  }
}
