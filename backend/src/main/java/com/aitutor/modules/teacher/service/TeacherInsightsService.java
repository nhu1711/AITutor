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

  /** Identity of a decision: which student's wrong answer to which question it was about. */
  private static String key(long teacherId, long classroomId, long studentId, long exerciseId, long attemptId) {
    return "t" + teacherId + ":c" + classroomId + ":s" + studentId + ":q" + exerciseId + ":a" + attemptId;
  }

  /**
   * The exercise suggested for a wrong question: the question itself when it is a practice exercise, otherwise
   * (questions of a test cannot be assigned as practice) the practice exercise with the same title, otherwise the one
   * whose title shares the most words with the wrong question, otherwise the first one.
   */
  private static ExerciseChoice suggestedChoice(List<ExerciseChoice> choices, long wrongExerciseId, String wrongTitle) {
    var exact = choices.stream().filter(choice -> choice.id() == wrongExerciseId).findFirst()
        .or(() -> choices.stream().filter(choice -> choice.title().equals(wrongTitle)).findFirst());
    if (exact.isPresent()) return exact.get();
    var words = new java.util.HashSet<>(java.util.Arrays.asList(wrongTitle.toLowerCase(java.util.Locale.ROOT).split("\\s+")));
    return choices.stream().max(java.util.Comparator.comparingLong(choice -> java.util.Arrays
        .stream(choice.title().toLowerCase(java.util.Locale.ROOT).split("\\s+")).filter(words::contains).count())).orElse(null);
  }

  private static final java.util.regex.Pattern KEY =
      java.util.regex.Pattern.compile("^t\\d+:c\\d+:s\\d+:q(\\d+):a(\\d+)$");

  /**
   * UC-18: one suggestion per question the student currently has wrong (latest attempt wrong), as soon as it is
   * wrong and until it is answered correctly, plus what the teacher already decided. Nothing is stored for an open
   * suggestion, so it always matches the latest answers; the teacher decides (BR-10).
   */
  @Transactional(readOnly = true)
  public List<Recommendation> recommendations(HttpSession session, long classroomId) {
    long teacherId = authorizedTeacher(session, classroomId);
    return recommendations(teacherId, classroomId);
  }

  private List<Recommendation> recommendations(long teacherId, long classroomId) {
    var reviewed = repo.reviewedRecommendations(teacherId, classroomId);
    var decidedKeys = new java.util.HashSet<String>();
    for (var row : reviewed) decidedKeys.add(text(row.get("recommendation_key")));
    var choicesBySkill = new java.util.HashMap<Long, List<ExerciseChoice>>();
    var output = new ArrayList<Recommendation>();
    var errors = repo.currentErrors(classroomId);
    for (var error : errors) {
      long studentId = longValue(error.get("student_id"));
      long exerciseId = longValue(error.get("exercise_id"));
      long attemptId = longValue(error.get("attempt_id"));
      if (decidedKeys.contains(key(teacherId, classroomId, studentId, exerciseId, attemptId))) continue;
      long skillId = longValue(error.get("skill_id"));
      var choices = choicesBySkill.computeIfAbsent(skillId, id -> repo.exerciseChoices(id).stream()
          .map(choice -> new ExerciseChoice(longValue(choice.get("id")), text(choice.get("title")))).toList());
      var suggested = suggestedChoice(choices, exerciseId, text(error.get("exercise_title")));
      output.add(new Recommendation(null, studentId, text(error.get("full_name")), text(error.get("skill_code")),
          text(error.get("skill_name")), longValue(error.get("lesson_id")), text(error.get("lesson_title")),
          text(error.get("context")), exerciseId, text(error.get("exercise_title")), attemptId,
          instant(error.get("observed_at")), text(error.get("mastery_level")),
          suggested == null ? 0 : suggested.id(), suggested == null ? "" : suggested.title(), choices,
          "PENDING", null, null, null));
    }
    for (var row : reviewed) {
      var matcher = KEY.matcher(text(row.get("recommendation_key")));
      boolean parsed = matcher.matches();
      long assigned = longValue(row.get("exercise_id"));
      output.add(new Recommendation(longValue(row.get("id")), longValue(row.get("student_id")),
          text(row.get("student_name")), "", "", 0, "", "", parsed ? Long.parseLong(matcher.group(1)) : assigned,
          text(row.get("exercise_title")), parsed ? Long.parseLong(matcher.group(2)) : 0,
          instant(row.get("evidence_observed_at")), text(row.get("source_mastery_level")), assigned,
          text(row.get("exercise_title")), List.of(), text(row.get("status")), assigned, text(row.get("exercise_title")),
          row.get("assignment_id") == null ? null : nullableLong(row.get("assignment_id"))));
    }
    return List.copyOf(output);
  }

  @Transactional
  public BatchRecommendationReviewResult reviewBatch(HttpSession session, long classroomId,
      BatchRecommendationReview request, boolean confirmedSimilar) {
    long teacherId = authorizedTeacher(session, classroomId);
    String decision = request.decision();
    var errors = new java.util.HashMap<String, Map<String, Object>>();
    for (var row : repo.currentErrors(classroomId))
      errors.put(key(teacherId, classroomId, longValue(row.get("student_id")), longValue(row.get("exercise_id")),
          longValue(row.get("attempt_id"))), row);
    var decided = new java.util.HashSet<String>();
    for (var row : repo.reviewedRecommendations(teacherId, classroomId)) decided.add(text(row.get("recommendation_key")));
    var chosen = new java.util.LinkedHashMap<String, Map<String, Object>>();
    var assignTo = new java.util.HashMap<String, Long>();
    for (var item : request.items()) {
      String key = key(teacherId, classroomId, item.studentId(), item.exerciseId(), item.attemptId());
      if (chosen.containsKey(key)) throw new IllegalArgumentException("Danh sách đề xuất bị trùng.");
      if (decided.contains(key)) throw new IllegalArgumentException("Đề xuất này đã được xử lý.");
      var error = errors.get(key);
      if (error == null)
        throw new IllegalArgumentException("Em đã làm lại câu này, hãy bấm Cập nhật để xem đề xuất mới nhất.");
      chosen.put(key, error);
      assignTo.put(key, item.assignExerciseId());
    }
    if ("REJECTED".equals(decision)) {
      for (var entry : chosen.entrySet()) saveDecision(teacherId, classroomId, entry.getKey(), entry.getValue(),
          longValue(entry.getValue().get("exercise_id")), "REJECTED", null);
      return new BatchRecommendationReviewResult("REJECTED", chosen.size(), List.of());
    }
    if (!"ACCEPTED".equals(decision) && !"MODIFIED".equals(decision))
      throw new IllegalArgumentException("Trạng thái xử lý đề xuất không hợp lệ.");
    Long common = request.exerciseId();
    if ("MODIFIED".equals(decision) && common == null && assignTo.values().stream().allMatch(java.util.Objects::isNull))
      throw new IllegalArgumentException("Bài luyện tập phải là nội dung đã duyệt của đúng kỹ năng.");
    // Which exercise each wrong question gets reviewed with: the teacher's pick for it, else the shared pick, else itself.
    var allowed = new java.util.HashMap<Long, java.util.Map<Long, String>>();
    var exerciseByKey = new java.util.LinkedHashMap<String, Long>();
    var suggestedByKey = new java.util.HashMap<String, Long>();
    for (var entry : chosen.entrySet()) {
      long skillId = longValue(entry.getValue().get("skill_id"));
      var choices = allowed.computeIfAbsent(skillId, id -> {
        var map = new java.util.LinkedHashMap<Long, String>();
        for (var row : repo.exerciseChoices(id)) map.put(longValue(row.get("id")), text(row.get("title")));
        return map;
      });
      Long picked = assignTo.get(entry.getKey());
      var offered = choices.entrySet().stream().map(item -> new ExerciseChoice(item.getKey(), item.getValue())).toList();
      var suggested = suggestedChoice(offered, longValue(entry.getValue().get("exercise_id")), text(entry.getValue().get("exercise_title")));
      Long fallback = suggested == null ? null : suggested.id();
      Long exerciseId = picked != null ? picked : common != null ? common : fallback;
      if (exerciseId == null || !choices.containsKey(exerciseId))
        throw new IllegalArgumentException("Bài luyện tập phải là nội dung đã duyệt của đúng kỹ năng.");
      exerciseByKey.put(entry.getKey(), exerciseId);
      suggestedByKey.put(entry.getKey(), fallback);
    }
    // One assignment per group of students who review exactly the same exercises (usually one per student).
    var exercisesByStudent = new java.util.LinkedHashMap<Long, java.util.LinkedHashSet<Long>>();
    var skillsByStudent = new java.util.HashMap<Long, java.util.LinkedHashSet<String>>();
    for (var entry : chosen.entrySet()) {
      long studentId = longValue(entry.getValue().get("student_id"));
      exercisesByStudent.computeIfAbsent(studentId, id -> new java.util.LinkedHashSet<>()).add(exerciseByKey.get(entry.getKey()));
      skillsByStudent.computeIfAbsent(studentId, id -> new java.util.LinkedHashSet<>()).add(text(entry.getValue().get("skill_name")));
    }
    var groups = new java.util.LinkedHashMap<List<Long>, List<Long>>();
    for (var entry : exercisesByStudent.entrySet())
      groups.computeIfAbsent(entry.getValue().stream().sorted().toList(), ids -> new ArrayList<>()).add(entry.getKey());
    var assignmentByStudent = new java.util.HashMap<Long, Long>();
    var assignmentIds = new ArrayList<Long>();
    for (var group : groups.entrySet()) {
      var skills = new java.util.LinkedHashSet<String>();
      for (long studentId : group.getValue()) skills.addAll(skillsByStudent.get(studentId));
      String title = request.title() != null && !request.title().isBlank() ? request.title().trim()
          : skills.size() == 1 ? "Ôn tập " + skills.iterator().next() : "Ôn tập các câu đã sai";
      if (title.length() > 150) title = title.substring(0, 150);
      var created = assignments.createAssignment(session, new CreateAssignment(classroomId, title,
          "Ôn lại các câu đã làm sai, do giáo viên duyệt từ gợi ý.", "PRACTICE", group.getKey(), group.getValue(),
          request.availableFrom() == null ? Instant.now() : request.availableFrom(), request.dueAt()), confirmedSimilar);
      assignmentIds.add(created.id());
      for (long studentId : group.getValue()) assignmentByStudent.put(studentId, created.id());
    }
    for (var entry : chosen.entrySet()) {
      long exerciseId = exerciseByKey.get(entry.getKey());
      String status = java.util.Objects.equals(exerciseId, suggestedByKey.get(entry.getKey())) ? "ACCEPTED" : "MODIFIED";
      saveDecision(teacherId, classroomId, entry.getKey(), entry.getValue(), exerciseId, status,
          assignmentByStudent.get(longValue(entry.getValue().get("student_id"))));
    }
    boolean changed = chosen.keySet().stream().anyMatch(key -> !java.util.Objects.equals(exerciseByKey.get(key), suggestedByKey.get(key)));
    return new BatchRecommendationReviewResult(changed ? "MODIFIED" : "ACCEPTED", chosen.size(), List.copyOf(assignmentIds));
  }

  private void saveDecision(long teacherId, long classroomId, String key, Map<String, Object> error,
      long exerciseId, String status, Long assignmentId) {
    String reason = "Câu \"" + text(error.get("exercise_title")) + "\" làm sai ở lần gần nhất ("
        + ("ASSESSMENT".equals(text(error.get("context"))) ? "kiểm tra" : "luyện tập") + ").";
    repo.insertReview(key, teacherId, classroomId, longValue(error.get("student_id")), longValue(error.get("skill_id")),
        exerciseId, reason, text(error.get("mastery_level")), Instant.parse(instant(error.get("observed_at"))), status,
        assignmentId);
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
