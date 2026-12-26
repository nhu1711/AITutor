package com.aitutor.modules.teacher.service;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.learning.service.MasteryPolicyRegistry;
import com.aitutor.modules.learning.service.StudentLearningService;
import com.aitutor.modules.teacher.dto.TeacherResponses.StudentAssignment;
import com.aitutor.modules.teacher.repository.AssignmentLearningRepository;
import com.aitutor.modules.teacher.repository.TeacherCoreRepository;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class AssignmentLearningService {
  private final AssignmentLearningRepository assignments;
  private final TeacherCoreRepository teacherContent;
  private final StudentLearningService learning;
  private final LearningRepository learningRepo;
  private final CurriculumLearningService curriculum;
  private final MasteryPolicyRegistry policies;

  public AssignmentLearningService(AssignmentLearningRepository assignments,
      TeacherCoreRepository teacherContent, StudentLearningService learning,
      LearningRepository learningRepo, CurriculumLearningService curriculum,
      MasteryPolicyRegistry policies) {
    this.assignments = assignments;
    this.teacherContent = teacherContent;
    this.learning = learning;
    this.learningRepo = learningRepo;
    this.curriculum = curriculum;
    this.policies = policies;
  }

  private Map<String, Object> assigned(long studentId, long assignmentId, String kind,
      boolean lock, boolean requireOpen) {
    var row = assignments.assigned(studentId, assignmentId, lock);
    if (row == null) throw new AccountAccessDeniedException("Bài được giao không thuộc học sinh.");
    if (kind != null && !kind.equals(row.get("assignment_type")))
      throw new IllegalArgumentException("Loại bài được giao không hợp lệ.");
    if (requireOpen) {
      if (!"PUBLISHED".equals(row.get("status")))
        throw new IllegalArgumentException("Bài được giao đã đóng.");
      Instant now = Instant.now();
      if (row.get("available_from") instanceof Date start && now.isBefore(start.toInstant()))
        throw new IllegalArgumentException("Bài được giao chưa bắt đầu.");
      if (row.get("due_at") instanceof Date due && !now.isBefore(due.toInstant()))
        throw new IllegalArgumentException("Bài được giao đã hết hạn.");
    }
    return row;
  }

  @Transactional(readOnly = true)
  public StudentAssignment detail(HttpSession session, long assignmentId) {
    long studentId = learning.student(session);
    var row = assigned(studentId, assignmentId, null, false, false);
    return new StudentAssignment(assignmentId, String.valueOf(row.get("title")),
        String.valueOf(row.get("assignment_type")), String.valueOf(row.get("classroom_name")),
        time(row.get("available_from")), time(row.get("due_at")),
        String.valueOf(row.get("student_status")), time(row.get("completed_at")),
        teacherContent.publicContentIds(assignmentId), Boolean.TRUE.equals(row.get("review")));
  }

  private Instant time(Object value) { return value instanceof Date date ? date.toInstant() : null; }

  @Transactional(readOnly = true)
  public List<Map<String, Object>> practiceExercises(HttpSession session, long assignmentId) {
    long studentId = learning.student(session);
    var row = assigned(studentId, assignmentId, "PRACTICE", false, false);
    boolean completed = "COMPLETED".equals(row.get("student_status"));
    if (!completed && row.get("due_at") instanceof Date due
        && !due.toInstant().isAfter(Instant.now()))
      throw new IllegalArgumentException("Bài được giao đã hết hạn.");
    if ("PUBLISHED".equals(row.get("status"))) {
      if (row.get("available_from") instanceof Date start && Instant.now().isBefore(start.toInstant()))
        throw new IllegalArgumentException("Bài được giao chưa bắt đầu.");
    } else if (!("CLOSED".equals(row.get("status"))
        && "IN_PROGRESS".equals(row.get("student_status")))) {
      throw new IllegalArgumentException("Bài được giao đã đóng.");
    }
    return assignments.practiceExercises(assignmentId, studentId).stream().map(item -> {
      var entry = new LinkedHashMap<String, Object>();
      entry.put("exerciseId", String.valueOf(item.get("public_id")));
      entry.put("lessonId", curriculum.publicLessonIdForCode(String.valueOf(item.get("lesson_code"))));
      entry.put("lessonTitle", item.get("lesson_title"));
      entry.put("skillCode", item.get("skill_code"));
      entry.put("skillName", item.get("skill_name"));
      entry.put("completed", Boolean.TRUE.equals(item.get("completed")));
      entry.put("latestCorrect", item.get("latest_correct"));
      entry.put("activeRunId", item.get("active_attempt_id") instanceof Number id ? "attempt-" + id.longValue() : null);
      entry.put("exercise", learningRepo.object(item.get("question")));
      return (Map<String, Object>) entry;
    }).toList();
  }

  @Transactional
  public Map<String, Object> openPractice(HttpSession session, long assignmentId, String exerciseId) {
    long studentId = learning.student(session);
    var assignedRow = assigned(studentId, assignmentId, "PRACTICE", true, false);
    boolean published = "PUBLISHED".equals(assignedRow.get("status"));
    boolean closed = "CLOSED".equals(assignedRow.get("status"));
    if (!published && !closed)
      throw new IllegalArgumentException("Bài được giao không còn khả dụng.");
    if (published && assignedRow.get("available_from") instanceof Date start
        && Instant.now().isBefore(start.toInstant()))
      throw new IllegalArgumentException("Bài được giao chưa bắt đầu.");
    if (assignedRow.get("due_at") instanceof Date due
        && !due.toInstant().isAfter(Instant.now()))
      throw new IllegalArgumentException("Bài được giao đã hết hạn.");
    var item = assignments.practiceItem(assignmentId, exerciseId);
    String publicLessonId = item == null
        ? null
        : curriculum.publicLessonIdForCode(String.valueOf(item.get("lesson_code")));
    if (publicLessonId == null)
      throw new IllegalArgumentException("Bài tập chưa được hỗ trợ trong luồng được giao.");
    var active = assignments.activePractice(studentId, ((Number) item.get("exercise_id")).longValue());
    if (active != null) {
      long activeId = ((Number) active.get("id")).longValue();
      if (active.get("assignment_id") instanceof Number owner && owner.longValue() == assignmentId) {
        return Map.of("assignmentId", assignmentId,
            "run", learning.run(studentId, "attempt-" + activeId));
      }
      if (closed)
        throw new IllegalArgumentException("Bài đã ngừng; chỉ có thể tiếp tục lượt đang làm.");
      learning.abandonPracticeAttempt(studentId, activeId);
    }
    if (!published)
      throw new IllegalArgumentException("Bài đã ngừng; chỉ có thể tiếp tục lượt đang làm.");
    var opened = learning.openPractice(studentId, exerciseId, publicLessonId, true);
    var run = (Map<?, ?>) opened.get("run");
    if (run == null) throw new IllegalStateException("Không mở được lượt làm bài.");
    String runId = String.valueOf(run.get("id"));
    long attemptId = Long.parseLong(runId.substring("attempt-".length()));
    assignments.linkPractice(studentId, attemptId, assignmentId);
    var response = new HashMap<>(opened);
    response.put("assignmentId", assignmentId);
    return response;
  }

  @Transactional
  public Map<String, Object> startAssessment(HttpSession session, long assignmentId) {
    long studentId = learning.student(session);
    var assignedRow = assigned(studentId, assignmentId, "ASSESSMENT", true, false);
    if ("COMPLETED".equals(assignedRow.get("student_status")))
      throw new IllegalArgumentException("Em đã hoàn thành bài đánh giá được giao này rồi.");
    boolean assignmentOpen = "PUBLISHED".equals(assignedRow.get("status"));
    if (assignmentOpen) {
      Instant now = Instant.now();
      if (assignedRow.get("available_from") instanceof Date start && now.isBefore(start.toInstant()))
        throw new IllegalArgumentException("Bài được giao chưa bắt đầu.");
      if (assignedRow.get("due_at") instanceof Date due && !now.isBefore(due.toInstant()))
        throw new IllegalArgumentException("Bài được giao đã hết hạn.");
    } else if (!"CLOSED".equals(assignedRow.get("status"))) {
      throw new IllegalArgumentException("Bài được giao đã đóng.");
    }
    var assessment = assignments.assessmentItem(assignmentId);
    if (assessment == null || !List.of("PUBLISHED", "ASSIGNED").contains(assessment.get("status")))
      throw new IllegalArgumentException("Bài đánh giá không còn khả dụng.");
    long assessmentId = ((Number) assessment.get("assessment_id")).longValue();
    learningRepo.one(Sql.LOCK_STUDENT_ASSESS, studentId);
    var active = assignments.activeSession(studentId, assessmentId);
    if (active != null) {
      long activeId = ((Number) active.get("id")).longValue();
      if (!(active.get("assignment_id") instanceof Number owner)
          || owner.longValue() != assignmentId) {
        if (!assignmentOpen)
          throw new IllegalArgumentException("Bài được giao đã đóng.");
        if (!learning.abandonIfExpiredAssignmentSession(studentId, activeId)) {
          throw new IllegalArgumentException("Đang có phiên đánh giá khác chưa hoàn tất.");
        }
      } else {
        assignments.markInProgress(studentId, assignmentId);
        return learning.resumeSession(studentId, activeId);
      }
    }
    if (!assignmentOpen)
      throw new IllegalArgumentException("Bài đã ngừng; chỉ có thể tiếp tục phiên đang làm.");
    int previous = Math.toIntExact(assignments.sessionCount(studentId, assessmentId));
    if (assessment.get("created_by_teacher_id") == null) {
      var resolved = learning.resolvePublishedSet(assessmentId);
      if (resolved != null) {
        if (!policies.supports(resolved.skillCode(), resolved.policyVersion()))
          throw new IllegalArgumentException("Bài đánh giá chưa được hỗ trợ trong luồng hiện tại.");
        String setVersion = resolved.skillCode().toLowerCase(java.util.Locale.ROOT).replace("-", "")
            + "-assessment-set-" + resolved.setCode().toLowerCase(java.util.Locale.ROOT)
            + "-v" + resolved.versionNumber();
        long sessionId = assignments.createVersionedSession(assignmentId, assessmentId, studentId,
            resolved.skillId(), resolved.lessonId(), setVersion, previous + 1,
            resolved.questions().size(), resolved.questionSetId(), resolved.policyVersion(),
            resolved.maxScore());
        for (var question : resolved.questions()) {
          assignments.addSessionQuestion(sessionId, question.exerciseId(),
              question.versionId(), question.orderIndex());
        }
        assignments.markInProgress(studentId, assignmentId);
        return learning.resumeSession(studentId, sessionId);
      }
    }
    String prefix = "assessment-num-01-a".equals(assessment.get("code")) ? "ASMT-N01-0%" : "";
    var questions = assignments.assessmentQuestions(assessmentId, prefix);
    if (questions.isEmpty())
      throw new IllegalArgumentException("Bài đánh giá không có câu hỏi khả dụng.");
    long skillId = ((Number) questions.get(0).get("skill_id")).longValue();
    long lessonId = ((Number) questions.get(0).get("lesson_id")).longValue();
    String skillCode = String.valueOf(questions.get(0).get("skill_code"));
    String policyVersion = MasteryPolicyRegistry.defaultVersionForSkill(skillCode);
    int expectedCount = ("NUM-02".equals(skillCode) || "NUM-03".equals(skillCode)) ? 11 : 5;
    if (questions.size() != expectedCount)
      throw new IllegalArgumentException("Bài đánh giá cần đúng " + expectedCount + " câu khả dụng.");
    if (!policies.supports(skillCode, policyVersion) || questions.stream().anyMatch(q ->
        ((Number) q.get("skill_id")).longValue() != skillId
            || ((Number) q.get("lesson_id")).longValue() != lessonId))
      throw new IllegalArgumentException("Bài đánh giá chưa được hỗ trợ trong luồng hiện tại.");
    long sessionId = assignments.createSession(assignmentId, assessmentId, studentId, skillId,
        lessonId, previous + 1, questions.size());
    int order = 0;
    for (var question : questions) assignments.addSessionQuestion(sessionId,
        ((Number) question.get("exercise_id")).longValue(),
        ((Number) question.get("version_id")).longValue(), ++order);
    assignments.markInProgress(studentId, assignmentId);
    return learning.resumeSession(studentId, sessionId);
  }
}
