package com.aitutor.modules.learning.service;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.dto.TeacherLearningDtos.AssessmentHistory;
import com.aitutor.modules.learning.dto.TeacherLearningDtos.AttemptHistory;
import com.aitutor.modules.learning.dto.TeacherLearningDtos.ErrorEvidenceSummary;
import com.aitutor.modules.learning.dto.TeacherLearningDtos.SkillHistory;
import com.aitutor.modules.learning.dto.TeacherLearningDtos.SkillSnapshot;
import com.aitutor.modules.learning.dto.TeacherLearningDtos.StudentLearning;
import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import jakarta.servlet.http.HttpSession;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class TeacherLearningService {
  private final TeacherLearningRepository repo;

  public TeacherLearningService(TeacherLearningRepository repo) { this.repo = repo; }

  private void authorize(HttpSession session, long studentId) {
    Object id = session.getAttribute("userId");
    if (!(id instanceof Number teacherId)) throw new AuthenticationRequiredException();
    if (!repo.activeTeacher(teacherId.longValue()) || !repo.teaches(teacherId.longValue(), studentId))
      throw new AccountAccessDeniedException("Student learning data is unavailable");
  }

  @Transactional(readOnly = true)
  public StudentLearning summary(HttpSession session, long studentId) {
    authorize(session, studentId);
    var skills = new ArrayList<SkillSnapshot>();
    for (var skill : repo.skills(studentId)) {
      long skillId = ((Number) skill.get("id")).longValue();
      var practice = repo.practiceMetrics(studentId, skillId);
      var sessions = repo.sessions(studentId, skillId);
      int attempts = number(practice.get("attempts"));
      String level = String.valueOf(skill.get("mastery_level"));
      Map<String, Object> latest = sessions.isEmpty() ? null : sessions.get(0);
      String evidenceStatus = latest == null ? "NOT_ASSESSED" : "ASSESSMENT_RECORDED";
      String action = latest == null ? (attempts > 0 ? "ASSESS" : "NONE")
          : ("MASTERED".equals(level) ? "NONE" : "REVIEW");
      String explanation = latest == null
          ? (attempts > 0 ? "Đã có lượt luyện tập nhưng chưa có Assessment hoàn tất."
              : "Chưa có lượt làm bài hoặc Assessment; chưa đủ dữ liệu để kết luận.")
          : ("MASTERED".equals(level) ? "Mastery đã được ghi từ Assessment; xem lịch sử để đối chiếu từng phiên."
              : "Assessment đã hoàn tất nhưng Mastery chưa đạt mức MASTERED; cần xem từng câu trước khi hỗ trợ.");
      skills.add(new SkillSnapshot(String.valueOf(skill.get("code")), String.valueOf(skill.get("name")),
          level, attempts, number(practice.get("correct")), number(practice.get("hints")),
          sessions.size(), latest == null ? null : number(latest.get("correct_count")),
          latest == null ? null : number(latest.get("total_count")),
          latest == null ? null : instant(latest.get("completed_at")), evidenceStatus, action, explanation));
    }
    return new StudentLearning(studentId, List.copyOf(skills));
  }

  @Transactional(readOnly = true)
  public SkillHistory history(HttpSession session, long studentId, String skillCode) {
    authorize(session, studentId);
    var skill = repo.skills(studentId).stream().filter(row -> skillCode.equals(row.get("code"))).findFirst()
        .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy kỹ năng của học sinh."));
    long skillId = ((Number) skill.get("id")).longValue();
    var practice = repo.practiceAttempts(studentId, skillId).stream().map(this::attempt).toList();
    var assessmentAttempts = repo.assessmentAttempts(studentId, skillId);
    var assessments = repo.sessions(studentId, skillId).stream().map(row -> {
      long sessionId = ((Number) row.get("id")).longValue();
      var attempts = assessmentAttempts.stream()
          .filter(a -> ((Number) a.get("assessment_session_id")).longValue() == sessionId)
          .map(this::attempt).toList();
      return new AssessmentHistory(sessionId, number(row.get("attempt_number")),
          number(row.get("correct_count")), number(row.get("total_count")),
          instant(row.get("started_at")), instant(row.get("completed_at")),
          elapsed(row.get("started_at"), row.get("completed_at")), attempts);
    }).toList();
    var errors = repo.errors(studentId, skillId).stream().map(row ->
        new ErrorEvidenceSummary(String.valueOf(row.get("code")), String.valueOf(row.get("name")),
            number(row.get("occurrences")), instant(row.get("last_observed_at")))).toList();
    return new SkillHistory(studentId, skillCode, practice, assessments, errors);
  }

  private AttemptHistory attempt(Map<String, Object> row) {
    return new AttemptHistory(((Number) row.get("id")).longValue(),
        String.valueOf(row.get("exercise_code")), number(row.get("version_number")),
        String.valueOf(row.get("context")), number(row.get("attempt_number")),
        Boolean.TRUE.equals(row.get("is_correct")), number(row.get("hint_count")),
        instant(row.get("started_at")), instant(row.get("submitted_at")),
        elapsed(row.get("started_at"), row.get("submitted_at")));
  }

  private int number(Object value) { return ((Number) value).intValue(); }
  private String instant(Object value) { var time = time(value); return time == null ? null : time.toString(); }
  private Long elapsed(Object started, Object completed) {
    Instant start = time(started);
    Instant end = time(completed);
    return start == null || end == null ? null : Math.max(0, Duration.between(start, end).toMillis());
  }
  private Instant time(Object value) {
    if (value instanceof Date date) return date.toInstant();
    if (value instanceof java.time.OffsetDateTime date) return date.toInstant();
    return null;
  }
}
