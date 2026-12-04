package com.aitutor.modules.teacher.service;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import com.aitutor.modules.learning.service.StudentLearningService;
import com.aitutor.modules.teacher.dto.TeacherResponses.StudentAssignment;
import com.aitutor.modules.teacher.repository.AssignmentLearningRepository;
import com.aitutor.modules.teacher.repository.TeacherCoreRepository;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.util.Date;
import java.util.HashMap;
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

  public AssignmentLearningService(AssignmentLearningRepository assignments,
      TeacherCoreRepository teacherContent, StudentLearningService learning,
      LearningRepository learningRepo) {
    this.assignments = assignments;
    this.teacherContent = teacherContent;
    this.learning = learning;
    this.learningRepo = learningRepo;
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
        teacherContent.publicContentIds(assignmentId));
  }

  private Instant time(Object value) { return value instanceof Date date ? date.toInstant() : null; }

  @Transactional
  public Map<String, Object> openPractice(HttpSession session, long assignmentId, String exerciseId) {
    long studentId = learning.student(session);
    assigned(studentId, assignmentId, "PRACTICE", true, true);
    var item = assignments.practiceItem(assignmentId, exerciseId);
    if (item == null || !"L-NUM-COUNT".equals(item.get("lesson_code")))
      throw new IllegalArgumentException("Bài tập chưa được hỗ trợ trong luồng được giao.");
    var active = assignments.activePractice(studentId, ((Number) item.get("exercise_id")).longValue());
    if (active != null) {
      if (!(active.get("assignment_id") instanceof Number owner)
          || owner.longValue() != assignmentId)
        throw new IllegalArgumentException("Hãy hoàn tất lượt làm bài hiện tại trước.");
      return Map.of("assignmentId", assignmentId,
          "run", learning.run(studentId, "attempt-" + active.get("id")));
    }
    var opened = learning.openPractice(studentId, exerciseId, "lesson-num-count", true);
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
    assigned(studentId, assignmentId, "ASSESSMENT", true, true);
    var assessment = assignments.assessmentItem(assignmentId);
    if (assessment == null || !List.of("PUBLISHED", "ASSIGNED").contains(assessment.get("status")))
      throw new IllegalArgumentException("Bài đánh giá không còn khả dụng.");
    long assessmentId = ((Number) assessment.get("assessment_id")).longValue();
    learningRepo.one(Sql.LOCK_STUDENT_ASSESS, studentId);
    var active = assignments.activeSession(studentId, assessmentId);
    if (active != null) {
      if (!(active.get("assignment_id") instanceof Number owner)
          || owner.longValue() != assignmentId)
        throw new IllegalArgumentException("Đang có phiên đánh giá khác chưa hoàn tất.");
      assignments.markInProgress(studentId, assignmentId);
      return learning.resumeSession(studentId, ((Number) active.get("id")).longValue());
    }
    int previous = Math.toIntExact(assignments.sessionCount(studentId, assessmentId));
    String prefix = "assessment-num-01-a".equals(assessment.get("code"))
        ? (previous % 2 == 0 ? "ASMT-N01-0%" : "ASMT-N01-B-0%") : "";
    var questions = assignments.assessmentQuestions(assessmentId, prefix);
    if (questions.size() != 5) throw new IllegalArgumentException("Bài đánh giá cần đúng 5 câu khả dụng.");
    long skillId = ((Number) questions.get(0).get("skill_id")).longValue();
    long lessonId = ((Number) questions.get(0).get("lesson_id")).longValue();
    if (!"NUM-01".equals(questions.get(0).get("skill_code")) || questions.stream().anyMatch(q ->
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
