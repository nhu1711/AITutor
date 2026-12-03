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
import java.time.Instant;
import java.util.Date;
import org.springframework.stereotype.Service;
import org.springframework.context.annotation.Profile;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class StudentLearningService {
  private final LearningRepository repo;
  private final CurriculumLearningService curriculum;
  private final Num01Grader grader;
  private final Num01MasteryPolicy masteryPolicy;
  private final Num01Evidence evidence;

  public StudentLearningService(LearningRepository repo, CurriculumLearningService curriculum, Num01Grader grader,
      Num01MasteryPolicy masteryPolicy, Num01Evidence evidence) {
    this.repo = repo;
    this.curriculum = curriculum;
    this.grader = grader;
    this.masteryPolicy = masteryPolicy;
    this.evidence = evidence;
  }

  public long student(HttpSession session) { return curriculum.student(session); }

  private long numeric(String id, String prefix) {
    if (!id.startsWith(prefix)) throw new IllegalArgumentException("ID không hợp lệ.");
    try { return Long.parseLong(id.substring(prefix.length())); }
    catch (NumberFormatException error) { throw new IllegalArgumentException("ID không hợp lệ."); }
  }

  private long lessonId() { return repo.id(Sql.LESSON_ID); }
  private long skillId() { return repo.id(Sql.SKILL_ID); }
  private long assessmentId() { return repo.id(Sql.ASSESSMENT_ID); }
  private String timestamp(Object value) { return String.valueOf(value); }

  private Map<String, Object> ownedAttempt(long student, String attemptId) {
    var row = repo.one(Sql.OWNED_ATTEMPT,
        numeric(attemptId, "attempt-"), student);
    return row;
  }

  @Transactional
  public Map<String, Object> openPractice(long student, String exerciseId, String lessonId, boolean restart) {
    curriculum.lesson(lessonId);
    var exercise = repo.exercise(exerciseId);
    long exerciseNumeric = ((Number) exercise.get("numeric_id")).longValue();
    long versionNumeric = ((Number) exercise.get("version_numeric_id")).longValue();
    if (repo.rows(Sql.PRACTICE_LINK,
        lessonId(), exerciseNumeric).isEmpty()) throw new IllegalArgumentException("Bài tập không thuộc bài học.");
    repo.one(Sql.LOCK_STUDENT_OPEN, student);
    var existing = repo.rows(Sql.ACTIVE_PRACTICE, student, exerciseNumeric);
    if (!existing.isEmpty()) {
      var current = ownedAttempt(student, "attempt-" + existing.get(0).get("id"));
      if (current.get("assignment_id") != null) {
        if (restart) throw new IllegalArgumentException("Hãy hoàn tất bài được giao trước.");
        checkAssignedWindow(current.get("assignment_id"));
      }
    }
    if (restart && !existing.isEmpty()) {
      repo.update(Sql.ABANDON_PRACTICE, existing.get(0).get("id"));
      existing = List.of();
    }
    var progress = progressOrNull(student, exerciseId);
    if (!restart && progress != null && existing.isEmpty()) return Map.of("progress", progress);
    long id;
    if (existing.isEmpty()) {
      int next = ((Number) repo.one(Sql.PRACTICE_ATTEMPT_COUNT, student, exerciseNumeric).get("n")).intValue() + 1;
      id = repo.id(Sql.INSERT_PRACTICE, student, exerciseNumeric, versionNumeric, lessonId(), next,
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

  private boolean grade(Map<String, Object> exercise, JsonNode answer) {
    var q = repo.object(exercise.get("question"));
    var key = repo.object(exercise.get("answer_key") == null ? exercise.get("answer") : exercise.get("answer_key"));
    return grader.grade(q, key, answer);
  }

  private Map<String, Object> result(Map<String, Object> attempt) {
    boolean correct = Boolean.TRUE.equals(attempt.get("is_correct"));
    return Map.of("attemptId", "attempt-" + attempt.get("id"), "correct", correct,
        "feedback", correct ? "Chính xác." : "Sai rồi, em thử lại nhé.");
  }

  private void checkAssignedWindow(Object assignmentId) {
    if (!(assignmentId instanceof Number number)) return;
    var gate = repo.one(Sql.ASSIGNMENT_GATE, number.longValue());
    if (!"PUBLISHED".equals(gate.get("status")))
      throw new IllegalArgumentException("Bài được giao không còn khả dụng.");
    if (gate.get("due_at") instanceof Date due && !due.toInstant().isAfter(Instant.now()))
      throw new IllegalArgumentException("Bài được giao đã hết hạn.");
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
    checkAssignedWindow(attempt.get("assignment_id"));
    boolean correct = grade(attempt, answer);
    var observation = evidence.observe(repo.object(attempt.get("question")), answer);
    repo.update(Sql.SUBMIT_PRACTICE, answer.toString(), correct, correct ? 1 : 0,
        observation.directInteraction(), repo.encode(observation.detail()), attempt.get("id"));
    if (!correct) recordErrors(((Number) attempt.get("id")).longValue(), observation);
    if (attempt.get("assignment_id") instanceof Number assigned)
      repo.update(Sql.UPDATE_ASSIGNMENT_PRACTICE_PROGRESS, assigned.longValue(), student);
    return result(ownedAttempt(student, runId));
  }

  private void recordErrors(long attemptId, Num01Evidence.Observation observation) {
    for (var code : observation.errorCodes()) repo.update(Sql.INSERT_ERROR_EVIDENCE, attemptId, code, attemptId);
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
    curriculum.lesson(lessonId);
    var rows = repo.rows(Sql.PRACTICE_SUMMARY_EXERCISES, student, lessonId());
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
    checkAssignedWindow(attempt.get("assignment_id"));
    repo.one(Sql.LOCK_HINT_ATTEMPT, attempt.get("id"));
    attempt = ownedAttempt(student, runId);
    if (!"PRACTICE".equals(attempt.get("context")) || !"IN_PROGRESS".equals(attempt.get("status")))
      throw new IllegalArgumentException("Gợi ý không khả dụng.");
    checkAssignedWindow(attempt.get("assignment_id"));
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
    if (!existing.isEmpty()) {
      long existingId = ((Number) existing.get(0).get("id")).longValue();
      checkAssignedWindow(ownedSession(student, existingId).get("assignment_id"));
      return sessionStart(student, existingId);
    }
    int previous = ((Number) repo.one(Sql.SESSION_COUNT, student, assessmentId()).get("n")).intValue();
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

  private Map<String, Object> ownedSession(long student, long sessionId) {
    return repo.one(Sql.OWNED_SESSION, sessionId, student);
  }

  public Map<String, Object> resumeSession(long student, long sessionId) {
    return sessionStart(student, sessionId);
  }

  private Map<String, Object> sessionStart(long student, long sessionId) {
    var session = ownedSession(student, sessionId);
    var questions = repo.rows(Sql.SESSION_QUESTIONS, sessionId);
    var exercises = questions.stream().map(row -> repo.object(row.get("question"))).toList();
    var submitted = repo.rows(Sql.SESSION_DRAFT_IDS, sessionId)
        .stream().map(row -> String.valueOf(row.get("exercise_id"))).toList();
    var result = new LinkedHashMap<String, Object>();
    result.put("id", "session-" + sessionId);
    result.put("assessmentId", publicAssessmentId(session));
    result.put("studentId", String.valueOf(student));
    result.put("skillId", publicSkillId(session));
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
    checkAssignedWindow(session.get("assignment_id"));
    var q = repo.one(Sql.SESSION_QUESTION, sessionId, exerciseId);
    var existing = repo.rows(Sql.EXISTING_SESSION_ATTEMPT, sessionId, q.get("exercise_id"));
    long id;
    String draft = null;
    if (existing.isEmpty()) {
      id = repo.id(Sql.INSERT_ASSESS_ATTEMPT, student, q.get("exercise_id"), q.get("exercise_version_id"),
          session.get("lesson_id"), session.get("assessment_id"), sessionId,
          session.get("assignment_id"), repo.object(q.get("question")).get("representationId"));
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
    checkAssignedWindow(session.get("assignment_id"));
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
    checkAssignedWindow(session.get("assignment_id"));
    if (attempts.size() != ((Number) session.get("total_count")).intValue()
        || attempts.stream().anyMatch(a -> a.get("answer_data") == null))
      throw new IllegalArgumentException("Em hãy lưu câu trả lời cho tất cả câu hỏi trước khi nộp bài.");
    int correct = 0;
    Set<String> representations = new HashSet<>();
    int correctDirect = 0;
    for (var attempt : attempts) {
      var answer = repo.object(attempt.get("answer_data"));
      // The grading service owns the key and all validation; this transaction rolls back on any invalid answer.
      boolean answerCorrect = grade(attempt, repoJson(answer));
      if (answerCorrect) correct++;
      var q = repo.object(attempt.get("question"));
      representations.add(String.valueOf(q.get("representationId")));
      var observation = evidence.observe(q, repoJson(answer));
      if (answerCorrect && observation.directInteraction()) correctDirect++;
      repo.update(Sql.GRADE_SESSION_ATTEMPT,
          answerCorrect, answerCorrect ? 1 : 0, observation.directInteraction(),
          repo.encode(observation.detail()), attempt.get("id"));
      if (!answerCorrect) recordErrors(((Number) attempt.get("id")).longValue(), observation);
    }
    String level = masteryPolicy.evaluate(correct, attempts.size(), correctDirect, representations.size());
    repo.update(Sql.COMPLETE_SESSION, correct, sessionId);
    repo.update(Sql.UPSERT_MASTERY,
        student, session.get("skill_id"), level, correct / (double) attempts.size(), attempts.size(), correctDirect);
    if (session.get("assignment_id") instanceof Number assigned)
      repo.update(Sql.UPDATE_ASSIGNMENT_ASSESSMENT_PROGRESS, assigned.longValue(), student);
    return assessmentResult(ownedSession(student, sessionId),
        repo.rows(Sql.SESSION_ATTEMPTS_RESULT, sessionId));
  }

  private JsonNode repoJson(Object value) {
    try { return new com.fasterxml.jackson.databind.ObjectMapper().readTree(repo.encode(value)); }
    catch (com.fasterxml.jackson.core.JsonProcessingException error) { throw new IllegalArgumentException("Câu trả lời chưa hợp lệ."); }
  }

  private Map<String, Object> assessmentResult(Map<String, Object> session, List<Map<String, Object>> attempts) {
    int correct = ((Number) session.get("correct_count")).intValue();
    int correctDirect = (int) attempts.stream().filter(a -> Boolean.TRUE.equals(a.get("is_correct")))
        .filter(a -> {
          var q = repo.object(a.get("question"));
          return !"MULTIPLE_CHOICE".equals(q.get("type")) && Boolean.TRUE.equals(a.get("counted_evidence"));
        }).count();
    int representations = (int) attempts.stream().map(a -> repo.object(a.get("question")).get("representationId")).distinct().count();
    String level = masteryPolicy.evaluate(correct, attempts.size(), correctDirect, representations);
    return Map.of("sessionId", "session-" + session.get("id"), "assessmentId", publicAssessmentId(session),
        "correctCount", correct, "total", session.get("total_count"),
        "countedEvidence", correctDirect >= 2,
        "mastery", level, "recommendation", correct >= 4 ? "Em đã hoàn thành bài kiểm tra!" : "Em hãy luyện thêm rồi thử lại nhé.");
  }

  private String publicAssessmentId(Map<String, Object> session) {
    if (session.get("assignment_id") == null) return "assessment-num-01-a";
    return String.valueOf(repo.one(Sql.ASSESSMENT_CODE, session.get("assessment_id")).get("code"));
  }

  private String publicSkillId(Map<String, Object> session) {
    if (session.get("assignment_id") == null) return "skill-num-01";
    return "skill-" + String.valueOf(repo.one(Sql.SKILL_CODE, session.get("skill_id")).get("code")).toLowerCase();
  }

  public Map<String, Object> latestAssessmentResult(long student, String lessonId) {
    curriculum.lesson(lessonId);
    var sessions = repo.rows(Sql.LATEST_SESSION, student, lessonId());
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
