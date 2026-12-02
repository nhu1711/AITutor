package com.aitutor.modules.learning.service;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import jakarta.servlet.http.HttpSession;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.context.annotation.Profile;

@Service
@Profile("database")
public class CurriculumLearningService {
  // Public IDs remain stable until a database-backed identifier mapping is designed.
  static final String NUM01_LESSON_ID = "lesson-num-count";
  static final String NUM01_LESSON_CODE = "L-NUM-COUNT";
  static final String NUM01_SKILL_CODE = "NUM-01";
  private static final String NUM10_TOPIC_CODE = "TOP-NUM10";
  private static final String NUM01_MATERIAL_CODE = "MAT-NUM-COUNT";
  private final LearningRepository repo;

  public CurriculumLearningService(LearningRepository repo) {
    this.repo = repo;
  }

  public long student(HttpSession session) {
    Object id = session.getAttribute("userId");
    if (!(id instanceof Number number)) throw new AuthenticationRequiredException();
    var users = repo.rows(Sql.STUDENT_ACCESS, number.longValue());
    if (users.isEmpty()) throw new AuthenticationRequiredException();
    if (!"STUDENT".equals(users.get(0).get("role")) || !"ACTIVE".equals(users.get(0).get("status")))
      throw new AccountAccessDeniedException("Student access required");
    return number.longValue();
  }

  public List<Map<String, Object>> grades() {
    return repo.rows(Sql.GRADE_ONE).stream()
        .map(row -> Map.<String, Object>of("id", "grade-1", "code", "1", "name", "Lớp 1",
            "description", "Khởi đầu hành trình làm quen với những con số.")).toList();
  }

  public List<Map<String, Object>> subjects(String gradeId) {
    if (!"grade-1".equals(gradeId)) return List.of();
    return repo.rows(Sql.SUBJECT_MATH)
        .stream().map(row -> Map.<String, Object>of("id", "subject-math-1", "gradeId", gradeId,
            "code", "MATH", "name", row.get("name"), "description", Objects.toString(row.get("description"), ""), "available", true)).toList();
  }

  public List<Map<String, Object>> topics(String subjectId) {
    if (!"subject-math-1".equals(subjectId)) return List.of();
    return repo.rows(Sql.TOPIC_BY_CODE, NUM10_TOPIC_CODE)
        .stream().map(row -> Map.<String, Object>of("id", "topic-num10", "subjectId", subjectId,
            "code", "TOP-NUM10", "name", row.get("name"), "description", Objects.toString(row.get("description"), ""))).toList();
  }

  public List<Map<String, Object>> outline(String subjectId) {
    var result = new ArrayList<Map<String, Object>>();
    for (var topic : topics(subjectId)) {
      var entry = new java.util.LinkedHashMap<>(topic);
      entry.put("lessons", lessons(String.valueOf(topic.get("id"))));
      result.add(entry);
    }
    return result;
  }

  public List<Map<String, Object>> lessons(String topicId) {
    if (!"topic-num10".equals(topicId)) return List.of();
    return repo.rows(Sql.LESSON_BY_CODES, NUM01_LESSON_CODE, NUM01_SKILL_CODE)
        .stream().map(row -> Map.<String, Object>of("id", NUM01_LESSON_ID, "topicId", topicId,
            "code", NUM01_LESSON_CODE, "title", row.get("title"), "summary", Objects.toString(row.get("description"), ""),
            "minutes", 12, "skills", List.of(Map.of("role", "PRIMARY", "skill", Map.of(
                "id", "skill-num-01", "code", NUM01_SKILL_CODE, "name", row.get("skill_name"),
                "observableIndicator", Objects.toString(row.get("observable_indicator"), ""), "learningOutcome", Map.of(
                    "id", "outcome-m1-n01", "code", "M1-N01", "description", Objects.toString(row.get("outcome_description"), ""))))))).toList();
  }

  public Map<String, Object> lesson(String id) {
    return lessons("topic-num10").stream().filter(item -> id.equals(item.get("id"))).findFirst()
        .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài học."));
  }

  String lessonCode(String publicId) {
    return String.valueOf(lesson(publicId).get("code"));
  }

  long lessonDatabaseId(String publicId) {
    return repo.id(Sql.LESSON_ID_BY_CODE, lessonCode(publicId));
  }

  public Map<String, Object> material(String lessonId) {
    var row = repo.one(Sql.MATERIAL_BY_CODES, lessonCode(lessonId), NUM01_MATERIAL_CODE);
    return Map.of("id", "material-num-count", "lessonId", lessonId, "title", row.get("title"),
        "components", List.of(Map.of("type", "TEXT", "text", repo.object(row.get("content")).get("text"))),
        "video", Map.of("kind", "NONE"));
  }

  public List<Map<String, Object>> practiceExercises(String lessonId) {
    return repo.exercises(Sql.PRACTICE_EXERCISE_CLAUSE, lessonCode(lessonId))
        .stream().map(row -> repo.object(row.get("question"))).toList();
  }

  public Map<String, Object> assessment(String lessonId) {
    lesson(lessonId);
    var exercises = repo.exercises(Sql.ASSESSMENT_SET_A_CLAUSE);
    return Map.of("id", "assessment-num-01-a", "lessonId", lessonId,
        "title", "Kiểm tra đếm đối tượng trong phạm vi 10",
        "description", "Em sẽ làm 5 nhiệm vụ độc lập. Bài kiểm tra không có gợi ý.",
        "exercises", exercises.stream().map(row -> repo.object(row.get("question"))).toList());
  }
}
