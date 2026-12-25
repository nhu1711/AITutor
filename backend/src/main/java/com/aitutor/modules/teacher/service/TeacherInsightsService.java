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
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.CurrentError;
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

  /** The questions each student of the class currently has wrong (latest valid attempt wrong), newest first. */
  @Transactional(readOnly = true)
  public List<CurrentError> currentErrors(HttpSession session, long classroomId) {
    authorizedTeacher(session, classroomId);
    return repo.currentErrors(classroomId).stream().map(row -> new CurrentError(
        longValue(row.get("student_id")), text(row.get("full_name")), longValue(row.get("lesson_id")),
        text(row.get("lesson_code")), text(row.get("lesson_title")), text(row.get("skill_code")),
        text(row.get("skill_name")), longValue(row.get("exercise_id")), text(row.get("exercise_code")),
        text(row.get("exercise_title")), longValue(row.get("attempt_id")), text(row.get("context")),
        number(row.get("attempt_number")), instant(row.get("observed_at")))).toList();
  }

  /**
   * UC-18: turns each student's current wrong questions into one pending suggestion per skill, based on the
   * latest wrong question (the teacher decides, BR-10). A suggestion whose wrong question has since been
   * answered correctly, or replaced by a newer wrong answer, is withdrawn; one the teacher already
   * reviewed for the same wrong answer is not suggested again.
   */
  @Transactional
  public List<Recommendation> refreshRecommendations(HttpSession session, long classroomId) {
    long teacherId = authorizedTeacher(session, classroomId);
    var keys = new java.util.LinkedHashSet<String>();
    var suggestions = new ArrayList<Runnable>();
    for (var signal : repo.recommendationSignals(classroomId)) {
      if (signal.get("exercise_id") == null || signal.get("last_wrong_at") == null) continue;
      long studentId = longValue(signal.get("student_id"));
      long skillId = longValue(signal.get("skill_id"));
      long exerciseId = longValue(signal.get("exercise_id"));
      int wrongCount = number(signal.get("wrong_count"));
      String mastery = text(signal.get("mastery_level"));
      String key = teacherId + ":" + classroomId + ":" + studentId + ":" + skillId + ":WRONG:"
          + longValue(signal.get("latest_attempt_id"));
      String skillLabel = text(signal.get("skill_name")).isBlank() ? text(signal.get("skill_code")) : text(signal.get("skill_name"));
      String reason = "Câu \"" + text(signal.get("latest_exercise_title")) + "\" làm sai ở lần gần nhất ("
          + ("ASSESSMENT".equals(text(signal.get("latest_context"))) ? "kiểm tra" : "luyện tập") + ")"
          + (wrongCount > 1 ? "; còn " + wrongCount + " câu đang sai ở kỹ năng " + skillLabel : "")
          + ". Gợi ý làm lại để ôn; đây là bản ghi làm bài, không kết luận năng lực học sinh.";
      java.time.Instant observedAt = java.time.Instant.parse(instant(signal.get("last_wrong_at")));
      keys.add(key);
      suggestions.add(() -> repo.upsertRecommendation(key, teacherId, classroomId, studentId, skillId,
          exerciseId, reason, wrongCount, mastery, observedAt));
    }
    // Withdraw first: only one pending suggestion may exist per student and skill.
    repo.deleteStalePending(teacherId, classroomId, keys);
    suggestions.forEach(Runnable::run);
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
    // MODIFIED / an explicit exercise: the teacher picks one exercise for everybody. Otherwise the suggestions
    // are accepted as they are: every student redoes the question they got wrong, one assignment per exercise.
    Long common = request.exerciseId();
    if ("MODIFIED".equals(decision) && common == null)
      throw new IllegalArgumentException("Bài luyện tập phải là nội dung đã duyệt của đúng kỹ năng.");
    var choices = new java.util.LinkedHashMap<Long, String>();
    for (var row : repo.exerciseChoices(skillId)) choices.put(longValue(row.get("id")), text(row.get("title")));
    var byExercise = new java.util.LinkedHashMap<Long, List<Map<String, Object>>>();
    for (var row : rows) {
      long exerciseId = common != null ? common : longValue(row.get("exercise_id"));
      if (!choices.containsKey(exerciseId))
        throw new IllegalArgumentException("Bài luyện tập phải là nội dung đã duyệt của đúng kỹ năng.");
      byExercise.computeIfAbsent(exerciseId, ignored -> new ArrayList<>()).add(row);
    }
    String skillName = repo.recommendations(teacherId, classroomId).stream()
        .filter(row -> longValue(row.get("id")) == ids.get(0))
        .map(row -> text(row.get("skill_name"))).findFirst().orElse("kỹ năng");
    String baseTitle = request.title() == null || request.title().isBlank()
        ? "Ôn tập " + skillName : request.title().trim();
    String status = "MODIFIED".equals(decision) ? "MODIFIED" : "ACCEPTED";
    Long firstAssignment = null;
    for (var group : byExercise.entrySet()) {
      var studentIds = group.getValue().stream().map(row -> longValue(row.get("student_id"))).distinct().toList();
      var groupIds = group.getValue().stream().map(row -> longValue(row.get("id"))).sorted().toList();
      String title = byExercise.size() > 1 ? baseTitle + " – " + choices.get(group.getKey()) : baseTitle;
      if (title.length() > 150) title = title.substring(0, 150);
      String description = "Gợi ý được giáo viên duyệt: " + String.join(", ",
          groupIds.stream().map(String::valueOf).toList());
      var created = assignments.createAssignment(session, new CreateAssignment(classroomId, title,
          description.length() > 1000 ? description.substring(0, 1000) : description, "PRACTICE",
          List.of(group.getKey()), studentIds,
          request.availableFrom() == null ? Instant.now() : request.availableFrom(), request.dueAt()),
          confirmedSimilar);
      for (long id : groupIds) repo.review(id, status, created.id());
      if (firstAssignment == null) firstAssignment = created.id();
    }
    return new BatchRecommendationReviewResult(ids, status, firstAssignment);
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
