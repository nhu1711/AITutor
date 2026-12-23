package com.aitutor.modules.teacher.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.BatchRecommendationReview;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.BatchRecommendationReviewResult;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.ClassProgress;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.AttemptReview;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.ShownHint;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.EvidenceGroup;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.EvidenceOccurrence;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.EvidenceStudent;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.DifficultyGroup;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.DifficultyStudent;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.ExerciseChoice;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.Recommendation;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.SkillMastery;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.RecommendationReview;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.RecommendationReviewResult;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.StudentProgress;
import com.aitutor.modules.teacher.dto.TeacherRequests.CreateAssignment;
import com.aitutor.modules.teacher.repository.TeacherInsightsRepository;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class TeacherInsightsService {
  private final TeacherInsightsRepository repo;
  private final TeacherLearningRepository access;
  private final TeacherCoreService assignments;
  private final TeacherRecommendationPolicy policy = new TeacherRecommendationPolicy();
  private final ObjectMapper json = new ObjectMapper();

  public TeacherInsightsService(TeacherInsightsRepository repo, TeacherLearningRepository access,
      TeacherCoreService assignments) {
    this.repo = repo;
    this.access = access;
    this.assignments = assignments;
  }

  private long authorizedTeacher(HttpSession session, long classroomId) {
    Object id = session.getAttribute("userId");
    if (!(id instanceof Number number)) throw new AuthenticationRequiredException();
    long teacherId = number.longValue();
    if (!access.activeTeacher(teacherId) || !repo.ownsClass(teacherId, classroomId))
      throw new AccountAccessDeniedException("Classroom data is unavailable");
    return teacherId;
  }

  @Transactional(readOnly = true)
  public AttemptReview attemptReview(HttpSession session, long classroomId, long studentId,
      long attemptId) {
    authorizedTeacher(session, classroomId);
    if (!repo.studentInClass(classroomId, studentId))
      throw new AccountAccessDeniedException("Student data is unavailable");
    var rows = repo.attemptReview(studentId, attemptId);
    if (rows.isEmpty()) throw new AccountAccessDeniedException("Attempt is unavailable");
    var row = rows.get(0);
    var hints = repo.attemptHints(attemptId).stream().map(hint ->
        new ShownHint(text(hint.get("source")), parseJson(hint.get("content_json")),
            instant(hint.get("requested_at")))).toList();
    return new AttemptReview(attemptId, studentId, text(row.get("exercise_title")),
        text(row.get("context")), number(row.get("attempt_number")),
        Boolean.TRUE.equals(row.get("is_correct")), instant(row.get("submitted_at")),
        parseJson(row.get("question_json")), parseJson(row.get("answer_json")),
        parseJson(row.get("correct_answer_json")), hints);
  }

  private JsonNode parseJson(Object value) {
    if (value == null) return json.nullNode();
    try { return json.readTree(String.valueOf(value)); }
    catch (JsonProcessingException e) { throw new IllegalStateException("Stored question data is invalid", e); }
  }

  @Transactional(readOnly = true)
  public ClassProgress classProgress(HttpSession session, long classroomId, String skillCode,
      String activity, Instant from, Instant toExclusive) {
    authorizedTeacher(session, classroomId);
    if (activity != null && !activity.equals("PRACTICE") && !activity.equals("ASSESSMENT"))
      throw new IllegalArgumentException("Activity must be PRACTICE or ASSESSMENT.");
    if (from != null && toExclusive != null && !from.isBefore(toExclusive))
      throw new IllegalArgumentException("The start of the reporting period must be before its end.");
    String normalizedSkill = skillCode == null || skillCode.isBlank() ? null : skillCode.trim();
    if (normalizedSkill != null && !repo.hasApprovedSkillInClass(classroomId, normalizedSkill))
      throw new IllegalArgumentException("Skill is unavailable for this classroom.");
    var students = repo.classProgress(classroomId, normalizedSkill, activity, from, toExclusive)
        .stream().map(row -> new StudentProgress(
        longValue(row.get("student_id")), text(row.get("username")), text(row.get("full_name")),
        number(row.get("mastered")), number(row.get("developing")), number(row.get("assessed")),
        number(row.get("assigned")), number(row.get("completed")), nullableNumber(row.get("accuracy")),
        number(row.get("practice_attempts")), number(row.get("practice_correct")),
        percent(number(row.get("practice_correct")), number(row.get("practice_attempts"))),
        number(row.get("hint_uses")), number(row.get("ai_support_uses"))))
        .toList();
    return new ClassProgress(classroomId, students);
  }

  @Transactional(readOnly = true)
  public List<SkillMastery> skillMastery(HttpSession session, long classroomId) {
    authorizedTeacher(session, classroomId);
    return repo.skillMastery(classroomId).stream().map(row -> {
      int total = number(row.get("total"));
      int mastered = number(row.get("mastered"));
      int nearly = number(row.get("nearly"));
      int developing = number(row.get("developing"));
      return new SkillMastery(text(row.get("skill_code")), text(row.get("skill_name")), total, mastered, nearly,
          developing, Math.max(0, total - mastered - nearly - developing));
    }).toList();
  }

  @Transactional(readOnly = true)
  public List<EvidenceGroup> evidenceGroups(HttpSession session, long classroomId) {
    authorizedTeacher(session, classroomId);
    return repo.evidenceGroups(classroomId).stream().map(row -> {
      String skill = text(row.get("skill_code"));
      String error = text(row.get("error_code"));
      var students = repo.evidenceStudents(classroomId, skill, error).stream().map(student ->
          new EvidenceStudent(longValue(student.get("student_id")), text(student.get("full_name")),
              number(student.get("occurrences")), number(student.get("attempt_count")),
              instant(student.get("last_observed_at")))).toList();
      return new EvidenceGroup(skill, error, text(row.get("error_name")), number(row.get("occurrences")),
          number(row.get("affected_students")), students);
    }).toList();
  }

  @Transactional(readOnly = true)
  public List<DifficultyGroup> difficultyGroups(HttpSession session, long classroomId) {
    authorizedTeacher(session, classroomId);
    var grouped = new java.util.LinkedHashMap<String, List<Map<String, Object>>>();
    for (var row : repo.difficultyGroupStudents(classroomId)) {
      String status = number(row.get("attempt_count")) >= 2 ? "STABLE_PATTERN" : "POTENTIAL_DIFFICULTY";
      String key = longValue(row.get("lesson_id")) + ":" + text(row.get("error_code")) + ":" + status;
      grouped.computeIfAbsent(key, ignored -> new ArrayList<>()).add(row);
    }
    return grouped.values().stream().map(rows -> {
      Map<String, Object> first = rows.get(0);
      var students = rows.stream().map(row -> new DifficultyStudent(
          longValue(row.get("student_id")), text(row.get("full_name")), number(row.get("attempt_count")),
          number(row.get("occurrences")), instant(row.get("last_observed_at")))).toList();
      var skillCodes = rows.stream().flatMap(row -> text(row.get("skill_codes")).lines())
          .flatMap(value -> java.util.Arrays.stream(value.split(",")))
          .map(String::trim).filter(value -> !value.isBlank()).distinct().sorted().toList();
      int occurrences = rows.stream().mapToInt(row -> number(row.get("occurrences"))).sum();
      return new DifficultyGroup(longValue(first.get("lesson_id")), text(first.get("lesson_code")),
          text(first.get("lesson_title")), text(first.get("error_code")), text(first.get("error_name")),
          number(first.get("attempt_count")) >= 2 ? "STABLE_PATTERN" : "POTENTIAL_DIFFICULTY",
          skillCodes, occurrences, students);
    }).toList();
  }

  @Transactional(readOnly = true)
  public List<EvidenceOccurrence> evidenceOccurrences(HttpSession session, long classroomId,
      String skillCode, String errorCode, long studentId) {
    authorizedTeacher(session, classroomId);
    if (!repo.studentInClass(classroomId, studentId))
      throw new AccountAccessDeniedException("Student data is unavailable");
    return repo.evidenceOccurrences(classroomId, studentId, skillCode, errorCode).stream().map(row ->
        new EvidenceOccurrence(longValue(row.get("evidence_id")), longValue(row.get("attempt_id")),
            text(row.get("skill_code")), text(row.get("error_code")), text(row.get("error_name")),
            (String) row.get("description"), (java.math.BigDecimal) row.get("confidence"),
            instant(row.get("observed_at")), text(row.get("exercise_code")), text(row.get("exercise_title")),
            number(row.get("exercise_version")), text(row.get("context")), number(row.get("attempt_number")),
            instant(row.get("started_at")), instant(row.get("submitted_at")))).toList();
  }

  @Transactional
  public List<Recommendation> refreshRecommendations(HttpSession session, long classroomId) {
    long teacherId = authorizedTeacher(session, classroomId);
    var signals = new ArrayList<Map<String, Object>>(repo.recommendationSignals(classroomId));
    signals.addAll(repo.relatedSkillRecommendationSignals(classroomId));
    var repeatedSkills = new java.util.HashSet<String>();
    for (var signal : signals) {
      if (number(signal.get("evidence_attempt_count")) >= 2)
        repeatedSkills.add(signal.get("student_id") + ":" + signal.get("skill_id"));
    }
    for (var signal : signals) {
      String mastery = text(signal.get("mastery_level"));
      int evidenceAttemptCount = number(signal.get("evidence_attempt_count"));
      boolean fromMastery = evidenceAttemptCount < 2;
      String type = policy.recommendationType(mastery, evidenceAttemptCount,
          signal.get("latest_assessment_id") != null);
      if (type == null || signal.get("exercise_id") == null
          || (fromMastery && repeatedSkills.contains(signal.get("student_id") + ":" + signal.get("skill_id")))) continue;
      Object observation = fromMastery ? signal.get("assessment_completed_at") : signal.get("last_observed_at");
      if (observation == null) continue;
      String observedAt = instant(observation);
      long studentId = longValue(signal.get("student_id"));
      long skillId = longValue(signal.get("skill_id"));
      long exerciseId = longValue(signal.get("exercise_id"));
      String key = fromMastery
          ? teacherId + ":" + classroomId + ":" + studentId + ":" + skillId + ":" + type
              + ":ASSESSMENT:" + signal.get("latest_assessment_id")
          : teacherId + ":" + classroomId + ":" + studentId + ":" + skillId + ":" + type + ":" + observedAt;
      String errorLabel = text(signal.get("error_name")).isBlank()
          ? text(signal.get("error_codes"))
          : text(signal.get("error_name"));
      String skillLabel = text(signal.get("skill_name")).isBlank()
          ? text(signal.get("skill_code"))
          : text(signal.get("skill_name"));
      String relatedSkillCodes = text(signal.get("related_skill_codes"));
      String evidenceContext = relatedSkillCodes.isBlank()
          ? "ở kỹ năng " + skillLabel
          : "trong nhóm kỹ năng " + relatedSkillCodes + " (gợi ý bài thuộc kỹ năng " + skillLabel + ")";
      String reason = fromMastery
          ? "Kết quả kiểm tra gần nhất " + number(signal.get("assessment_correct")) + "/"
              + number(signal.get("assessment_total")) + ", mức Đang phát triển"
          : "Ghi nhận cùng loại lỗi " + errorLabel + " ở " + evidenceAttemptCount
          + " lượt làm riêng biệt " + evidenceContext + "; mức hiện tại: " + masteryLabel(mastery)
          + ". Đây là gợi ý ôn tập từ các bản ghi, không kết luận nguyên nhân hoặc năng lực học sinh.";
      repo.insertRecommendation(key, teacherId, classroomId, studentId, skillId, exerciseId, reason,
          evidenceAttemptCount, mastery, java.time.Instant.parse(observedAt));
    }
    return recommendations(teacherId, classroomId);
  }

  @Transactional(readOnly = true)
  public List<Recommendation> recommendations(HttpSession session, long classroomId) {
    long teacherId = authorizedTeacher(session, classroomId);
    return recommendations(teacherId, classroomId);
  }

  @Transactional
  public RecommendationReviewResult review(HttpSession session, long recommendationId,
      RecommendationReview request) {
    return review(session, recommendationId, request, false);
  }

  @Transactional
  public RecommendationReviewResult review(HttpSession session, long recommendationId,
      RecommendationReview request, boolean confirmedSimilar) {
    Object rawId = session.getAttribute("userId");
    if (!(rawId instanceof Number number)) throw new AuthenticationRequiredException();
    long teacherId = number.longValue();
    if (!access.activeTeacher(teacherId)) throw new AccountAccessDeniedException("Teacher access is unavailable");
    Map<String, Object> recommendation = repo.recommendationForUpdate(teacherId, recommendationId);
    if (recommendation == null) throw new AccountAccessDeniedException("Recommendation is unavailable");
    long classroomId = longValue(recommendation.get("classroom_id"));
    authorizedTeacher(session, classroomId);
    if (!"PENDING".equals(recommendation.get("status")))
      throw new IllegalArgumentException("Đề xuất này đã được xử lý.");
    String decision = request.decision();
    if ("REJECTED".equals(decision)) {
      repo.review(recommendationId, "REJECTED", null);
      return new RecommendationReviewResult(recommendationId, "REJECTED", null);
    }
    if (!"ACCEPTED".equals(decision) && !"MODIFIED".equals(decision))
      throw new IllegalArgumentException("Trạng thái xử lý đề xuất không hợp lệ.");
    long skillId = longValue(recommendation.get("skill_id"));
    Long chosen = "MODIFIED".equals(decision) ? request.exerciseId()
        : (request.exerciseId() == null ? longValue(recommendation.get("exercise_id")) : request.exerciseId());
    if (chosen == null || repo.exerciseChoices(skillId).stream()
        .noneMatch(row -> longValue(row.get("id")) == chosen))
      throw new IllegalArgumentException("Bài luyện tập phải là nội dung đã duyệt của đúng kỹ năng.");
    String title = request.title() == null || request.title().isBlank()
        ? "Ôn tập " + repo.recommendations(teacherId, classroomId).stream()
            .filter(row -> longValue(row.get("id")) == recommendationId)
            .map(row -> text(row.get("skill_name"))).findFirst().orElse("kỹ năng")
        : request.title().trim();
    var created = assignments.createAssignment(session, new CreateAssignment(classroomId, title,
        "Gợi ý được giáo viên duyệt: " + recommendation.get("id"), "PRACTICE",
        List.of(chosen), List.of(longValue(recommendation.get("student_id"))),
        request.availableFrom() == null ? Instant.now() : request.availableFrom(), request.dueAt()),
        confirmedSimilar);
    String status = "MODIFIED".equals(decision) ? "MODIFIED" : "ACCEPTED";
    repo.review(recommendationId, status, created.id());
    return new RecommendationReviewResult(recommendationId, status, created.id());
  }

  @Transactional
  public BatchRecommendationReviewResult reviewBatch(HttpSession session, long classroomId,
      BatchRecommendationReview request, boolean confirmedSimilar) {
    long teacherId = authorizedTeacher(session, classroomId);
    var ids = request.recommendationIds().stream().distinct().sorted().toList();
    if (ids.size() != request.recommendationIds().size())
      throw new IllegalArgumentException("Danh sách đề xuất bị trùng.");
    var rows = new ArrayList<Map<String, Object>>();
    for (long id : ids) {
      Map<String, Object> row = repo.recommendationForUpdate(teacherId, id);
      if (row == null || longValue(row.get("classroom_id")) != classroomId)
        throw new AccountAccessDeniedException("Recommendation is unavailable");
      if (!"PENDING".equals(row.get("status")))
        throw new IllegalArgumentException("Đề xuất này đã được xử lý.");
      rows.add(row);
    }
    long skillId = longValue(rows.get(0).get("skill_id"));
    if (rows.stream().anyMatch(row -> longValue(row.get("skill_id")) != skillId))
      throw new IllegalArgumentException("Các đề xuất được duyệt chung phải cùng một kỹ năng.");
    String decision = request.decision();
    if ("REJECTED".equals(decision)) {
      for (long id : ids) repo.review(id, "REJECTED", null);
      return new BatchRecommendationReviewResult(ids, "REJECTED", null);
    }
    if (!"ACCEPTED".equals(decision) && !"MODIFIED".equals(decision))
      throw new IllegalArgumentException("Trạng thái xử lý đề xuất không hợp lệ.");
    Long chosen = "MODIFIED".equals(decision) ? request.exerciseId()
        : (request.exerciseId() == null ? longValue(rows.get(0).get("exercise_id")) : request.exerciseId());
    if (chosen == null || repo.exerciseChoices(skillId).stream()
        .noneMatch(row -> longValue(row.get("id")) == chosen))
      throw new IllegalArgumentException("Bài luyện tập phải là nội dung đã duyệt của đúng kỹ năng.");
    var studentIds = rows.stream().map(row -> longValue(row.get("student_id"))).distinct().toList();
    String title = request.title() == null || request.title().isBlank()
        ? "Ôn tập " + repo.recommendations(teacherId, classroomId).stream()
            .filter(row -> longValue(row.get("id")) == ids.get(0))
            .map(row -> text(row.get("skill_name"))).findFirst().orElse("kỹ năng")
        : request.title().trim();
    String description = "Gợi ý được giáo viên duyệt: " + String.join(", ",
        ids.stream().map(String::valueOf).toList());
    var created = assignments.createAssignment(session, new CreateAssignment(classroomId, title,
        description.length() > 1000 ? description.substring(0, 1000) : description, "PRACTICE",
        List.of(chosen), studentIds,
        request.availableFrom() == null ? Instant.now() : request.availableFrom(), request.dueAt()),
        confirmedSimilar);
    String status = "MODIFIED".equals(decision) ? "MODIFIED" : "ACCEPTED";
    for (long id : ids) repo.review(id, status, created.id());
    return new BatchRecommendationReviewResult(ids, status, created.id());
  }

  private List<Recommendation> recommendations(long teacherId, long classroomId) {
    var output = new ArrayList<Recommendation>();
    for (var row : repo.recommendations(teacherId, classroomId)) {
      long skillId = longValue(row.get("skill_id"));
      List<ExerciseChoice> choices = repo.exerciseChoices(skillId).stream()
          .map(choice -> new ExerciseChoice(longValue(choice.get("id")), text(choice.get("title")))).toList();
      long exerciseId = longValue(row.get("exercise_id"));
      output.add(new Recommendation(longValue(row.get("id")), longValue(row.get("student_id")),
          text(row.get("student_name")), text(row.get("skill_code")), text(row.get("skill_name")),
          text(row.get("recommendation_type")), text(row.get("reason")), number(row.get("source_evidence_count")),
          text(row.get("source_mastery_level")), instant(row.get("evidence_observed_at")),
          exerciseId, text(row.get("exercise_title")), choices,
          text(row.get("status")), row.get("assignment_id") == null ? null : nullableLong(row.get("assignment_id"))));
    }
    return List.copyOf(output);
  }

  private String masteryLabel(String level) {
    return switch (level) {
      case "MASTERED" -> "Thành thạo";
      case "NEARLY_MASTERED" -> "Gần thành thạo";
      case "DEVELOPING" -> "Đang phát triển";
      default -> "Chưa bắt đầu";
    };
  }

  private Integer percent(int correct, int total) {
    return total == 0 ? null : Math.round(100f * correct / total);
  }
  private int number(Object value) { return value == null ? 0 : ((Number) value).intValue(); }
  private long longValue(Object value) { return value == null ? 0L : ((Number) value).longValue(); }
  private Long nullableLong(Object value) { return value == null ? null : ((Number) value).longValue(); }
  private Integer nullableNumber(Object value) { return value == null ? null : ((Number) value).intValue(); }
  private String text(Object value) { return value == null ? "" : value.toString(); }
  private String instant(Object value) {
    if (value instanceof java.util.Date date) return date.toInstant().toString();
    if (value instanceof java.time.OffsetDateTime date) return date.toInstant().toString();
    return value == null ? null : value.toString();
  }
}
