package com.aitutor.modules.admin.service;

import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateLessonRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateOutcomeRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateSkillRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateSubjectRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateTopicRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CurriculumOverview;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.GradeItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.LessonItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.LessonSkillInput;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.LessonSkillLink;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.OutcomeItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.SkillItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.SubjectItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.TopicItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateLessonRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateOutcomeRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateSkillRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateSubjectRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateTopicRequest;
import com.aitutor.modules.admin.repository.AdminCurriculumRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpSession;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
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
public class AdminCurriculumService {
  private static final Pattern CODE_PATTERN_30 = Pattern.compile("^[A-Z0-9_-]{2,30}$");
  private static final Pattern CODE_PATTERN_40 = Pattern.compile("^[A-Z0-9_-]{2,40}$");
  private static final Set<String> SUBJECT_STATUSES = Set.of("ACTIVE", "INACTIVE");
  private static final Set<String> PUBLISH_STATUSES = Set.of("DRAFT", "PUBLISHED", "ARCHIVED");
  private static final Set<String> SKILL_STATUSES =
      Set.of("DRAFT", "TEACHER_REVIEWED", "APPROVED", "DEPRECATED");
  private static final Set<String> LESSON_SKILL_ROLES = Set.of("PRIMARY", "SUPPORTING");

  private final AdminAuthService auth;
  private final AdminCurriculumRepository repo;
  private final ObjectMapper json;

