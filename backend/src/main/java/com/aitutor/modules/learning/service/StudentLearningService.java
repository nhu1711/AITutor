package com.aitutor.modules.learning.service;

import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpSession;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.context.annotation.Profile;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class StudentLearningService {
  // This policy identifier denotes the unchanged NUM-01 policy; future policies must use a new implementation.
  private static final String NUM01_POLICY_VERSION = "num01-v1";
  private final LearningRepository repo;
  private final CurriculumLearningService curriculum;
  private final GradingDispatcher grader;
  private final Num01MasteryPolicy masteryPolicy;
  private final MasteryPolicyRegistry policies;

  public StudentLearningService(LearningRepository repo, CurriculumLearningService curriculum, GradingDispatcher grader,
      Num01MasteryPolicy masteryPolicy, MasteryPolicyRegistry policies) {
    this.repo = repo;
    this.curriculum = curriculum;
    this.grader = grader;
    this.masteryPolicy = masteryPolicy;
    this.policies = policies;
  }

  public long student(HttpSession session) { return curriculum.student(session); }

  private long numeric(String id, String prefix) {
    if (!id.startsWith(prefix)) throw new IllegalArgumentException("ID không hợp lệ.");
    try { return Long.parseLong(id.substring(prefix.length())); }
    catch (NumberFormatException error) { throw new IllegalArgumentException("ID không hợp lệ."); }
  }

  private long lessonId() { return repo.id(Sql.LESSON_ID_BY_CODE, CurriculumLearningService.NUM01_LESSON_CODE); }
  private long lessonId(String publicId) { return curriculum.lessonDatabaseId(publicId); }
  private long skillId() { return repo.id(Sql.SKILL_ID_BY_CODE, CurriculumLearningService.NUM01_SKILL_CODE); }
  private long assessmentId() {
    var assessments = repo.rows(Sql.ASSESSMENT_ID_BY_LESSON_SKILL,
        "Kiểm tra đếm đối tượng trong phạm vi 10", CurriculumLearningService.NUM01_LESSON_CODE,
        CurriculumLearningService.NUM01_SKILL_CODE);
    if (assessments.size() != 1) throw new IllegalStateException("Không thể xác định bài kiểm tra.");
    return ((Number) assessments.get(0).get("id")).longValue();
  }
  private String timestamp(Object value) { return String.valueOf(value); }

  private Map<String, Object> ownedAttempt(long student, String attemptId) {
    var row = repo.one(Sql.OWNED_ATTEMPT,
        numeric(attemptId, "attempt-"), student);
    return row;
  }

  @Transactional
  public Map<String, Object> openPractice(long student, String exerciseId, String lessonId, boolean restart) {
    long lessonNumericId = lessonId(lessonId);
    var exercise = repo.exercise(exerciseId);
    long exerciseNumeric = ((Number) exercise.get("numeric_id")).longValue();
    long versionNumeric = ((Number) exercise.get("version_numeric_id")).longValue();
    if (repo.rows(Sql.PRACTICE_LINK,
        lessonNumericId, exerciseNumeric).isEmpty()) throw new IllegalArgumentException("Bài tập không thuộc bài học.");
    repo.one(Sql.LOCK_STUDENT_OPEN, student);
    var existing = repo.rows(Sql.ACTIVE_PRACTICE, student, exerciseNumeric);
    if (restart && !existing.isEmpty()) {
      repo.update(Sql.ABANDON_PRACTICE, existing.get(0).get("id"));
      existing = List.of();
    }
    var progress = progressOrNull(student, exerciseId);
    if (!restart && progress != null && existing.isEmpty()) return Map.of("progress", progress);
    long id;
    if (existing.isEmpty()) {
      int next = ((Number) repo.one(Sql.PRACTICE_ATTEMPT_COUNT, student, exerciseNumeric).get("n")).intValue() + 1;
      id = repo.id(Sql.INSERT_PRACTICE, student, exerciseNumeric, versionNumeric, lessonNumericId, next,
          repo.object(exercise.get("question")).get("representationId"));
    } else id = ((Number) existing.get(0).get("id")).longValue();
    var run = run(student, "attempt-" + id);
    return progress == null ? Map.of("run", run) : Map.of("run", run, "progress", progress);
  }

  public Map<String, Object> run(long student, String runId) {
    var a = ownedAttempt(student, runId);
    if (!"PRACTICE".equals(a.get("context"))) throw new IllegalArgumentException("Không phải lượt luyện tập.");
    var q = repo.object(a.get("question"));
    var result = new LinkedHashMap<String, Object>();
    result.put("id", runId);
    result.put("studentId", String.valueOf(student));
    result.put("exerciseId", q.get("id"));
    result.put("exerciseVersionId", q.get("versionId"));
    result.put("lessonId", "lesson-num-count");
    result.put("skillId", "skill-num-01");
    result.put("startedAt", timestamp(a.get("started_at")));
    result.put("status", a.get("status"));
    result.put("hintCount", a.get("hint_count"));
    result.put("shownHints", hints(student, runId));
    return result;
  }

  private GradingDispatcher.Result grade(Map<String, Object> exercise, JsonNode answer) {
    var q = repo.object(exercise.get("question"));
    var key = repo.object(exercise.get("answer_key") == null ? exercise.get("answer") : exercise.get("answer_key"));
    return grader.grade(q, key, answer);
  }

  private Map<String, Object> result(Map<String, Object> attempt) {
    boolean correct = Boolean.TRUE.equals(attempt.get("is_correct"));
    return Map.of("attemptId", "attempt-" + attempt.get("id"), "correct", correct,
        "feedback", correct ? "Chính xác." : "Sai rồi, em thử lại nhé.");
  }

  @Transactional
  public Map<String, Object> submitPractice(long student, String runId, JsonNode answer) {
    repo.one(Sql.LOCK_PRACTICE_SUBMIT, numeric(runId, "attempt-"), student);
    var attempt = ownedAttempt(student, runId);
    if (!"PRACTICE".equals(attempt.get("context"))) throw new IllegalArgumentException("Không phải lượt luyện tập.");
    if (!"IN_PROGRESS".equals(attempt.get("status"))) {
      if (!"SUBMITTED".equals(attempt.get("status")) && !"GRADED".equals(attempt.get("status")))
        throw new IllegalArgumentException("Lượt luyện tập đã kết thúc.");
      return result(attempt);
    }
    var result = grade(attempt, answer);
    repo.update(Sql.SUBMIT_PRACTICE, answer.toString(), result.correct(), result.score(),
        result.directInteraction(), repo.encode(result.evidence()), attempt.get("id"));
    if (!result.correct()) recordErrors(((Number) attempt.get("id")).longValue(), result);
    return result(ownedAttempt(student, runId));
  }

  private void recordErrors(long attemptId, GradingDispatcher.Result result) {
    for (var code : result.errorCodes()) repo.update(Sql.INSERT_ERROR_EVIDENCE, attemptId, code, attemptId);
  }

  private Map<String, Object> progressOrNull(long student, String exerciseId) {
    var exercise = repo.exercise(exerciseId);
    var history = repo.rows(Sql.PRACTICE_HISTORY, student, exercise.get("numeric_id"));
    if (history.isEmpty()) return null;
    var last = history.get(0);
    var q = repo.object(last.get("question"));
    var progress = new LinkedHashMap<String, Object>();
    progress.put("studentId", String.valueOf(student));
    progress.put("exerciseId", q.get("id"));
    progress.put("exerciseVersionId", q.get("versionId"));
    progress.put("lessonId", "lesson-num-count");
    progress.put("skillId", "skill-num-01");
    progress.put("latestCorrect", last.get("is_correct"));
    progress.put("latestAnswer", repo.object(last.get("answer_data")));
    progress.put("latestInteractionType", q.get("type"));
    progress.put("totalTries", history.size());
    progress.put("lastHintCount", last.get("hint_count"));
    progress.put("lastPracticedAt", timestamp(last.get("submitted_at")));
    return progress;
  }

  public Map<String, Object> progress(long student, String exerciseId) {
    var value = progressOrNull(student, exerciseId);
    if (value == null) throw new IllegalArgumentException("Chưa có kết quả luyện tập.");
    return value;
  }

  public Map<String, Object> practiceSummary(long student, String lessonId) {
    var rows = repo.rows(Sql.PRACTICE_SUMMARY_EXERCISES, student, lessonId(lessonId));
    int correct = 0, independent = 0, tries = 0;
    String latest = null;
    for (var row : rows) {
      var p = progressOrNull(student, String.valueOf(repo.object(row.get("question")).get("id")));
      if (p == null) continue;
      if (Boolean.TRUE.equals(p.get("latestCorrect"))) correct++;
      if (Boolean.TRUE.equals(p.get("latestCorrect")) && ((Number) p.get("lastHintCount")).intValue() == 0) independent++;
      tries += ((Number) p.get("totalTries")).intValue();
      String time = String.valueOf(p.get("lastPracticedAt"));
      if (latest == null || time.compareTo(latest) > 0) latest = time;
    }
    var result = new LinkedHashMap<String, Object>();
    result.put("lessonId", lessonId);
    result.put("practicedExerciseCount", rows.size());
    result.put("latestCorrectCount", correct);
    result.put("latestIncorrectCount", rows.size() - correct);
    result.put("latestIndependentCorrectCount", independent);
    result.put("totalTries", tries);
    if (latest != null) result.put("lastPracticedAt", latest);
    return result;
  }

  public List<Map<String, Object>> hints(long student, String runId) {
    var attempt = ownedAttempt(student, runId);
    if (!"PRACTICE".equals(attempt.get("context"))) throw new IllegalArgumentException("Gợi ý chỉ dành cho luyện tập.");
    return repo.rows(Sql.HINT_HISTORY, attempt.get("id"))
        .stream().map(row -> hintResponse(row)).toList();
  }

  private Map<String, Object> hintResponse(Map<String, Object> row) {
    var content = repo.object(row.get("content"));
    return Map.of("id", "hint-" + row.get("id"), "sequenceNumber", row.get("level"),
        "supportLevel", content.get("supportLevel"), "text", content.get("text"));
  }

  @Transactional
  public Map<String, Object> nextHint(long student, String runId) {
    var attempt = ownedAttempt(student, runId);
    if (!"PRACTICE".equals(attempt.get("context")) || !"IN_PROGRESS".equals(attempt.get("status")))
      throw new IllegalArgumentException("Gợi ý không khả dụng.");
    repo.one(Sql.LOCK_HINT_ATTEMPT, attempt.get("id"));
    attempt = ownedAttempt(student, runId);
    if (!"PRACTICE".equals(attempt.get("context")) || !"IN_PROGRESS".equals(attempt.get("status")))
      throw new IllegalArgumentException("Gợi ý không khả dụng.");
    int level = ((Number) repo.one(Sql.HINT_COUNT, attempt.get("id")).get("n")).intValue() + 1;
    var hint = repo.one(Sql.NEXT_HINT, attempt.get("exercise_version_id"), level);
    long id = repo.id(Sql.INSERT_HINT_USAGE, attempt.get("id"), hint.get("id"), level, hint.get("content"));
    return hintResponse(Map.of("id", id, "level", level, "content", hint.get("content")));
  }

  @Transactional
  public Map<String, Object> startSession(long student, String publicAssessmentId) {
    if (!"assessment-num-01-a".equals(publicAssessmentId)) throw new IllegalArgumentException("Không tìm thấy bài kiểm tra.");
    repo.one(Sql.LOCK_STUDENT_ASSESS, student);
    var existing = repo.rows(Sql.ACTIVE_ASSESS, student, assessmentId());
    if (!existing.isEmpty()) return sessionStart(student, ((Number) existing.get(0).get("id")).longValue());
    int previous = ((Number) repo.one(Sql.SESSION_COUNT, student, assessmentId()).get("n")).intValue();
    var sets = verifiedNum01Sets(assessmentId(), skillId(), lessonId());
    if (!sets.isEmpty()) {
      var selected = VersionedAssessmentSets.choose(sets, previous);
      var set = selected.set();
      String setVersion = "num01-assessment-set-" + String.valueOf(set.get("set_code")).toLowerCase(java.util.Locale.ROOT);
      long session = repo.id(Sql.INSERT_VERSIONED_SESSION, assessmentId(), student, skillId(), lessonId(),
          setVersion, previous + 1, selected.questions().size(), set.get("id"), set.get("policy_version"), set.get("max_score"));
      for (var question : selected.questions()) repo.update(Sql.INSERT_SESSION_QUESTION, session,
          question.get("numeric_id"), question.get("version_numeric_id"), question.get("order_index"));
      return sessionStart(student, session);
    }
    String prefix = previous % 2 == 0 ? "ASMT-N01-0" : "ASMT-N01-B-0";
    var questions = repo.exercises(Sql.ASSESSMENT_SET_CLAUSE, prefix + "%");
    if (questions.size() != 5) throw new IllegalStateException("Thiếu bộ câu hỏi NUM-01.");
    long id = repo.id(Sql.INSERT_SESSION, assessmentId(), student, skillId(), lessonId(),
        previous % 2 == 0 ? "num01-assessment-set-a" : "num01-assessment-set-b", previous + 1);
    int position = 0;
    for (var question : questions) {
      repo.update(Sql.INSERT_SESSION_QUESTION,
          id, question.get("numeric_id"), question.get("version_numeric_id"), ++position);
    }
    return sessionStart(student, id);
  }

  /** Fail closed if published sets exist but cannot be proved identical to the legacy NUM-01 definitions. */
  private List<VersionedAssessmentSets.Definition> verifiedNum01Sets(long assessment, long skill, long lesson) {
    var records = repo.rows(Sql.ASSESSMENT_SETS, assessment, skill, lesson);
    var published = records.stream().filter(row -> "PUBLISHED".equals(row.get("status"))).toList();
    if (published.isEmpty()) {
      if (records.stream().anyMatch(row -> "RETIRED".equals(row.get("status"))))
        throw new IllegalStateException("Bộ câu hỏi không còn khả dụng.");
      return List.of(); // No published/retired registration: preserve the existing legacy path.
    }
    var legacy = repo.rows(Sql.LEGACY_ASSESSMENT_QUESTIONS, skill, lesson, assessment);
    if (legacy.size() != 10) throw new IllegalStateException("Không thể xác minh bộ câu hỏi.");
    var candidates = VersionedAssessmentSets.published(repo, records);
    for (String code : List.of("A", "B")) {
      var matching = candidates.stream().filter(item -> code.equals(item.set().get("set_code"))).toList();
      if (matching.isEmpty()) throw new IllegalStateException("Không thể xác minh bộ câu hỏi.");
      var candidate = matching.get(0);
      var set = candidate.set();
      if (!"PUBLISHED".equals(set.get("assessment_status")) || !Boolean.FALSE.equals(set.get("hints_allowed"))
          || !NUM01_POLICY_VERSION.equals(set.get("policy_version")) || !isOne(set.get("max_score"), 5))
        throw new IllegalStateException("Không thể xác minh chính sách kiểm tra.");
      var questions = candidate.questions();
      if (questions.size() != 5) throw new IllegalStateException("Không thể xác minh bộ câu hỏi.");
      var expected = legacy.subList("A".equals(code) ? 0 : 5, "A".equals(code) ? 5 : 10);
      String priorCode = "";
      for (int i = 0; i < questions.size(); i++) {
        var q = questions.get(i); var old = expected.get(i);
        String exerciseCode = String.valueOf(old.get("code"));
        String requiredPrefix = "A".equals(code) ? "ASMT-N01-0" : "ASMT-N01-B-0";
        if (((Number) q.get("order_index")).intValue() != i + 1
            || ((Number) old.get("order_index")).intValue() != i + ("A".equals(code) ? 1 : 6)
            || !sameId(q.get("numeric_id"), old.get("numeric_id"))
            || !sameId(q.get("version_numeric_id"), old.get("version_numeric_id"))
            || !isOne(q.get("points"), 1) || !isOne(old.get("points"), 1)
            || !Num01AssessmentManifest.matches(old)
            || !exerciseCode.startsWith(requiredPrefix) || exerciseCode.compareTo(priorCode) <= 0)
          throw new IllegalStateException("Không thể xác minh bộ câu hỏi.");
        priorCode = exerciseCode;
      }
    }
    if (published.stream().anyMatch(row -> !List.of("A", "B").contains(row.get("set_code"))))
      throw new IllegalStateException("Bộ câu hỏi chưa được xác minh.");
    return candidates;
  }

  private boolean isOne(Object number, int expected) {
    return number instanceof Number && new BigDecimal(number.toString()).compareTo(BigDecimal.valueOf(expected)) == 0;
  }
  private boolean sameId(Object left, Object right) {
    return left instanceof Number a && right instanceof Number b && a.longValue() == b.longValue();
  }

  private Map<String, Object> ownedSession(long student, long sessionId) {
    return repo.one(Sql.OWNED_SESSION, sessionId, student);
  }

  private Map<String, Object> sessionStart(long student, long sessionId) {
    var session = ownedSession(student, sessionId);
    var questions = repo.rows(Sql.SESSION_QUESTIONS, sessionId);
    var exercises = questions.stream().map(row -> repo.object(row.get("question"))).toList();
    var submitted = repo.rows(Sql.SESSION_DRAFT_IDS, sessionId)
        .stream().map(row -> String.valueOf(row.get("exercise_id"))).toList();
    var result = new LinkedHashMap<String, Object>();
    result.put("id", "session-" + sessionId);
    result.put("assessmentId", "assessment-num-01-a");
    result.put("studentId", String.valueOf(student));
    result.put("skillId", "skill-num-01");
    result.put("startedAt", timestamp(session.get("started_at")));
    result.put("status", session.get("status"));
    result.put("questionSetVersion", session.get("question_set_version"));
    result.put("exerciseVersionIds", exercises.stream().map(q -> q.get("versionId")).toList());
    result.put("totalCount", session.get("total_count"));
    result.put("attemptNumber", session.get("attempt_number"));
    result.put("exercises", exercises);
    result.put("submittedExerciseIds", submitted);
    return result;
  }

  @Transactional
  public Map<String, Object> startAssessmentAttempt(long student, String publicSessionId, String exerciseId) {
    long sessionId = numeric(publicSessionId, "session-");
    repo.one(Sql.LOCK_SESSION_ATTEMPT, sessionId, student);
    var session = ownedSession(student, sessionId);
    if (!"IN_PROGRESS".equals(session.get("status"))) throw new IllegalArgumentException("Phiên kiểm tra đã kết thúc.");
    var q = repo.one(Sql.SESSION_QUESTION, sessionId, exerciseId);
    var existing = repo.rows(Sql.EXISTING_SESSION_ATTEMPT, sessionId, q.get("exercise_id"));
    long id;
    String draft = null;
    if (existing.isEmpty()) {
      id = repo.id(Sql.INSERT_ASSESS_ATTEMPT, student, q.get("exercise_id"), q.get("exercise_version_id"),
          session.get("lesson_id"), session.get("assessment_id"), sessionId, repo.object(q.get("question")).get("representationId"));
    } else {
      id = ((Number) existing.get(0).get("id")).longValue();
      draft = (String) existing.get(0).get("answer_data");
    }
    var result = new LinkedHashMap<String, Object>();
    result.put("id", "attempt-" + id);
    result.put("exerciseId", exerciseId);
    result.put("status", "IN_PROGRESS");
    if (draft != null) result.put("answer", repo.object(draft));
    return result;
  }

  @Transactional
  public Map<String, Object> saveDraft(long student, String attemptId, JsonNode answer) {
    var attempt = ownedAttempt(student, attemptId);
    if (!"ASSESSMENT".equals(attempt.get("context")) || !"IN_PROGRESS".equals(attempt.get("status")))
      throw new IllegalArgumentException("Lượt kiểm tra không còn khả dụng.");
    long sessionId = ((Number) attempt.get("assessment_session_id")).longValue();
    repo.one(Sql.LOCK_SESSION_DRAFT, sessionId, student);
    var session = ownedSession(student, sessionId);
    if (!"IN_PROGRESS".equals(session.get("status"))) throw new IllegalArgumentException("Phiên kiểm tra đã kết thúc.");
    if (session.get("question_set_id") != null
        && ((Number) repo.one(Sql.VERSIONED_ATTEMPT_MISMATCH, sessionId).get("n")).longValue() != 0)
      throw new IllegalArgumentException("Phiên kiểm tra không hợp lệ.");
    grader.validateDraft(repo.object(attempt.get("question")), answer);
    repo.update(Sql.SAVE_DRAFT, answer.toString(), attempt.get("id"));
    return Map.of("saved", true);
  }

  @Transactional
  public Map<String, Object> complete(long student, String publicSessionId) {
    long sessionId = numeric(publicSessionId, "session-");
    repo.one(Sql.LOCK_SESSION_COMPLETE, sessionId, student);
    var session = ownedSession(student, sessionId);
    var attempts = repo.rows(Sql.SESSION_ATTEMPTS_FOR_GRADE, sessionId);
    if ("COMPLETED".equals(session.get("status"))) return assessmentResult(session, attempts);
    if (!"IN_PROGRESS".equals(session.get("status")) || (session.get("question_set_id") != null
        && ((Number) repo.one(Sql.VERSIONED_ATTEMPT_MISMATCH, sessionId).get("n")).longValue() != 0))
      throw new IllegalArgumentException("Phiên kiểm tra không hợp lệ.");
    if (attempts.size() != ((Number) session.get("total_count")).intValue()
        || attempts.stream().anyMatch(a -> a.get("answer_data") == null))
      throw new IllegalArgumentException("Em hãy lưu câu trả lời cho tất cả câu hỏi trước khi nộp bài.");
    int correct = 0;
    Set<String> representations = new HashSet<>();
    int correctDirect = 0;
    for (var attempt : attempts) {
      var answer = repo.object(attempt.get("answer_data"));
      // The grading service owns the key and all validation; this transaction rolls back on any invalid answer.
      var grading = grade(attempt, repoJson(answer));
      boolean answerCorrect = grading.correct();
      if (answerCorrect) correct++;
      var q = repo.object(attempt.get("question"));
      representations.add(String.valueOf(q.get("representationId")));
      if (answerCorrect && grading.directInteraction()) correctDirect++;
      repo.update(Sql.GRADE_SESSION_ATTEMPT,
          answerCorrect, grading.score(), grading.directInteraction(),
          repo.encode(grading.evidence()), attempt.get("id"));
      if (!answerCorrect) recordErrors(((Number) attempt.get("id")).longValue(), grading);
    }
    var evidence = new MasteryEvidenceSummary(attempts.size(), attempts.size(), correct, correctDirect, representations.size());
    String skillCode = String.valueOf(repo.one(Sql.SKILL_CODE_BY_ID, session.get("skill_id")).get("code"));
    String version = session.get("policy_version") == null ? NUM01_POLICY_VERSION : String.valueOf(session.get("policy_version"));
    var evaluation = policies.evaluate(skillCode, version, evidence);
    String level = evaluation.level();
    if (session.get("question_set_id") == null) repo.update(Sql.COMPLETE_SESSION, correct, sessionId);
    else repo.update(Sql.COMPLETE_VERSIONED_SESSION, correct, correct, sessionId);
    repo.update(Sql.INSERT_RESULT_SNAPSHOT, evaluation.policyId(), evaluation.policyVersion(), level,
        evidence.questionCount(), evidence.validCount(), correct, correctDirect, representations.size(),
        evidence.normalizedScore(), "{\"summaryVersion\":1}", sessionId);
    repo.update(Sql.UPSERT_MASTERY,
        student, session.get("skill_id"), level, evidence.normalizedScore(), attempts.size(), correctDirect);
    return assessmentResult(ownedSession(student, sessionId),
        repo.rows(Sql.SESSION_ATTEMPTS_RESULT, sessionId));
  }

  private JsonNode repoJson(Object value) {
    try { return new com.fasterxml.jackson.databind.ObjectMapper().readTree(repo.encode(value)); }
    catch (com.fasterxml.jackson.core.JsonProcessingException error) { throw new IllegalArgumentException("Câu trả lời chưa hợp lệ."); }
  }

  private Map<String, Object> assessmentResult(Map<String, Object> session, List<Map<String, Object>> attempts) {
    var snapshots = repo.rows(Sql.RESULT_SNAPSHOT, session.get("id"));
    if (!snapshots.isEmpty()) {
      var snapshot = snapshots.get(0);
      int correct = ((Number) snapshot.get("correct_count")).intValue();
      int independent = ((Number) snapshot.get("independent_correct_count")).intValue();
      return Map.of("sessionId", "session-" + session.get("id"), "assessmentId", "assessment-num-01-a",
          "correctCount", correct, "total", snapshot.get("question_count"), "countedEvidence", independent >= 2,
          "mastery", snapshot.get("mastery_level"), "recommendation", correct >= 4 ? "Em đã hoàn thành bài kiểm tra!" : "Em hãy luyện thêm rồi thử lại nhé.");
    }
    // Legacy display only: no verified historical policy/result exists, and no snapshot is fabricated.
    if (session.get("policy_version") != null && !NUM01_POLICY_VERSION.equals(session.get("policy_version")))
      throw new IllegalStateException("Chính sách kiểm tra chưa được hỗ trợ.");
    int correct = ((Number) session.get("correct_count")).intValue();
    int correctDirect = (int) attempts.stream().filter(a -> Boolean.TRUE.equals(a.get("is_correct")))
        .filter(a -> {
          var q = repo.object(a.get("question"));
          return !"MULTIPLE_CHOICE".equals(q.get("type")) && Boolean.TRUE.equals(a.get("counted_evidence"));
        }).count();
    int representations = (int) attempts.stream().map(a -> repo.object(a.get("question")).get("representationId")).distinct().count();
    String level = masteryPolicy.evaluate(correct, attempts.size(), correctDirect, representations);
    return Map.of("sessionId", "session-" + session.get("id"), "assessmentId", "assessment-num-01-a",
        "correctCount", correct, "total", session.get("total_count"),
        "countedEvidence", correctDirect >= 2,
        "mastery", level, "recommendation", correct >= 4 ? "Em đã hoàn thành bài kiểm tra!" : "Em hãy luyện thêm rồi thử lại nhé.");
  }

  public Map<String, Object> latestAssessmentResult(long student, String lessonId) {
    var sessions = repo.rows(Sql.LATEST_SESSION, student, lessonId(lessonId));
    if (sessions.isEmpty()) throw new IllegalArgumentException("Chưa có kết quả kiểm tra.");
    var session = sessions.get(0);
    var attempts = repo.rows(Sql.LATEST_ATTEMPTS,
        session.get("id"));
    return assessmentResult(session, attempts);
  }

  public Map<String, Object> mastery(long student, String publicSkillId) {
    if (!"skill-num-01".equals(publicSkillId)) throw new IllegalArgumentException("Không tìm thấy kỹ năng.");
    var rows = repo.rows(Sql.MASTERY, student, skillId());
    var result = new LinkedHashMap<String, Object>();
    result.put("studentId", String.valueOf(student));
    result.put("skillId", publicSkillId);
    result.put("level", rows.isEmpty() ? "NOT_STARTED" : rows.get(0).get("mastery_level"));
    result.put("attemptCount", rows.isEmpty() ? 0 : rows.get(0).get("attempt_count"));
    if (!rows.isEmpty() && rows.get(0).get("last_assessed_at") != null)
      result.put("lastAssessedAt", timestamp(rows.get(0).get("last_assessed_at")));
    return result;
  }
}
