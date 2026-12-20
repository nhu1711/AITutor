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
import java.time.Instant;
import java.util.Date;
import org.springframework.stereotype.Service;
import org.springframework.context.annotation.Profile;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class StudentLearningService {
  // This policy identifier denotes the unchanged NUM-01 policy; future policies must use a new implementation.
  private static final String NUM01_POLICY_VERSION = "num01-v1";
  public record PinnedQuestion(long exerciseId, long versionId, int orderIndex) {}
  public record ResolvedAssessmentSet(long questionSetId, long skillId, long lessonId,
      String skillCode, String setCode, int versionNumber, String policyVersion,
      BigDecimal maxScore, List<PinnedQuestion> questions) {}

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

  private String practiceLesson(Map<String, Object> question) {
    var added=CurriculumLearningService.ADDED_SKILLS.stream().filter(s -> s.publicSkill().equals(practiceSkill(question))).findFirst();
    if(added.isPresent()) return added.get().publicLesson();
    return switch (practiceSkill(question)) {
      case "skill-num-02" -> CurriculumLearningService.NUM02_LESSON_ID;
      case "skill-num-03" -> CurriculumLearningService.NUM03_LESSON_ID;
      case "skill-num-04" -> "lesson-num-order";
      case "skill-num-05", "skill-num-06", "skill-num-07", "skill-num-08", "skill-num-09", "skill-num-10",
           "skill-num-11", "skill-num-12", "skill-num-13", "skill-num-14", "skill-num-15", "skill-num-16" ->
          "lesson-num-" + practiceSkill(question).substring("skill-num-".length());
      default -> "lesson-num-count";
    };
  }
  private String practiceSkill(Map<String, Object> question) {
    var skill = question.get("skillId");
    if (skill == null || "skill-num-01".equals(skill)) return "skill-num-01"; // Legacy NUM-01 mocks.
    if (CurriculumLearningService.ADDED_SKILLS.stream().anyMatch(s -> s.publicSkill().equals(skill))) return String.valueOf(skill);
    if (List.of("skill-num-02", "skill-num-03", "skill-num-04", "skill-num-05", "skill-num-06", "skill-num-07", "skill-num-08",
        "skill-num-09", "skill-num-10", "skill-num-11", "skill-num-12", "skill-num-13", "skill-num-14", "skill-num-15", "skill-num-16").contains(skill)) return String.valueOf(skill);
    throw new IllegalStateException("Kỹ năng luyện tập chưa được hỗ trợ.");
  }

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
    if (!existing.isEmpty()) {
      long existingId = ((Number) existing.get(0).get("id")).longValue();
      var current = ownedAttempt(student, "attempt-" + existingId);
      if (current.get("assignment_id") != null) {
        repo.update(Sql.ABANDON_PRACTICE, existingId);
        existing = List.of();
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
    result.put("lessonId", practiceLesson(q));
    result.put("skillId", practiceSkill(q));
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

  private boolean isAssignedWindowClosed(Object assignmentId) {
    if (!(assignmentId instanceof Number number)) return false;
    var gate = repo.one(Sql.ASSIGNMENT_GATE, number.longValue());
    if (!"PUBLISHED".equals(gate.get("status"))) return true;
    return gate.get("due_at") instanceof Date due && !due.toInstant().isAfter(Instant.now());
  }

  public boolean abandonIfExpiredAssignmentSession(long student, long sessionId) {
    var session = ownedSession(student, sessionId);
    if (!isAssignedWindowClosed(session.get("assignment_id"))) return false;
    repo.update(Sql.ABANDON_SESSION_ATTEMPTS, sessionId);
    repo.update(Sql.ABANDON_SESSION, sessionId);
    return true;
  }

  public void abandonPracticeAttempt(long student, long attemptId) {
    ownedAttempt(student, "attempt-" + attemptId);
    repo.update(Sql.ABANDON_PRACTICE, attemptId);
  }

  private void checkAssignedWindow(Object assignmentId) {
    if (!(assignmentId instanceof Number number)) return;
    var gate = repo.one(Sql.ASSIGNMENT_GATE, number.longValue());
    if (gate.get("due_at") instanceof Date due && !due.toInstant().isAfter(Instant.now()))
      throw new IllegalArgumentException("Bài được giao đã hết hạn.");
    // Closing an assignment prevents new work, but an already-owned in-progress
    // Attempt/AssessmentSession remains submittable against its pinned version only
    // while its original deadline is still open.
    if ("CLOSED".equals(gate.get("status"))) return;
    if (!"PUBLISHED".equals(gate.get("status")))
      throw new IllegalArgumentException("Bài được giao không còn khả dụng.");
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
    var result = grade(attempt, answer);
    repo.update(Sql.SUBMIT_PRACTICE, answer.toString(), result.correct(), result.score(),
        result.directInteraction(), repo.encode(result.evidence()), attempt.get("id"));
    if (!result.correct()) recordErrors(((Number) attempt.get("id")).longValue(), result);
    if (attempt.get("assignment_id") instanceof Number assigned)
      repo.update(Sql.UPDATE_ASSIGNMENT_PRACTICE_PROGRESS, assigned.longValue(), student);
    return result(ownedAttempt(student, runId));
  }

  private void recordErrors(long attemptId, GradingDispatcher.Result result) {
    for (var code : result.errorCodes())
      repo.update(Sql.INSERT_ERROR_EVIDENCE, attemptId, result.errorConfidence(), code, attemptId);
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
    progress.put("lessonId", practiceLesson(q));
    progress.put("skillId", practiceSkill(q));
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

  public Map<String, Object> completedPractice(long student, String lessonId) {
    var exerciseIds = repo.rows(Sql.COMPLETED_PRACTICE_IDS, student, lessonId(lessonId)).stream()
        .map(row -> String.valueOf(row.get("exercise_id"))).toList();
    return Map.of("exerciseIds", exerciseIds);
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
    if ("assessment-skill-num-02".equals(publicAssessmentId)) return startRecognitionSession(student, false);
    if ("assessment-skill-num-03".equals(publicAssessmentId)) return startRecognitionSession(student, true);
    var added = CurriculumLearningService.ADDED_SKILLS.stream().filter(s -> s.assessmentId().equals(publicAssessmentId)).findFirst();
    if (added.isPresent()) return startAddedSession(student, added.get());
    if (!"assessment-num-01-a".equals(publicAssessmentId)) throw new IllegalArgumentException("Không tìm thấy bài kiểm tra.");
    repo.one(Sql.LOCK_STUDENT_ASSESS, student);
    var existing = repo.rows(Sql.ACTIVE_ASSESS, student, assessmentId());
    if (!existing.isEmpty()) {
      long existingId = ((Number) existing.get(0).get("id")).longValue();
      if (!abandonIfExpiredAssignmentSession(student, existingId)) {
        return sessionStart(student, existingId);
      }
    }
    int previous = ((Number) repo.one(Sql.SESSION_COUNT, student, assessmentId()).get("n")).intValue();
    var sets = verifiedNum01Sets(assessmentId(), skillId(), lessonId());
    if (!sets.isEmpty()) {
      var selected = sets.get(0);
      var set = selected.set();
      String setVersion = "num01-assessment-set-" + String.valueOf(set.get("set_code")).toLowerCase(java.util.Locale.ROOT);
      long session = repo.id(Sql.INSERT_VERSIONED_SESSION, assessmentId(), student, skillId(), lessonId(),
          setVersion, previous + 1, selected.questions().size(), set.get("id"), set.get("policy_version"), set.get("max_score"));
      for (var question : selected.questions()) repo.update(Sql.INSERT_SESSION_QUESTION, session,
          question.get("numeric_id"), question.get("version_numeric_id"), question.get("order_index"));
      return sessionStart(student, session);
    }
    String prefix = "ASMT-N01-0";
    var questions = repo.exercises(Sql.ASSESSMENT_SET_CLAUSE, prefix + "%");
    if (questions.size() != 5) throw new IllegalStateException("Thiếu bộ câu hỏi NUM-01.");
    long id = repo.id(Sql.INSERT_SESSION, assessmentId(), student, skillId(), lessonId(),
        "num01-assessment-set-a", previous + 1);
    int position = 0;
    for (var question : questions) {
      repo.update(Sql.INSERT_SESSION_QUESTION,
          id, question.get("numeric_id"), question.get("version_numeric_id"), ++position);
    }
    return sessionStart(student, id);
  }

  private Map<String, Object> startAddedSession(long student, CurriculumLearningService.AddedSkill skill) {
    var ids=repo.rows(Sql.ASSESSMENT_BY_CODES,skill.lessonCode(),skill.skillCode());
    if(ids.size()!=1) throw new IllegalStateException("Không thể xác định bài kiểm tra.");
    var row=ids.get(0); long assessment=((Number)row.get("id")).longValue();
    long skillId=((Number)row.get("skill_id")).longValue(), lessonId=((Number)row.get("lesson_id")).longValue();
    repo.one(Sql.LOCK_STUDENT_ASSESS,student);
    var active=repo.rows(Sql.ACTIVE_ASSESS,student,assessment);
    if(!active.isEmpty()) {
      long activeId=((Number)active.get(0).get("id")).longValue();
      if(!abandonIfExpiredAssignmentSession(student,activeId)) return sessionStart(student,activeId);
    }
    int previous=((Number)repo.one(Sql.SESSION_COUNT,student,assessment).get("n")).intValue();
    var records=repo.rows(Sql.ASSESSMENT_SETS,assessment,skillId,lessonId);
    var sets=VersionedAssessmentSets.published(repo,selectedRecords(records,assessment,skillId,lessonId));
    if(sets.size()!=1) throw new IllegalStateException("Bộ câu hỏi chưa được công bố.");
    var selected=sets.get(0); validateAddedSet(skill,selected);
    var set=selected.set();
    long session=repo.id(Sql.INSERT_VERSIONED_SESSION,assessment,student,skillId,lessonId,
        skill.assessmentId()+"-set-"+String.valueOf(set.get("set_code")).toLowerCase(java.util.Locale.ROOT),
        previous+1,5,set.get("id"),set.get("policy_version"),set.get("max_score"));
    for(var q:selected.questions()) repo.update(Sql.INSERT_SESSION_QUESTION,session,q.get("numeric_id"),q.get("version_numeric_id"),q.get("order_index"));
    return sessionStart(student,session);
  }

  private void validateAddedSet(CurriculumLearningService.AddedSkill skill, VersionedAssessmentSets.Definition selected) {
    var set=selected.set();
    String policy=String.valueOf(set.get("policy_version"));
    if(!"PUBLISHED".equals(set.get("assessment_status")) || !Boolean.FALSE.equals(set.get("hints_allowed"))
        || !policies.supports(skill.skillCode(), policy) || !isOne(set.get("max_score"),5) || selected.questions().size()!=5)
      throw new IllegalStateException("Bộ câu hỏi chưa hợp lệ.");
    var counts=new java.util.HashMap<String,Integer>();
    for(var item:selected.questions()) {
      if(!isOne(item.get("points"),1)) throw new IllegalStateException("Điểm kiểm tra chưa hợp lệ.");
      var exercise=repo.exerciseByVersion(((Number)item.get("version_numeric_id")).longValue());
      var q=repo.object(exercise.get("question")); var key=repo.object(exercise.get("answer"));
      if(!skill.publicSkill().equals(q.get("skillId")) || !(q.get("id") instanceof String) || !(q.get("representationId") instanceof String))
        throw new IllegalStateException("Câu hỏi chưa hợp lệ.");
      String type=String.valueOf(q.get("type")); counts.merge(type,1,Integer::sum);
      if (("SPEAK_NUMBER".equals(type) || "WRITE_NUMBER".equals(type)) && !sameId(q.get("displayedNumber"),key.get("value")))
        throw new IllegalStateException("Số hiển thị và đáp án không khớp.");
      var answer=new LinkedHashMap<String,Object>(); answer.put("type",type);
      switch(type) {
        case "MULTIPLE_CHOICE" -> answer.put("optionId",key.get("optionId"));
        case "DRAG_DROP" -> {
          if(!(q.get("objects") instanceof List<?> objects) || !(key.get("count") instanceof Number n) || n.intValue()<0 || n.intValue()>objects.size()) throw new IllegalStateException("Câu hỏi chưa hợp lệ.");
          answer.put("itemIds",objects.subList(0,n.intValue()).stream().map(o -> ((Map<?,?>)o).get("id")).toList());
        }
        case "FILL_BLANK" -> answer.put("value",key.get("value"));
        case "ORDERING" -> answer.put("numbers",key.get("numbers"));
        case "MATCHING" -> answer.put("pairs",key.get("pairs"));
        case "SORTING" -> answer.put("categoryByObjectId",key.get("categoryByObjectId"));
        case "PLACE_VALUE" -> { answer.put("tens",key.get("tens")); answer.put("units",key.get("units")); }
        case "OPS_ACTIVITY" -> answer.putAll(correctOperationsAnswer(q,key));
        case "SPEAK_NUMBER" -> answer.put("transcript",String.valueOf(key.get("value")));
        case "WRITE_NUMBER" -> answer.put("recognizedValue",String.valueOf(key.get("value")));
        default -> throw new IllegalStateException("Dạng câu hỏi chưa được hỗ trợ.");
      }
      if(!grader.grade(q,key,repoJson(answer)).correct()) throw new IllegalStateException("Đáp án chưa hợp lệ.");
    }
    Map<String,Integer> expected=switch(skill.skillCode()) {
      case "NUM-04" -> Map.of("FILL_BLANK",3,"ORDERING",2);
      case "NUM-05" -> Map.of("MULTIPLE_CHOICE",4,"DRAG_DROP",1);
      case "NUM-06" -> Map.of("SPEAK_NUMBER",5);
      case "NUM-07" -> Map.of("WRITE_NUMBER",3,"MATCHING",2);
      case "NUM-08" -> Map.of("DRAG_DROP",3,"SORTING",2);
      case "NUM-09" -> Map.of("SORTING",3,"MATCHING",2);
      case "NUM-10" -> Map.of("PLACE_VALUE",5);
      case "NUM-11" -> Map.of("PLACE_VALUE",2,"FILL_BLANK",3);
      case "NUM-12" -> Map.of("MULTIPLE_CHOICE",3,"MATCHING",2);
      case "NUM-13" -> Map.of("WRITE_NUMBER",5);
      case "NUM-14" -> Map.of("MULTIPLE_CHOICE",5);
      case "NUM-15" -> Map.of("MULTIPLE_CHOICE",3,"ORDERING",2);
      case "NUM-16" -> Map.of("ORDERING",5);
      case "OPS-03", "OPS-04" -> Map.of("MATCHING",3,"OPS_ACTIVITY",2);
      case "OPS-01", "OPS-02", "OPS-05", "OPS-06", "OPS-07", "OPS-08", "OPS-09" -> Map.of("OPS_ACTIVITY",5);
      default -> throw new IllegalStateException("Kỹ năng chưa được hỗ trợ.");
    };
    if(!expected.equals(counts)) throw new IllegalStateException("Cấu trúc bộ câu hỏi chưa hợp lệ.");
  }

  private Map<String,Object> correctOperationsAnswer(Map<String,Object> q, Map<String,Object> key) {
    var question=repoJson(q); var config=question.path("operations"); String mode=config.path("mode").asText();
    int left=config.path("left").asInt(), right=config.path("right").asInt();
    if(!config.path("left").isIntegralNumber() || !config.path("right").isIntegralNumber() || left<0 || left>10 || right<0 || right>10 || !(key.get("value") instanceof Number))
      throw new IllegalStateException("Cấu hình phép tính chưa hợp lệ.");
    var selected=new java.util.ArrayList<String>();
    if(List.of("ADD_OBJECTS","REMOVE_OBJECTS","GROUP_SPLIT").contains(mode)) for(int i=1;i<=right;i++) selected.add("item-"+i);
    var cells=new java.util.ArrayList<Object>();
    for(int i=0;i<10;i++) cells.add("TEN_FRAME".equals(mode) ? i<left ? "A" : i<left+right ? "B" : null : null);
    int value=((Number)key.get("value")).intValue();
    if("CHOICE".equals(mode)) {
      value=-1; var options=question.path("options");
      for(int i=0;i<options.size();i++) if(options.get(i).path("id").asText().equals(key.get("optionId"))) value=i;
    }
    var result=new LinkedHashMap<String,Object>(); result.put("selectedIds",selected); result.put("cells",cells);
    result.put("position","NUMBER_LINE".equals(mode) ? key.get("value") : left);
    result.put("jumps","NUMBER_LINE".equals(mode) ? right : 0); result.put("value",value);
    return result;
  }

  private Map<String, Object> startRecognitionSession(long student, boolean writing) {
    String skillCode = writing ? CurriculumLearningService.NUM03_SKILL_CODE : CurriculumLearningService.NUM02_SKILL_CODE;
    String publicSkill = writing ? "skill-num-03" : "skill-num-02";
    String policy = writing ? "num03-v1" : "num02-v1";
    String exerciseType = writing ? "WRITE_NUMBER" : "SPEAK_NUMBER";
    long lesson = lessonId(writing ? CurriculumLearningService.NUM03_LESSON_ID : CurriculumLearningService.NUM02_LESSON_ID);
    long skill = repo.id(Sql.SKILL_ID_BY_CODE, skillCode);
    var ids = repo.rows(Sql.ASSESSMENT_ID_BY_LESSON_SKILL, writing ? "Kiểm tra viết/chọn ký hiệu số từ 0 đến 10" : "Kiểm tra đọc số từ 0 đến 10",
        writing ? CurriculumLearningService.NUM03_LESSON_CODE : CurriculumLearningService.NUM02_LESSON_CODE, skillCode);
    if (ids.size() != 1) throw new IllegalStateException("Không thể xác định bài kiểm tra.");
    long assessment = ((Number) ids.get(0).get("id")).longValue();
    repo.one(Sql.LOCK_STUDENT_ASSESS, student);
    var active = repo.rows(Sql.ACTIVE_ASSESS, student, assessment);
    if (!active.isEmpty()) {
      long activeId = ((Number) active.get(0).get("id")).longValue();
      if (!abandonIfExpiredAssignmentSession(student, activeId)) return sessionStart(student, activeId);
    }
    int previous = ((Number) repo.one(Sql.SESSION_COUNT, student, assessment).get("n")).intValue();
    var records = repo.rows(Sql.ASSESSMENT_SETS, assessment, skill, lesson);
    var sets = VersionedAssessmentSets.published(repo, selectedRecords(records, assessment, skill, lesson));
    if (sets.isEmpty()) throw new IllegalStateException("Bộ câu hỏi chưa được công bố.");
    validateRecognitionSets(sets, publicSkill, policy, exerciseType);
    var selected = sets.get(0); var set = selected.set();
    long session = repo.id(Sql.INSERT_VERSIONED_SESSION, assessment, student, skill, lesson,
        (writing ? "num03-assessment-set-" : "num02-assessment-set-") + String.valueOf(set.get("set_code")).toLowerCase(java.util.Locale.ROOT),
        previous + 1, 11, set.get("id"), set.get("policy_version"), set.get("max_score"));
    for (var question : selected.questions()) repo.update(Sql.INSERT_SESSION_QUESTION, session,
        question.get("numeric_id"), question.get("version_numeric_id"), question.get("order_index"));
    return sessionStart(student, session);
  }

  private void validateRecognitionSets(List<VersionedAssessmentSets.Definition> sets, String publicSkill,
      String policy, String exerciseType) {
    for (var candidate : sets) {
      var set = candidate.set();
      if (!"PUBLISHED".equals(set.get("assessment_status")) || !Boolean.FALSE.equals(set.get("hints_allowed"))
          || !policy.equals(set.get("policy_version")) || !isOne(set.get("max_score"), 11)
          || candidate.questions().size() != 11) throw new IllegalStateException("Bộ câu hỏi chưa hợp lệ.");
      var numbers = new HashSet<Integer>();
      Integer previousNumber = null;
      for (var item : candidate.questions()) {
        if (!isOne(item.get("points"), 1)) throw new IllegalStateException("Điểm kiểm tra chưa hợp lệ.");
        var exercise = repo.exerciseByVersion(((Number) item.get("version_numeric_id")).longValue());
        var question = repo.object(exercise.get("question")); var key = repo.object(exercise.get("answer"));
        if (!exerciseType.equals(question.get("type")) || !publicSkill.equals(question.get("skillId"))
            || !(question.get("displayedNumber") instanceof Number n) || !(key.get("value") instanceof Number k)
            || n.intValue() != k.intValue() || n.intValue() < 0 || n.intValue() > 10
            || !numbers.add(n.intValue()) || (previousNumber != null && Math.abs(previousNumber - n.intValue()) == 1))
          throw new IllegalStateException("Câu hỏi chưa hợp lệ.");
        previousNumber = n.intValue();
      }
    }
  }

  /** Resolve and verify the active published question set selected for a system assessment. */
  public ResolvedAssessmentSet resolvePublishedSet(long assessmentId) {
    var scopes = repo.rows(Sql.ASSESSMENT_SET_SCOPE, assessmentId);
    if (scopes.isEmpty()) return null;
    if (scopes.size() != 1) throw new IllegalStateException("Không thể xác định bộ câu hỏi của bài đánh giá.");
    var scope = scopes.get(0);
    long skill = ((Number) scope.get("skill_id")).longValue();
    long lesson = ((Number) scope.get("lesson_id")).longValue();
    String skillCode = String.valueOf(scope.get("skill_code"));
    VersionedAssessmentSets.Definition selected;
    if ("NUM-01".equals(skillCode)) {
      var sets = verifiedNum01Sets(assessmentId, skill, lesson);
      if (sets.isEmpty()) return null;
      selected = sets.get(0);
    } else if ("NUM-02".equals(skillCode) || "NUM-03".equals(skillCode)) {
      boolean writing = "NUM-03".equals(skillCode);
      var records = repo.rows(Sql.ASSESSMENT_SETS, assessmentId, skill, lesson);
      var sets = VersionedAssessmentSets.published(repo, selectedRecords(records, assessmentId, skill, lesson));
      if (sets.isEmpty()) throw new IllegalStateException("Bộ câu hỏi chưa được công bố.");
      validateRecognitionSets(sets, writing ? "skill-num-03" : "skill-num-02",
          writing ? "num03-v1" : "num02-v1", writing ? "WRITE_NUMBER" : "SPEAK_NUMBER");
      selected = sets.get(0);
    } else {
      var added = CurriculumLearningService.ADDED_SKILLS.stream()
          .filter(item -> item.skillCode().equals(skillCode)).findFirst()
          .orElseThrow(() -> new IllegalStateException("Kỹ năng chưa được hỗ trợ."));
      var records = repo.rows(Sql.ASSESSMENT_SETS, assessmentId, skill, lesson);
      var sets = VersionedAssessmentSets.published(repo, selectedRecords(records, assessmentId, skill, lesson));
      if (sets.size() != 1) throw new IllegalStateException("Bộ câu hỏi chưa được công bố.");
      validateAddedSet(added, sets.get(0));
      selected = sets.get(0);
    }
    var set = selected.set();
    var pinned = selected.questions().stream().map(q -> new PinnedQuestion(
        ((Number) q.get("numeric_id")).longValue(),
        ((Number) q.get("version_numeric_id")).longValue(),
        ((Number) q.get("order_index")).intValue())).toList();
    BigDecimal maxScore = set.get("max_score") instanceof BigDecimal score
        ? score : new BigDecimal(String.valueOf(set.get("max_score")));
    return new ResolvedAssessmentSet(
        ((Number) set.get("id")).longValue(), skill, lesson, skillCode,
        String.valueOf(set.get("set_code")), ((Number) set.get("version_number")).intValue(),
        String.valueOf(set.get("policy_version")), maxScore, pinned);
  }

  /** Validate the exact immutable version before an administrator can select it. */
  public void validateAdminSelection(long assessment, long skill, long lesson, long setId, String skillCode) {
    if ("NUM-01".equals(skillCode)) {
      if (verifiedNum01Sets(assessment, skill, lesson, setId).size() != 1)
        throw new IllegalArgumentException("Bộ câu hỏi không hợp lệ.");
      return;
    }
    var added = CurriculumLearningService.ADDED_SKILLS.stream().filter(item -> item.skillCode().equals(skillCode)).findFirst();
    if (added.isPresent()) {
      var records = repo.rows(Sql.ASSESSMENT_SETS, assessment, skill, lesson).stream().filter(row -> sameId(row.get("id"), setId)).toList();
      var sets = VersionedAssessmentSets.published(repo, records);
      if (sets.size()!=1) throw new IllegalArgumentException("Bộ câu hỏi chưa được công bố.");
      validateAddedSet(added.get(), sets.get(0));
      return;
    }
    boolean writing = "NUM-03".equals(skillCode);
    if (!writing && !"NUM-02".equals(skillCode)) throw new IllegalArgumentException("Skill chưa hỗ trợ.");
    var records = repo.rows(Sql.ASSESSMENT_SETS, assessment, skill, lesson).stream()
        .filter(row -> sameId(row.get("id"), setId)).toList();
    var sets = VersionedAssessmentSets.published(repo, records);
    if (sets.size() != 1) throw new IllegalArgumentException("Bộ câu hỏi chưa được công bố.");
    validateRecognitionSets(sets, writing ? "skill-num-03" : "skill-num-02",
        writing ? "num03-v1" : "num02-v1", writing ? "WRITE_NUMBER" : "SPEAK_NUMBER");
  }

  /** Fail closed unless the selected NUM-01 version matches a verified legacy set. */
  private List<VersionedAssessmentSets.Definition> verifiedNum01Sets(long assessment, long skill, long lesson) {
    return verifiedNum01Sets(assessment, skill, lesson, null);
  }

  private List<VersionedAssessmentSets.Definition> verifiedNum01Sets(long assessment, long skill, long lesson, Long requestedId) {
    var records = repo.rows(Sql.ASSESSMENT_SETS, assessment, skill, lesson);
    var chosen = requestedId == null ? selectedRecords(records, assessment, skill, lesson)
        : records.stream().filter(row -> sameId(row.get("id"), requestedId)).toList();
    var published = chosen.stream().filter(row -> "PUBLISHED".equals(row.get("status"))).toList();
    if (published.isEmpty()) {
      if (records.stream().anyMatch(row -> "PUBLISHED".equals(row.get("status")) || "RETIRED".equals(row.get("status"))))
        throw new IllegalStateException("Bộ câu hỏi mặc định không còn khả dụng.");
      return List.of(); // No published/retired registration: preserve the existing legacy path.
    }
    var legacy = repo.rows(Sql.LEGACY_ASSESSMENT_QUESTIONS, skill, lesson, assessment);
    if (legacy.size() < 5) throw new IllegalStateException("Không thể xác minh bộ câu hỏi.");
    var candidates = VersionedAssessmentSets.published(repo, published);
    for (String code : candidates.stream().map(item -> String.valueOf(item.set().get("set_code"))).toList()) {
      if (!List.of("A", "B").contains(code) || ("B".equals(code) && legacy.size() < 10)) throw new IllegalStateException("Không thể xác minh bộ câu hỏi.");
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
    return candidates;
  }

  private List<Map<String, Object>> selectedRecords(List<Map<String, Object>> records, long assessment, long skill, long lesson) {
    var table = repo.rows(Sql.SELECTION_TABLE_EXISTS);
    var configured = !table.isEmpty() && Boolean.TRUE.equals(table.get(0).get("present"))
        ? repo.rows(Sql.SELECTED_ASSESSMENT_SET, assessment, skill, lesson) : List.<Map<String, Object>>of();
    // Only the explicit NUM-12/13 v2 migration changes their default; other skills stay on A/v1.
    if (configured.isEmpty()) {
      var upgraded = records.stream().filter(row -> "A".equals(row.get("set_code"))
          && "PUBLISHED".equals(row.get("status"))
          && ("num12-v2".equals(row.get("policy_version")) || "num13-v2".equals(row.get("policy_version"))))
          .toList();
      if (!upgraded.isEmpty()) return upgraded;
      return records.stream().filter(row -> "A".equals(row.get("set_code"))
          && row.get("version_number") instanceof Number version && version.intValue() == 1).toList();
    }
    Object id = configured.get(0).get("question_set_id");
    var selected = records.stream().filter(row -> sameId(row.get("id"), id) && "PUBLISHED".equals(row.get("status"))).toList();
    if (selected.size() != 1) throw new IllegalStateException("Bộ câu hỏi đã chọn không còn khả dụng.");
    return selected;
  }

  private boolean isOne(Object number, int expected) {
    return number instanceof Number && new BigDecimal(number.toString()).compareTo(BigDecimal.valueOf(expected)) == 0;
  }
  private boolean sameId(Object left, Object right) {
    return left instanceof Number a && right instanceof Number b && a.longValue() == b.longValue();
  }

  private boolean isNum02(Map<String, Object> session) {
    return "num02-v1".equals(session.get("policy_version"));
  }

  private CurriculumLearningService.AddedSkill addedForPolicy(Object version) {
    return CurriculumLearningService.ADDED_SKILLS.stream().filter(skill ->
        policies.supports(skill.skillCode(), String.valueOf(version))).findFirst().orElse(null);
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
    if (session.get("assignment_id") != null) {
      result.put("assessmentId", publicAssessmentId(session));
      result.put("studentId", String.valueOf(student));
      result.put("skillId", publicSkillId(session));
    } else {
      boolean num02 = isNum02(session);
      boolean num03 = "num03-v1".equals(session.get("policy_version"));
      var added = addedForPolicy(session.get("policy_version"));
      result.put("assessmentId", added != null ? added.assessmentId() : num03 ? "assessment-skill-num-03" : num02 ? "assessment-skill-num-02" : "assessment-num-01-a");
      result.put("studentId", String.valueOf(student));
      result.put("skillId", added != null ? added.publicSkill() : num03 ? "skill-num-03" : num02 ? "skill-num-02" : "skill-num-01");
    }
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
    String version = session.get("policy_version") == null
        ? MasteryPolicyRegistry.defaultVersionForSkill(skillCode)
        : String.valueOf(session.get("policy_version"));
    var evaluation = policies.evaluate(skillCode, version, evidence);
    String level = evaluation.level();
    if (session.get("question_set_id") == null) repo.update(Sql.COMPLETE_SESSION, correct, sessionId);
    else repo.update(Sql.COMPLETE_VERSIONED_SESSION, correct, correct, sessionId);
    repo.update(Sql.INSERT_RESULT_SNAPSHOT, evaluation.policyId(), evaluation.policyVersion(), level,
        evidence.questionCount(), evidence.validCount(), correct, correctDirect, representations.size(),
        evidence.normalizedScore(), ("NUM-02".equals(evaluation.policyId()) || "NUM-03".equals(evaluation.policyId()) || "NUM-06".equals(evaluation.policyId()) || "NUM-07".equals(evaluation.policyId()) || "NUM-13".equals(evaluation.policyId()))
            ? "{\"summaryVersion\":1,\"recognition\":\"CLIENT_REPORTED_UNVERIFIED\"}" : "{\"summaryVersion\":1}", sessionId);
    repo.update(Sql.UPSERT_MASTERY,
        student, session.get("skill_id"), level, evidence.normalizedScore(), attempts.size(), correctDirect);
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
    var snapshots = repo.rows(Sql.RESULT_SNAPSHOT, session.get("id"));
    if (!snapshots.isEmpty()) {
      var snapshot = snapshots.get(0);
      int correct = ((Number) snapshot.get("correct_count")).intValue();
      int independent = ((Number) snapshot.get("independent_correct_count")).intValue();
      boolean num02 = "NUM-02".equals(snapshot.get("policy_id"));
      boolean num03 = "NUM-03".equals(snapshot.get("policy_id"));
      var added = addedForPolicy(snapshot.get("policy_version"));
      boolean speech = num02 || (added != null && "NUM-06".equals(added.skillCode()));
      boolean writing = num03 || (added != null && ("NUM-07".equals(added.skillCode()) || "NUM-13".equals(added.skillCode())));
      String publicAssessment = session.get("assignment_id") != null
          ? publicAssessmentId(session)
          : added != null ? added.assessmentId() : num03 ? "assessment-skill-num-03" : num02 ? "assessment-skill-num-02" : "assessment-num-01-a";
      return Map.of("sessionId", "session-" + session.get("id"), "assessmentId", publicAssessment,
          "correctCount", correct, "total", snapshot.get("question_count"), "countedEvidence", independent >= 2,
          "mastery", snapshot.get("mastery_level"), "recommendation", writing
              ? "Kết quả dựa trên nhận diện chữ viết, có thể chưa chính xác."
              : speech ? "Kết quả dựa trên nhận diện giọng nói, có thể chưa chính xác."
              : correct >= 4 ? "Em đã hoàn thành bài kiểm tra!" : "Em hãy luyện thêm rồi thử lại nhé.");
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
    return "skill-" + String.valueOf(repo.one(Sql.SKILL_CODE_BY_ID, session.get("skill_id")).get("code"))
        .toLowerCase(java.util.Locale.ROOT);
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
    var added = CurriculumLearningService.ADDED_SKILLS.stream().filter(s -> s.publicSkill().equals(publicSkillId)).findFirst();
    if (added.isEmpty() && !"skill-num-01".equals(publicSkillId) && !"skill-num-02".equals(publicSkillId) && !"skill-num-03".equals(publicSkillId)) throw new IllegalArgumentException("Không tìm thấy kỹ năng.");
    long numericSkill = added.isPresent() ? repo.id(Sql.SKILL_ID_BY_CODE, added.get().skillCode()) : "skill-num-03".equals(publicSkillId) ? repo.id(Sql.SKILL_ID_BY_CODE, "NUM-03")
        : "skill-num-02".equals(publicSkillId) ? repo.id(Sql.SKILL_ID_BY_CODE, "NUM-02") : skillId();
    var rows = repo.rows(Sql.MASTERY, student, numericSkill);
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