  public AdminCurriculumService(
      AdminAuthService auth, AdminCurriculumRepository repo, ObjectMapper json) {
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
  public CurriculumOverview overview(HttpSession session) {
    requireAdmin(session);
    var grades =
        repo.listGrades().stream()
            .map(
                row ->
                    new GradeItem(
                        longVal(row.get("id")),
                        intVal(row.get("grade_number")),
                        String.valueOf(row.get("name"))))
            .toList();

    var gradesBySubject = new HashMap<Long, List<Long>>();
    for (var link : repo.listGradeSubjects()) {
      gradesBySubject
          .computeIfAbsent(longVal(link.get("subject_id")), ignored -> new ArrayList<>())
          .add(longVal(link.get("grade_id")));
    }
    var subjects =
        repo.listSubjects().stream()
            .map(
                row -> {
                  long id = longVal(row.get("id"));
                  return new SubjectItem(
                      id,
                      String.valueOf(row.get("code")),
                      String.valueOf(row.get("name")),
                      (String) row.get("description"),
                      String.valueOf(row.get("status")),
                      List.copyOf(gradesBySubject.getOrDefault(id, List.of())));
                })
            .toList();

    var topics = repo.listTopics().stream().map(this::toTopic).toList();
    var outcomes = repo.listOutcomes().stream().map(this::toOutcome).toList();

    var outcomesBySkill = new HashMap<Long, List<Long>>();
    for (var row : repo.listOutcomeSkills()) {
      outcomesBySkill
          .computeIfAbsent(longVal(row.get("skill_id")), ignored -> new ArrayList<>())
          .add(longVal(row.get("outcome_id")));
    }
    var prereqsBySkill = new HashMap<Long, List<Long>>();
    for (var row : repo.listSkillPrerequisites()) {
      prereqsBySkill
          .computeIfAbsent(longVal(row.get("skill_id")), ignored -> new ArrayList<>())
          .add(longVal(row.get("prerequisite_skill_id")));
    }
    var skills =
        repo.listSkills().stream()
            .map(
                row -> {
                  long id = longVal(row.get("id"));
                  return toSkill(
                      row,
                      outcomesBySkill.getOrDefault(id, List.of()),
                      prereqsBySkill.getOrDefault(id, List.of()));
                })
            .toList();

    var skillsByLesson = new HashMap<Long, List<LessonSkillLink>>();
    for (var row : repo.listLessonSkills()) {
      skillsByLesson
          .computeIfAbsent(longVal(row.get("lesson_id")), ignored -> new ArrayList<>())
          .add(
              new LessonSkillLink(
                  longVal(row.get("skill_id")),
                  String.valueOf(row.get("skill_code")),
                  String.valueOf(row.get("skill_name")),
                  String.valueOf(row.get("role"))));
    }
    var lessons =
        repo.listLessons().stream()
            .map(
                row -> {
                  long id = longVal(row.get("id"));
                  return toLesson(row, skillsByLesson.getOrDefault(id, List.of()));
                })
            .toList();

    return new CurriculumOverview(grades, subjects, topics, outcomes, skills, lessons);
  }

  @Transactional
  public SubjectItem createSubject(HttpSession session, CreateSubjectRequest request) {
    long actorId = requireAdmin(session);
    String code = normalizeCode(request.code(), "Mã môn học", 30);
    String name = requireText(request.name(), "Tên môn học không được để trống.");
    if (repo.subjectCodeExists(code)) throw new IllegalArgumentException("Mã môn học đã tồn tại.");
    long id = repo.createSubject(code, name, trimOrNull(request.description()));
    List<Long> gradeIds = dedupePositiveIds(request.gradeIds());
    for (long gradeId : gradeIds) {
      if (!repo.gradeExists(gradeId)) throw new IllegalArgumentException("Khối lớp không tồn tại.");
      repo.ensureGradeSubject(gradeId, id);
    }
    repo.audit(actorId, "ADMIN_SUBJECT_CREATED", encode(Map.of("subjectId", id, "code", code)));
    return loadSubject(id);
  }

  @Transactional
  public SubjectItem updateSubject(HttpSession session, long id, UpdateSubjectRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findSubject(id);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy môn học.");
    String status = normalizeEnum(request.status(), SUBJECT_STATUSES, "Trạng thái môn học không hợp lệ.");
    String name = requireText(request.name(), "Tên môn học không được để trống.");
    repo.updateSubject(id, name, trimOrNull(request.description()), status);
    if (request.gradeIds() != null) {
      var targetGradeIds = new LinkedHashSet<>(dedupePositiveIds(request.gradeIds()));
      for (long gradeId : targetGradeIds) {
        if (!repo.gradeExists(gradeId)) throw new IllegalArgumentException("Khối lớp không tồn tại.");
        repo.ensureGradeSubject(gradeId, id);
      }
      var currentGradeIds =
          repo.listGradeSubjects().stream()
              .filter(link -> longVal(link.get("subject_id")) == id)
              .map(link -> longVal(link.get("grade_id")))
              .toList();
      for (long currentGradeId : currentGradeIds) {
        if (!targetGradeIds.contains(currentGradeId)) {
          if (repo.gradeSubjectReferenceCount(currentGradeId, id) > 0) {
            throw new IllegalArgumentException(
                "Không thể gỡ khối lớp đã có chủ đề, kỹ năng hoặc chuẩn đầu ra thuộc môn học này.");
          }
          repo.deleteGradeSubject(currentGradeId, id);
        }
      }
    }
    repo.audit(
        actorId,
        "ADMIN_SUBJECT_UPDATED",
        encode(Map.of("subjectId", id, "code", String.valueOf(existing.get("code")), "status", status)));
    return loadSubject(id);
  }

  @Transactional
  public TopicItem createTopic(HttpSession session, CreateTopicRequest request) {
    long actorId = requireAdmin(session);
    if (!repo.gradeExists(request.gradeId())) throw new IllegalArgumentException("Khối lớp không tồn tại.");
    if (repo.findSubject(request.subjectId()) == null)
      throw new IllegalArgumentException("Môn học không tồn tại.");
    String code = normalizeCode(request.code(), "Mã chủ đề", 40);
    String name = requireText(request.name(), "Tên chủ đề không được để trống.");
    String status =
        request.status() == null || request.status().isBlank()
            ? "DRAFT"
            : normalizeEnum(request.status(), PUBLISH_STATUSES, "Trạng thái chủ đề không hợp lệ.");
    if (repo.topicCodeExists(code)) throw new IllegalArgumentException("Mã chủ đề đã tồn tại.");
    repo.ensureGradeSubject(request.gradeId(), request.subjectId());
    int orderIndex = requireNonNegativeOrder(request.orderIndex(), 0);
    long id =
        repo.createTopic(
            request.gradeId(),
            request.subjectId(),
            code,
            name,
            trimOrNull(request.description()),
            orderIndex,
            status);
    repo.audit(actorId, "ADMIN_TOPIC_CREATED", encode(Map.of("topicId", id, "code", code)));
    return toTopic(repo.findTopic(id));
  }

  @Transactional
  public TopicItem updateTopic(HttpSession session, long id, UpdateTopicRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findTopic(id);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy chủ đề.");
    String name = requireText(request.name(), "Tên chủ đề không được để trống.");
    String status = normalizeEnum(request.status(), PUBLISH_STATUSES, "Trạng thái chủ đề không hợp lệ.");
    int orderIndex = requireNonNegativeOrder(request.orderIndex(), 0);
    repo.updateTopic(id, name, trimOrNull(request.description()), orderIndex, status);
    repo.audit(
        actorId,
        "ADMIN_TOPIC_UPDATED",
        encode(Map.of("topicId", id, "code", String.valueOf(existing.get("code")), "status", status)));
    return toTopic(repo.findTopic(id));
  }

  @Transactional
  public OutcomeItem createOutcome(HttpSession session, CreateOutcomeRequest request) {
    long actorId = requireAdmin(session);
    if (!repo.gradeExists(request.gradeId())) throw new IllegalArgumentException("Khối lớp không tồn tại.");
    if (repo.findSubject(request.subjectId()) == null)
      throw new IllegalArgumentException("Môn học không tồn tại.");
    String code = normalizeCode(request.code(), "Mã chuẩn đầu ra", 30);
    String description = requireText(request.description(), "Mô tả chuẩn đầu ra không được để trống.");
    if (repo.outcomeCodeExists(code)) throw new IllegalArgumentException("Mã chuẩn đầu ra đã tồn tại.");
    repo.ensureGradeSubject(request.gradeId(), request.subjectId());
    String sourceDoc =
        request.sourceDocument() == null || request.sourceDocument().isBlank()
            ? "TT32/2018"
            : request.sourceDocument().trim();
    long id =
        repo.createOutcome(
            request.gradeId(),
            request.subjectId(),
            code,
            description,
            sourceDoc,
            trimOrNull(request.sourcePage()));
    repo.audit(actorId, "ADMIN_OUTCOME_CREATED", encode(Map.of("outcomeId", id, "code", code)));
    return toOutcome(repo.findOutcome(id));
  }

  @Transactional
  public OutcomeItem updateOutcome(HttpSession session, long id, UpdateOutcomeRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findOutcome(id);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy chuẩn đầu ra.");
    String description = requireText(request.description(), "Mô tả chuẩn đầu ra không được để trống.");
    String sourceDoc =
        request.sourceDocument() == null || request.sourceDocument().isBlank()
            ? String.valueOf(existing.get("source_document"))
            : request.sourceDocument().trim();
    repo.updateOutcome(id, description, sourceDoc, trimOrNull(request.sourcePage()));
    repo.audit(
        actorId,
        "ADMIN_OUTCOME_UPDATED",
        encode(Map.of("outcomeId", id, "code", String.valueOf(existing.get("code")))));
    return toOutcome(repo.findOutcome(id));
  }

  @Transactional
  public SkillItem createSkill(HttpSession session, CreateSkillRequest request) {
    long actorId = requireAdmin(session);
    if (!repo.gradeExists(request.gradeId())) throw new IllegalArgumentException("Khối lớp không tồn tại.");
    if (repo.findSubject(request.subjectId()) == null)
      throw new IllegalArgumentException("Môn học không tồn tại.");
    String code = normalizeCode(request.code(), "Mã kỹ năng", 40);
    String name = requireText(request.name(), "Tên kỹ năng không được để trống.");
    String reviewStatus =
        request.reviewStatus() == null || request.reviewStatus().isBlank()
            ? "DRAFT"
            : normalizeEnum(request.reviewStatus(), SKILL_STATUSES, "Trạng thái duyệt kỹ năng không hợp lệ.");
    if (repo.skillCodeExists(code)) throw new IllegalArgumentException("Mã kỹ năng đã tồn tại.");
    List<Long> outcomeIds =
        validateOutcomeIdsInScope(request.outcomeIds(), request.gradeId(), request.subjectId());
    List<Long> prerequisiteIds = validateSkillIds(request.prerequisiteSkillIds());
    repo.ensureGradeSubject(request.gradeId(), request.subjectId());
    long id =
        repo.createSkill(
            request.gradeId(),
            request.subjectId(),
            code,
            name,
            trimOrNull(request.description()),
            trimOrNull(request.observableIndicator()),
            trimOrNull(request.evidenceExample()),
            reviewStatus);
    if (!outcomeIds.isEmpty()) repo.replaceOutcomeSkills(id, outcomeIds);
    if (!prerequisiteIds.isEmpty()) repo.replaceSkillPrerequisites(id, prerequisiteIds);
    repo.audit(
        actorId,
        "ADMIN_SKILL_CREATED",
        encode(Map.of("skillId", id, "code", code, "reviewStatus", reviewStatus)));
    return loadSkill(id);
  }

  @Transactional
  public SkillItem updateSkill(HttpSession session, long id, UpdateSkillRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findSkill(id);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy kỹ năng.");
    String name = requireText(request.name(), "Tên kỹ năng không được để trống.");
    String reviewStatus =
        normalizeEnum(request.reviewStatus(), SKILL_STATUSES, "Trạng thái duyệt kỹ năng không hợp lệ.");
    long gradeId = longVal(existing.get("grade_id"));
    long subjectId = longVal(existing.get("subject_id"));
    List<Long> outcomeIds = validateOutcomeIdsInScope(request.outcomeIds(), gradeId, subjectId);
    List<Long> prerequisiteIds = validateSkillIds(request.prerequisiteSkillIds());
    ensureNoPrerequisiteCycle(id, prerequisiteIds);
    repo.updateSkill(
        id,
        name,
        trimOrNull(request.description()),
        trimOrNull(request.observableIndicator()),
        trimOrNull(request.evidenceExample()),
        reviewStatus);
    if (request.outcomeIds() != null) repo.replaceOutcomeSkills(id, outcomeIds);
    if (request.prerequisiteSkillIds() != null) repo.replaceSkillPrerequisites(id, prerequisiteIds);
    repo.audit(
        actorId,
        "ADMIN_SKILL_UPDATED",
        encode(
            Map.of(
                "skillId", id,
                "code", String.valueOf(existing.get("code")),
                "reviewStatus", reviewStatus)));
    return loadSkill(id);
  }

  @Transactional
  public LessonItem createLesson(HttpSession session, CreateLessonRequest request) {
    long actorId = requireAdmin(session);
    var topic = repo.findTopic(request.topicId());
    if (topic == null) throw new IllegalArgumentException("Chủ đề không tồn tại.");
    String code = normalizeCode(request.code(), "Mã bài học", 40);
    String title = requireText(request.title(), "Tiêu đề bài học không được để trống.");
    String status =
        request.status() == null || request.status().isBlank()
            ? "DRAFT"
            : normalizeEnum(request.status(), PUBLISH_STATUSES, "Trạng thái bài học không hợp lệ.");
    if (repo.lessonCodeExists(code)) throw new IllegalArgumentException("Mã bài học đã tồn tại.");
    long topicGradeId = longVal(topic.get("grade_id"));
    long topicSubjectId = longVal(topic.get("subject_id"));
    Map<Long, String> skillRoles =
        validateLessonSkillsInScope(request.skills(), topicGradeId, topicSubjectId);
    int orderIndex = requireNonNegativeOrder(request.orderIndex(), 0);
    long id =
        repo.createLesson(
            request.topicId(), code, title, trimOrNull(request.description()), orderIndex, status);
    if (!skillRoles.isEmpty()) repo.replaceLessonSkills(id, skillRoles);
    repo.audit(actorId, "ADMIN_LESSON_CREATED", encode(Map.of("lessonId", id, "code", code)));
    return loadLesson(id);
  }

  @Transactional
  public LessonItem updateLesson(HttpSession session, long id, UpdateLessonRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findLesson(id);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy bài học.");
    var targetTopic = repo.findTopic(request.topicId());
    if (targetTopic == null) throw new IllegalArgumentException("Chủ đề không tồn tại.");
    long currentTopicId = longVal(existing.get("topic_id"));
    long targetGradeId = longVal(targetTopic.get("grade_id"));
    long targetSubjectId = longVal(targetTopic.get("subject_id"));
    if (request.topicId() != currentTopicId) {
      long currentGradeId = longVal(existing.get("grade_id"));
      long currentSubjectId = longVal(existing.get("subject_id"));
      if (targetGradeId != currentGradeId || targetSubjectId != currentSubjectId) {
        throw new IllegalArgumentException(
            "Không thể chuyển bài học sang chủ đề thuộc khối lớp hoặc môn học khác.");
      }
      if (repo.lessonHasHistoricalData(id)) {
        throw new IllegalArgumentException(
            "Không thể đổi chủ đề của bài học đã có dữ liệu học tập hoặc bộ đề đánh giá.");
      }
    }
    String title = requireText(request.title(), "Tiêu đề bài học không được để trống.");
    String status = normalizeEnum(request.status(), PUBLISH_STATUSES, "Trạng thái bài học không hợp lệ.");
    int orderIndex = requireNonNegativeOrder(request.orderIndex(), 0);
    if (request.skills() != null) {
      Map<Long, String> skillRoles =
          validateLessonSkillsInScope(request.skills(), targetGradeId, targetSubjectId);
      for (long lockedSkillId : repo.lockedLessonSkillIds(id)) {
        if (!skillRoles.containsKey(lockedSkillId)) {
          throw new IllegalArgumentException(
              "Không thể gỡ kỹ năng đang được gắn với bộ đề đánh giá của bài học.");
        }
      }
      repo.replaceLessonSkills(id, skillRoles);
    }
    boolean bumpVersion = "PUBLISHED".equals(existing.get("status"));
    repo.updateLesson(
        id, request.topicId(), title, trimOrNull(request.description()), orderIndex, status, bumpVersion);
    repo.audit(
        actorId,
        "ADMIN_LESSON_UPDATED",
        encode(Map.of("lessonId", id, "code", String.valueOf(existing.get("code")), "status", status)));
    return loadLesson(id);
  }

  private void ensureNoPrerequisiteCycle(long skillId, List<Long> nextPrerequisites) {
    if (nextPrerequisites.contains(skillId)) {
      throw new IllegalArgumentException("Kỹ năng không thể là kỹ năng tiên quyết của chính nó.");
    }
    if (nextPrerequisites.isEmpty()) return;
    var graph = new HashMap<Long, List<Long>>();
    for (var row : repo.listSkillPrerequisites()) {
      long s = longVal(row.get("skill_id"));
      long p = longVal(row.get("prerequisite_skill_id"));
      if (s == skillId) continue;
      graph.computeIfAbsent(s, ignored -> new ArrayList<>()).add(p);
    }
    graph.put(skillId, nextPrerequisites);
    var visited = new HashSet<Long>();
    var queue = new ArrayDeque<>(nextPrerequisites);
    while (!queue.isEmpty()) {
      long current = queue.poll();
      if (current == skillId) {
        throw new IllegalArgumentException(
            "Phát hiện vòng lặp trong quan hệ kỹ năng tiên quyết.");
      }
      if (visited.add(current)) {
        queue.addAll(graph.getOrDefault(current, List.of()));
      }
    }
  }

  private Map<Long, String> validateLessonSkillsInScope(
      List<LessonSkillInput> inputs, long gradeId, long subjectId) {
    var result = new LinkedHashMap<Long, String>();
    if (inputs == null || inputs.isEmpty()) return result;
    for (var item : inputs) {
      if (item.skillId() == null || item.skillId() <= 0) {
        throw new IllegalArgumentException("Kỹ năng gắn với bài học không hợp lệ.");
      }
      String role =
          item.role() == null || item.role().isBlank()
              ? "PRIMARY"
              : normalizeEnum(item.role(), LESSON_SKILL_ROLES, "Vai trò kỹ năng phải là PRIMARY hoặc SUPPORTING.");
      result.put(item.skillId(), role);
    }
    var ids = List.copyOf(result.keySet());
    if (repo.countExistingSkillsInScope(ids, gradeId, subjectId) != ids.size()) {
      throw new IllegalArgumentException(
          "Kỹ năng gắn với bài học phải tồn tại và thuộc cùng khối lớp, môn học của chủ đề.");
    }
    return result;
  }

  private List<Long> validateOutcomeIdsInScope(List<Long> raw, long gradeId, long subjectId) {
    List<Long> ids = dedupePositiveIds(raw);
    if (!ids.isEmpty() && repo.countExistingOutcomesInScope(ids, gradeId, subjectId) != ids.size()) {
      throw new IllegalArgumentException(
          "Chuẩn đầu ra liên kết phải tồn tại và thuộc cùng khối lớp, môn học với kỹ năng.");
    }
    return ids;
  }

  private List<Long> validateSkillIds(List<Long> raw) {
    List<Long> ids = dedupePositiveIds(raw);
    if (!ids.isEmpty() && repo.countExistingSkills(ids) != ids.size()) {
      throw new IllegalArgumentException("Có kỹ năng tiên quyết không tồn tại.");
    }
    return ids;
  }

  private SubjectItem loadSubject(long id) {
    var row = repo.findSubject(id);
    if (row == null) throw new IllegalArgumentException("Không tìm thấy môn học.");
    var gradeIds =
        repo.listGradeSubjects().stream()
            .filter(link -> longVal(link.get("subject_id")) == id)
            .map(link -> longVal(link.get("grade_id")))
            .toList();
    return new SubjectItem(
        id,
        String.valueOf(row.get("code")),
        String.valueOf(row.get("name")),
        (String) row.get("description"),
        String.valueOf(row.get("status")),
        gradeIds);
  }

  private SkillItem loadSkill(long id) {
    var row = repo.findSkill(id);
    if (row == null) throw new IllegalArgumentException("Không tìm thấy kỹ năng.");
    var outcomeIds =
        repo.listOutcomeSkills().stream()
            .filter(link -> longVal(link.get("skill_id")) == id)
            .map(link -> longVal(link.get("outcome_id")))
            .toList();
    var prereqs =
        repo.listSkillPrerequisites().stream()
            .filter(link -> longVal(link.get("skill_id")) == id)
            .map(link -> longVal(link.get("prerequisite_skill_id")))
            .toList();
    return toSkill(row, outcomeIds, prereqs);
  }

  private LessonItem loadLesson(long id) {
    var row = repo.findLesson(id);
    if (row == null) throw new IllegalArgumentException("Không tìm thấy bài học.");
    var skills =
        repo.listLessonSkills().stream()
            .filter(link -> longVal(link.get("lesson_id")) == id)
            .map(
                link ->
                    new LessonSkillLink(
                        longVal(link.get("skill_id")),
                        String.valueOf(link.get("skill_code")),
                        String.valueOf(link.get("skill_name")),
                        String.valueOf(link.get("role"))))
            .toList();
    return toLesson(row, skills);
  }

  private TopicItem toTopic(Map<String, Object> row) {
    return new TopicItem(
        longVal(row.get("id")),
        longVal(row.get("grade_id")),
        String.valueOf(row.get("grade_name")),
        longVal(row.get("subject_id")),
        String.valueOf(row.get("subject_code")),
        String.valueOf(row.get("subject_name")),
        String.valueOf(row.get("code")),
        String.valueOf(row.get("name")),
        (String) row.get("description"),
        intVal(row.get("order_index")),
        String.valueOf(row.get("status")));
  }

  private OutcomeItem toOutcome(Map<String, Object> row) {
    return new OutcomeItem(
        longVal(row.get("id")),
        longVal(row.get("grade_id")),
        longVal(row.get("subject_id")),
        String.valueOf(row.get("code")),
        String.valueOf(row.get("description")),
        String.valueOf(row.get("source_document")),
        (String) row.get("source_page"));
  }

  private SkillItem toSkill(
      Map<String, Object> row, List<Long> outcomeIds, List<Long> prerequisiteSkillIds) {
    return new SkillItem(
        longVal(row.get("id")),
        longVal(row.get("grade_id")),
        longVal(row.get("subject_id")),
        String.valueOf(row.get("code")),
        String.valueOf(row.get("name")),
        (String) row.get("description"),
        (String) row.get("observable_indicator"),
        (String) row.get("evidence_example"),
        String.valueOf(row.get("review_status")),
        List.copyOf(outcomeIds),
        List.copyOf(prerequisiteSkillIds));
  }

  private LessonItem toLesson(Map<String, Object> row, List<LessonSkillLink> skills) {
    return new LessonItem(
        longVal(row.get("id")),
        longVal(row.get("topic_id")),
        String.valueOf(row.get("topic_code")),
        String.valueOf(row.get("topic_name")),
        String.valueOf(row.get("code")),
        String.valueOf(row.get("title")),
        (String) row.get("description"),
        intVal(row.get("order_index")),
        String.valueOf(row.get("status")),
        intVal(row.get("version")),
        List.copyOf(skills));
  }

  private String normalizeCode(String raw, String label, int maxLen) {
    String code = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
    Pattern pattern = maxLen <= 30 ? CODE_PATTERN_30 : CODE_PATTERN_40;
    if (!pattern.matcher(code).matches()) {
      throw new IllegalArgumentException(
          label + " chỉ gồm chữ in hoa, số, dấu gạch ngang hoặc gạch dưới (2–" + maxLen + " ký tự).");
    }
    return code;
  }

  private int requireNonNegativeOrder(Integer raw, int defaultValue) {
    int value = raw == null ? defaultValue : raw;
    if (value < 0) throw new IllegalArgumentException("Thứ tự hiển thị không được âm.");
    return value;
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

  private int intVal(Object value) {
    return value == null ? 0 : ((Number) value).intValue();
  }

  private String encode(Object value) {
    try {
      return json.writeValueAsString(value);
    } catch (JsonProcessingException error) {
      return "{}";
    }
  }
}
