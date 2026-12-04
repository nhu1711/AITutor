package com.aitutor.modules.admin.service;

import com.aitutor.modules.admin.dto.AdminExerciseDtos.AdminExerciseItem;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.CloneExerciseRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.CreateDraftVersionRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.CreateExerciseRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ExerciseHintItem;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ExerciseLessonLink;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ExerciseLessonOption;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ExerciseReferences;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ExerciseSkillLink;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ExerciseSkillOption;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ExerciseVersionItem;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.HintInput;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.UpdateDraftExerciseRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ValidationResult;
import com.aitutor.modules.admin.repository.AdminExerciseRepository;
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
public class AdminExerciseService {
  private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z0-9_-]{2,50}$");
  private static final Set<String> DIFFICULTIES = Set.of("EASY", "MEDIUM", "HARD");
  private static final Set<String> HINT_TYPES =
      Set.of("TEXT", "AUDIO", "VISUAL", "ACTION", "MULTIMODAL");
  public static final String PUBLISHER_BLOCKED_REASON =
      "Chức năng xuất bản phiên bản bài tập (publish_exercise_version) đang bị khóa vì backend "
          + "chưa được cấu hình DB role/datasource publisher riêng theo bất biến V11. "
          + "Trạng thái xuất bản chỉ hiển thị ở chế độ chỉ đọc.";

  private final AdminAuthService auth;
  private final AdminExerciseRepository repo;
  private final AdminExerciseValidator validator;
  private final ObjectMapper json;

  public AdminExerciseService(
      AdminAuthService auth,
      AdminExerciseRepository repo,
      AdminExerciseValidator validator,
      ObjectMapper json) {
    this.auth = auth;
    this.repo = repo;
    this.validator = validator;
    this.json = json;
  }

  private long requireAdmin(HttpSession session) {
    long actorId = auth.mfaUser(session);
    if (!repo.activeAdmin(actorId)) throw new AuthenticationRequiredException();
    return actorId;
  }

  @Transactional(readOnly = true)
  public List<AdminExerciseItem> list(HttpSession session) {
    requireAdmin(session);
    var hintsByVersion = new HashMap<Long, List<ExerciseHintItem>>();
    for (var row : repo.listHints()) {
      hintsByVersion
          .computeIfAbsent(longVal(row.get("exercise_version_id")), ignored -> new ArrayList<>())
          .add(toHint(row));
    }
    var versionsByExercise = new HashMap<Long, List<ExerciseVersionItem>>();
    for (var row : repo.listVersions()) {
      long versionId = longVal(row.get("id"));
      versionsByExercise
          .computeIfAbsent(longVal(row.get("exercise_id")), ignored -> new ArrayList<>())
          .add(toVersion(row, hintsByVersion.getOrDefault(versionId, List.of())));
    }
    var skillsByExercise = new HashMap<Long, List<ExerciseSkillLink>>();
    for (var row : repo.listSkillLinks()) {
      skillsByExercise
          .computeIfAbsent(longVal(row.get("exercise_id")), ignored -> new ArrayList<>())
          .add(toSkillLink(row));
    }
    var lessonsByExercise = new HashMap<Long, List<ExerciseLessonLink>>();
    for (var row : repo.listLessonLinks()) {
      lessonsByExercise
          .computeIfAbsent(longVal(row.get("exercise_id")), ignored -> new ArrayList<>())
          .add(toLessonLink(row));
    }
    return repo.listExercises().stream()
        .map(
            row -> {
              long id = longVal(row.get("id"));
              return toExercise(
                  row,
                  skillsByExercise.getOrDefault(id, List.of()),
                  lessonsByExercise.getOrDefault(id, List.of()),
                  versionsByExercise.getOrDefault(id, List.of()));
            })
        .toList();
  }

  @Transactional(readOnly = true)
  public ExerciseReferences references(HttpSession session) {
    requireAdmin(session);
    var skills =
        repo.listAllSkills().stream()
            .map(
                row ->
                    new ExerciseSkillOption(
                        longVal(row.get("id")),
                        String.valueOf(row.get("code")),
                        String.valueOf(row.get("name"))))
            .toList();
    var lessons =
        repo.listAllLessons().stream()
            .map(
                row ->
                    new ExerciseLessonOption(
                        longVal(row.get("id")),
                        String.valueOf(row.get("code")),
                        String.valueOf(row.get("title")),
                        (String) row.get("topic_name")))
            .toList();
    return new ExerciseReferences(
        skills,
        lessons,
        AdminExerciseValidator.AUTHORABLE_TYPES,
        false,
        PUBLISHER_BLOCKED_REASON);
  }

  @Transactional
  public AdminExerciseItem create(HttpSession session, CreateExerciseRequest request) {
    long actorId = requireAdmin(session);
    String code = normalizeCode(request.code());
    if (repo.codeExists(code)) throw new IllegalArgumentException("Mã bài tập đã tồn tại.");
    String title = requireText(request.title(), "Tiêu đề bài tập không được để trống.");
    String interactionType = normalizeInteractionType(request.interactionType());
    String dbExerciseType = validator.mapToDatabaseExerciseType(interactionType);
    String difficulty =
        normalizeEnum(request.difficulty(), DIFFICULTIES, "Độ khó bài tập không hợp lệ.");
    String instructionAudioText = trimOrNull(request.instructionAudioText());

    Map<String, Object> questionData =
        prepareQuestionData(request.questionData(), code, title, interactionType, difficulty);
    Map<String, Object> answerKey = copyMap(request.answerKey());
    assertValidContent(interactionType, questionData, answerKey);
    List<Map<String, Object>> normalizedHints = normalizeHints(request.hints());
    List<Long> skillIds = validateSkillIds(request.skillIds());
    List<Long> lessonIds = validateLessonIds(request.lessonIds());

    long exerciseId =
        repo.createDraftExercise(code, title, dbExerciseType, difficulty, instructionAudioText);
    Map<String, Object> gradingRule =
        Map.of("mode", "EXACT", "interactionType", interactionType);
    long versionId =
        repo.createExerciseVersion(
            exerciseId, 1, encode(questionData), encode(answerKey), encode(gradingRule));
    if (!normalizedHints.isEmpty()) repo.replaceHints(versionId, normalizedHints);
    if (!skillIds.isEmpty()) repo.replaceSkills(exerciseId, skillIds);
    if (!lessonIds.isEmpty()) repo.replaceLessons(exerciseId, lessonIds);

    repo.audit(
        actorId,
        "ADMIN_EXERCISE_CREATED",
        encode(
            Map.of(
                "exerciseId", exerciseId,
                "code", code,
                "interactionType", interactionType,
                "versionId", versionId)));
    return loadOne(exerciseId);
  }

  @Transactional
  public AdminExerciseItem updateDraft(
      HttpSession session, long id, UpdateDraftExerciseRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findExercise(id, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy bài tập.");

    var versions = loadVersionsForExercise(id);
    String lockReason = computeLockReason(String.valueOf(existing.get("status")), versions);
    if (lockReason != null) throw new IllegalArgumentException(lockReason);

    String title = requireText(request.title(), "Tiêu đề bài tập không được để trống.");
    String difficulty =
        normalizeEnum(request.difficulty(), DIFFICULTIES, "Độ khó bài tập không hợp lệ.");
    String instructionAudioText = trimOrNull(request.instructionAudioText());
    List<Long> skillIds =
        request.skillIds() == null ? null : validateSkillIds(request.skillIds());
    List<Long> lessonIds =
        request.lessonIds() == null ? null : validateLessonIds(request.lessonIds());

    String code = String.valueOf(existing.get("code"));
    String interactionType =
        resolveInteractionType(String.valueOf(existing.get("exercise_type")), versions);

    boolean updatingContent =
        request.questionData() != null || request.answerKey() != null || request.hints() != null;
    Long updatedVersionId = null;
    if (updatingContent) {
      if (versions.isEmpty()) {
        throw new IllegalArgumentException("Bài tập chưa có phiên bản nháp để cập nhật.");
      }
      var latest = versions.get(0);
      if (latest.published() || latest.attemptCount() > 0 || latest.assessmentSetCount() > 0) {
        throw new IllegalArgumentException(
            "Phiên bản mới nhất đã xuất bản hoặc đã có dữ liệu sử dụng, không thể sửa tại chỗ.");
      }
      Map<String, Object> qSource =
          request.questionData() != null ? request.questionData() : latest.questionData();
      Map<String, Object> aSource =
          request.answerKey() != null ? request.answerKey() : latest.answerKey();
      Map<String, Object> questionData =
          prepareQuestionData(qSource, code, title, interactionType, difficulty);
      Map<String, Object> answerKey = copyMap(aSource);
      assertValidContent(interactionType, questionData, answerKey);
      List<Map<String, Object>> normalizedHints =
          request.hints() == null ? null : normalizeHints(request.hints());

      Map<String, Object> gradingRule =
          Map.of("mode", "EXACT", "interactionType", interactionType);
      repo.updateDraftVersion(
          latest.id(), encode(questionData), encode(answerKey), encode(gradingRule));
      if (normalizedHints != null) repo.replaceHints(latest.id(), normalizedHints);
      updatedVersionId = latest.id();
    }

    repo.updateDraftExerciseMetadata(id, title, difficulty, instructionAudioText);
    if (skillIds != null) repo.replaceSkills(id, skillIds);
    if (lessonIds != null) repo.replaceLessons(id, lessonIds);

    var meta = new LinkedHashMap<String, Object>();
    meta.put("exerciseId", id);
    meta.put("code", code);
    if (updatedVersionId != null) meta.put("versionId", updatedVersionId);
    repo.audit(actorId, "ADMIN_EXERCISE_DRAFT_UPDATED", encode(meta));
    return loadOne(id);
  }

  @Transactional
  public AdminExerciseItem createDraftVersion(
      HttpSession session, long id, CreateDraftVersionRequest request) {
    long actorId = requireAdmin(session);
    var existing = repo.findExercise(id, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy bài tập.");

    String status = String.valueOf(existing.get("status"));
    if (!"DRAFT".equals(status)) {
      throw new IllegalArgumentException(
          "Chỉ được tạo thêm phiên bản nháp trên bài tập trạng thái DRAFT. "
              + "Với bài tập đã phê duyệt hoặc lưu trữ, hãy nhân bản sang bài tập nháp mới.");
    }

    var versions = loadVersionsForExercise(id);
    String code = String.valueOf(existing.get("code"));
    String title = String.valueOf(existing.get("title"));
    String difficulty = String.valueOf(existing.get("difficulty"));
    String interactionType =
        resolveInteractionType(String.valueOf(existing.get("exercise_type")), versions);

    Map<String, Object> questionData =
        prepareQuestionData(request.questionData(), code, title, interactionType, difficulty);
    Map<String, Object> answerKey = copyMap(request.answerKey());
    assertValidContent(interactionType, questionData, answerKey);
    List<Map<String, Object>> normalizedHints = normalizeHints(request.hints());

    int nextVersion = repo.nextVersionNumber(id);
    Map<String, Object> gradingRule =
        Map.of("mode", "EXACT", "interactionType", interactionType);
    long versionId =
        repo.createExerciseVersion(
            id, nextVersion, encode(questionData), encode(answerKey), encode(gradingRule));
    if (!normalizedHints.isEmpty()) repo.replaceHints(versionId, normalizedHints);

    repo.audit(
        actorId,
        "ADMIN_EXERCISE_VERSION_CREATED",
        encode(
            Map.of(
                "exerciseId", id,
                "code", code,
                "versionId", versionId,
                "versionNumber", nextVersion)));
    return loadOne(id);
  }

  @Transactional
  public ValidationResult validateVersion(HttpSession session, long id, long versionId) {
    long actorId = requireAdmin(session);
    var exercise = repo.findExercise(id, false);
    if (exercise == null) throw new IllegalArgumentException("Không tìm thấy bài tập.");
    var version = repo.findVersion(id, versionId);
    if (version == null) throw new IllegalArgumentException("Không tìm thấy phiên bản bài tập.");

    Map<String, Object> questionData = parseMap((String) version.get("question_json"));
    Map<String, Object> answerKey = parseMap((String) version.get("answer_json"));
    String interactionType =
        resolveInteractionTypeFromQuestion(
            String.valueOf(exercise.get("exercise_type")), questionData);
    List<String> errors = validator.validate(interactionType, questionData, answerKey);

    repo.audit(
        actorId,
        "ADMIN_EXERCISE_VERSION_VALIDATED",
        encode(
            Map.of(
                "exerciseId", id,
                "versionId", versionId,
                "valid", errors.isEmpty(),
                "errorCount", errors.size())));
    return new ValidationResult(errors.isEmpty(), List.copyOf(errors));
  }

  @Transactional
  public AdminExerciseItem cloneToDraft(
      HttpSession session, long sourceId, CloneExerciseRequest request) {
    long actorId = requireAdmin(session);
    var source = repo.findExercise(sourceId, false);
    if (source == null) throw new IllegalArgumentException("Không tìm thấy bài tập nguồn.");

    String newCode = normalizeCode(request.newCode());
    if (repo.codeExists(newCode)) throw new IllegalArgumentException("Mã bài tập mới đã tồn tại.");
    String sourceTitle = String.valueOf(source.get("title"));
    String newTitle = trimOrNull(request.newTitle());
    if (newTitle == null) {
      String suffix = " (Bản sao)";
      int maxBase = 200 - suffix.length();
      newTitle =
          (sourceTitle.length() > maxBase ? sourceTitle.substring(0, maxBase) : sourceTitle)
              + suffix;
    }

    var sourceVersions = loadVersionsForExercise(sourceId);
    if (sourceVersions.isEmpty()) {
      throw new IllegalArgumentException("Bài tập nguồn chưa có phiên bản nội dung để nhân bản.");
    }
    var latest = sourceVersions.get(0);
    String exerciseType = String.valueOf(source.get("exercise_type"));
    String difficulty = String.valueOf(source.get("difficulty"));
    String audioText = (String) source.get("instruction_audio_text");
    String interactionType = resolveInteractionType(exerciseType, sourceVersions);

    Map<String, Object> clonedQuestion = copyMap(latest.questionData());
    clonedQuestion.put("code", newCode);
    clonedQuestion.put("title", newTitle);
    clonedQuestion.put("type", interactionType);
    clonedQuestion.put("difficulty", difficulty);
    clonedQuestion.remove("id");
    clonedQuestion.remove("versionId");

    long newExerciseId =
        repo.createDraftExercise(newCode, newTitle, exerciseType, difficulty, audioText);
    long newVersionId =
        repo.createExerciseVersion(
            newExerciseId,
            1,
            encode(clonedQuestion),
            encode(latest.answerKey()),
            encode(latest.gradingRule()));

    if (!latest.hints().isEmpty()) {
      var copiedHints = new ArrayList<Map<String, Object>>();
      for (var hint : latest.hints()) {
        copiedHints.add(
            Map.of(
                "level", hint.level(),
                "hintType", hint.hintType(),
                "contentJson", encode(Map.of("text", hint.text() == null ? "" : hint.text()))));
      }
      repo.replaceHints(newVersionId, copiedHints);
    }

    List<Long> skillIds =
        repo.listSkillLinks().stream()
            .filter(row -> longVal(row.get("exercise_id")) == sourceId)
            .map(row -> longVal(row.get("skill_id")))
            .toList();
    if (!skillIds.isEmpty()) repo.replaceSkills(newExerciseId, skillIds);

    List<Long> lessonIds =
        repo.listLessonLinks().stream()
            .filter(row -> longVal(row.get("exercise_id")) == sourceId)
            .map(row -> longVal(row.get("lesson_id")))
            .toList();
    if (!lessonIds.isEmpty()) repo.replaceLessons(newExerciseId, lessonIds);

    repo.audit(
        actorId,
        "ADMIN_EXERCISE_CLONED",
        encode(
            Map.of(
                "sourceExerciseId", sourceId,
                "sourceCode", String.valueOf(source.get("code")),
                "newExerciseId", newExerciseId,
                "newCode", newCode)));
    return loadOne(newExerciseId);
  }

  @Transactional
  public AdminExerciseItem archive(HttpSession session, long id) {
    long actorId = requireAdmin(session);
    var existing = repo.findExercise(id, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy bài tập.");

    String status = String.valueOf(existing.get("status"));
    if ("ARCHIVED".equals(status)) return loadOne(id);
    if (!"DRAFT".equals(status)) {
      throw new IllegalArgumentException(
          "Không thể lưu trữ trực tiếp bài tập đã phê duyệt (APPROVED). "
              + "Chỉ hỗ trợ lưu trữ bài tập bản nháp chưa phát hành.");
    }

    var versions = loadVersionsForExercise(id);
    boolean hasPublished = versions.stream().anyMatch(ExerciseVersionItem::published);
    boolean hasUsage =
        versions.stream().anyMatch(v -> v.attemptCount() > 0 || v.assessmentSetCount() > 0);
    if (hasPublished || hasUsage || repo.assignmentReferenceCount(id) > 0) {
      throw new IllegalArgumentException(
          "Không thể lưu trữ bài tập đã xuất bản hoặc đang được tham chiếu trong bài giao/bộ đề.");
    }

    repo.archiveExercise(id);
    repo.audit(
        actorId,
        "ADMIN_EXERCISE_ARCHIVED",
        encode(Map.of("exerciseId", id, "code", String.valueOf(existing.get("code")))));
    return loadOne(id);
  }

  private AdminExerciseItem loadOne(long id) {
    var row = repo.findExercise(id, false);
    if (row == null) throw new IllegalArgumentException("Không tìm thấy bài tập.");
    var versions = loadVersionsForExercise(id);
    var skills =
        repo.listSkillLinks().stream()
            .filter(link -> longVal(link.get("exercise_id")) == id)
            .map(this::toSkillLink)
            .toList();
    var lessons =
        repo.listLessonLinks().stream()
            .filter(link -> longVal(link.get("exercise_id")) == id)
            .map(this::toLessonLink)
            .toList();
    return toExercise(row, skills, lessons, versions);
  }

  private List<ExerciseVersionItem> loadVersionsForExercise(long exerciseId) {
    var hintsByVersion = new HashMap<Long, List<ExerciseHintItem>>();
    for (var row : repo.listHintsForExercise(exerciseId)) {
      hintsByVersion
          .computeIfAbsent(longVal(row.get("exercise_version_id")), ignored -> new ArrayList<>())
          .add(toHint(row));
    }
    return repo.listVersionsForExercise(exerciseId).stream()
        .map(
            row ->
                toVersion(
                    row, hintsByVersion.getOrDefault(longVal(row.get("id")), List.of())))
        .toList();
  }

  private AdminExerciseItem toExercise(
      Map<String, Object> row,
      List<ExerciseSkillLink> skills,
      List<ExerciseLessonLink> lessons,
      List<ExerciseVersionItem> versions) {
    String exerciseType = String.valueOf(row.get("exercise_type"));
    String status = String.valueOf(row.get("status"));
    String interactionType = resolveInteractionType(exerciseType, versions);
    String lockReason = computeLockReason(status, versions);
    int latestVersionNumber =
        versions.stream().mapToInt(ExerciseVersionItem::versionNumber).max().orElse(0);
    boolean hasPublished = versions.stream().anyMatch(ExerciseVersionItem::published);
    long totalAttempts = versions.stream().mapToLong(ExerciseVersionItem::attemptCount).sum();

    return new AdminExerciseItem(
        longVal(row.get("id")),
        String.valueOf(row.get("code")),
        String.valueOf(row.get("title")),
        exerciseType,
        interactionType,
        String.valueOf(row.get("difficulty")),
        status,
        String.valueOf(row.get("origin")),
        (String) row.get("instruction_audio_text"),
        instant(row.get("created_at")),
        lockReason != null,
        lockReason,
        latestVersionNumber,
        hasPublished,
        totalAttempts,
        List.copyOf(skills),
        List.copyOf(lessons),
        List.copyOf(versions));
  }

  private String computeLockReason(String status, List<ExerciseVersionItem> versions) {
    boolean hasPublished = versions.stream().anyMatch(ExerciseVersionItem::published);
    if ("APPROVED".equals(status) || hasPublished) {
      return "Bài tập đã phê duyệt/xuất bản không được sửa tại chỗ để bảo toàn lịch sử luyện tập "
          + "và đánh giá. Hãy nhân bản sang bài tập bản nháp mới.";
    }
    if ("ARCHIVED".equals(status)) {
      return "Bài tập đã lưu trữ ở chế độ chỉ đọc. Hãy nhân bản sang bài tập bản nháp mới nếu cần chỉnh sửa.";
    }
    boolean hasUsage =
        versions.stream().anyMatch(v -> v.attemptCount() > 0 || v.assessmentSetCount() > 0);
    if (hasUsage) {
      return "Bài tập đã có lượt làm hoặc đã gắn vào bộ đề đánh giá nên không thể sửa tại chỗ. "
          + "Hãy nhân bản sang bài tập bản nháp mới.";
    }
    return null;
  }

  private ExerciseVersionItem toVersion(
      Map<String, Object> row, List<ExerciseHintItem> hints) {
    return new ExerciseVersionItem(
        longVal(row.get("id")),
        ((Number) row.get("version_number")).intValue(),
        parseMap((String) row.get("question_json")),
        parseMap((String) row.get("answer_json")),
        parseMap((String) row.get("grading_json")),
        instant(row.get("created_at")),
        Boolean.TRUE.equals(row.get("published")),
        Boolean.TRUE.equals(row.get("current_publication")),
        instant(row.get("published_at")),
        longVal(row.get("attempt_count")),
        longVal(row.get("set_count")),
        List.copyOf(hints));
  }

  private ExerciseHintItem toHint(Map<String, Object> row) {
    Map<String, Object> content = parseMap((String) row.get("content_json"));
    String text = content.get("text") == null ? "" : String.valueOf(content.get("text"));
    return new ExerciseHintItem(
        longVal(row.get("id")),
        ((Number) row.get("level")).intValue(),
        String.valueOf(row.get("hint_type")),
        text,
        String.valueOf(row.get("source")),
        String.valueOf(row.get("status")));
  }

  private ExerciseSkillLink toSkillLink(Map<String, Object> row) {
    BigDecimal weight =
        row.get("weight") instanceof BigDecimal bd
            ? bd
            : row.get("weight") instanceof Number n
                ? new BigDecimal(n.toString())
                : BigDecimal.ONE;
    return new ExerciseSkillLink(
        longVal(row.get("skill_id")),
        String.valueOf(row.get("skill_code")),
        String.valueOf(row.get("skill_name")),
        weight);
  }

  private ExerciseLessonLink toLessonLink(Map<String, Object> row) {
    return new ExerciseLessonLink(
        longVal(row.get("lesson_id")),
        String.valueOf(row.get("lesson_code")),
        String.valueOf(row.get("lesson_title")),
        (String) row.get("topic_name"),
        row.get("order_index") instanceof Number n ? n.intValue() : 0);
  }

  private String resolveInteractionType(
      String dbExerciseType, List<ExerciseVersionItem> versions) {
    if (!versions.isEmpty()) {
      return resolveInteractionTypeFromQuestion(dbExerciseType, versions.get(0).questionData());
    }
    return "GROUP_SPLIT".equals(dbExerciseType) ? "PLACE_VALUE" : dbExerciseType;
  }

  private String resolveInteractionTypeFromQuestion(
      String dbExerciseType, Map<String, Object> questionData) {
    if (questionData != null && questionData.get("type") instanceof String raw && !raw.isBlank()) {
      return raw.trim().toUpperCase(Locale.ROOT);
    }
    return "GROUP_SPLIT".equals(dbExerciseType) ? "PLACE_VALUE" : dbExerciseType;
  }

  private Map<String, Object> prepareQuestionData(
      Map<String, Object> raw,
      String code,
      String title,
      String interactionType,
      String difficulty) {
    Map<String, Object> copy = copyMap(raw);
    copy.put("code", code);
    copy.put("title", title);
    copy.put("type", interactionType);
    copy.put("difficulty", difficulty);
    return copy;
  }

  private void assertValidContent(
      String interactionType, Map<String, Object> questionData, Map<String, Object> answerKey) {
    List<String> errors = validator.validate(interactionType, questionData, answerKey);
    if (!errors.isEmpty()) {
      throw new IllegalArgumentException(String.join(" ", errors));
    }
  }

  private List<Map<String, Object>> normalizeHints(List<HintInput> hints) {
    if (hints == null || hints.isEmpty()) return List.of();
    var seenLevels = new HashSet<Integer>();
    var out = new ArrayList<Map<String, Object>>();
    for (var hint : hints) {
      if (hint.level() < 1 || hint.level() > 5) {
        throw new IllegalArgumentException("Cấp độ gợi ý phải nằm trong khoảng 1 đến 5.");
      }
      if (!seenLevels.add(hint.level())) {
        throw new IllegalArgumentException("Mỗi phiên bản chỉ được có 1 gợi ý cho cấp độ " + hint.level() + ".");
      }
      String hintType =
          hint.hintType() == null || hint.hintType().isBlank()
              ? "TEXT"
              : normalizeEnum(hint.hintType(), HINT_TYPES, "Loại gợi ý không hợp lệ.");
      String text = requireText(hint.text(), "Nội dung gợi ý không được để trống.");
      out.add(
          Map.of(
              "level", hint.level(),
              "hintType", hintType,
              "contentJson", encode(Map.of("text", text))));
    }
    return out;
  }

  private List<Long> validateSkillIds(List<Long> raw) {
    List<Long> ids = dedupePositiveIds(raw);
    if (!ids.isEmpty() && repo.countExistingSkills(ids) != ids.size()) {
      throw new IllegalArgumentException("Có kỹ năng không tồn tại.");
    }
    return ids;
  }

  private List<Long> validateLessonIds(List<Long> raw) {
    List<Long> ids = dedupePositiveIds(raw);
    if (!ids.isEmpty() && repo.countExistingLessons(ids) != ids.size()) {
      throw new IllegalArgumentException("Có bài học không tồn tại.");
    }
    return ids;
  }

  private String normalizeInteractionType(String raw) {
    String value = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
    if (!AdminExerciseValidator.AUTHORABLE_TYPES.contains(value)) {
      throw new IllegalArgumentException("Loại tương tác bài tập không được hỗ trợ: " + value);
    }
    return value;
  }

  private String normalizeCode(String raw) {
    String code = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
    if (!CODE_PATTERN.matcher(code).matches()) {
      throw new IllegalArgumentException(
          "Mã bài tập chỉ gồm chữ in hoa, số, dấu gạch ngang hoặc gạch dưới (2–50 ký tự).");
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
      if (id == null || id <= 0) {
        throw new IllegalArgumentException("Danh sách mã liên kết không hợp lệ.");
      }
      unique.add(id);
    }
    return List.copyOf(unique);
  }

  private Map<String, Object> copyMap(Map<String, Object> source) {
    return source == null ? new LinkedHashMap<>() : new LinkedHashMap<>(source);
  }

  private Map<String, Object> parseMap(String rawJson) {
    if (rawJson == null || rawJson.isBlank()) return Map.of();
    try {
      return json.readValue(rawJson, new TypeReference<>() {});
    } catch (JsonProcessingException ignored) {
      return Map.of();
    }
  }

  private long longVal(Object value) {
    return value instanceof Number n ? n.longValue() : 0L;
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
