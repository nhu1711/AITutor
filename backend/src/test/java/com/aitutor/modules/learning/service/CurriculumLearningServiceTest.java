package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.mockito.Mockito;

class CurriculumLearningServiceTest {
  private final LearningRepository repo = Mockito.mock(LearningRepository.class);
  private final CurriculumLearningService service = new CurriculumLearningService(repo);

  @Test
  void studentIdentityComesFromTheServerSession() {
    assertThrows(AuthenticationRequiredException.class, () -> service.student(new MockHttpSession()));
    var session = new MockHttpSession();
    session.setAttribute("userId", 42L);
    when(repo.rows(eq(Sql.STUDENT_ACCESS), eq(42L))).thenReturn(List.of(Map.of("role", "TEACHER", "status", "ACTIVE")));
    assertThrows(AccountAccessDeniedException.class, () -> service.student(session));
    when(repo.rows(eq(Sql.STUDENT_ACCESS), eq(42L))).thenReturn(List.of(Map.of("role", "STUDENT", "status", "ACTIVE")));
    assertEquals(42L, service.student(session));
  }

  @Test
  void num01LessonKeepsItsPublicIdentityAndSkill() {
    when(repo.rows(Sql.LESSON_BY_CODES, "L-NUM-COUNT", "NUM-01")).thenReturn(List.of(Map.of(
        "title", "Đếm đối tượng trong phạm vi 10", "description", "Cùng đếm",
        "skill_name", "Đếm đối tượng trong phạm vi 10", "observable_indicator", "Đếm",
        "outcome_description", "Đếm số")));
    var lesson = service.lesson("lesson-num-count");
    assertEquals("L-NUM-COUNT", lesson.get("code"));
    assertEquals("topic-num10", lesson.get("topicId"));
    var skills = (List<Map<String, Object>>) lesson.get("skills");
    var skill = (Map<String, Object>) skills.get(0).get("skill");
    assertEquals("skill-num-01", skill.get("id"));
    assertEquals("NUM-01", skill.get("code"));
    assertThrows(IllegalArgumentException.class, () -> service.lesson("lesson-num-02"));
  }

  @Test
  void practiceResponseContainsQuestionAndVersionButNotAnswerKey() {
    when(repo.rows(Sql.LESSON_BY_CODES, "L-NUM-COUNT", "NUM-01")).thenReturn(List.of(Map.of(
        "title", "Đếm", "description", "", "skill_name", "Đếm",
        "observable_indicator", "", "outcome_description", "")));
    when(repo.exercises(Sql.PRACTICE_EXERCISE_CLAUSE, "L-NUM-COUNT")).thenReturn(List.of(Map.of(
        "question", "question-json", "answer", "secret-key")));
    when(repo.object("question-json")).thenReturn(Map.of(
        "id", "exercise-n01-01", "versionId", "exercise-n01-01-v1"));
    var exercise = service.practiceExercises("lesson-num-count").get(0);
    assertEquals("exercise-n01-01-v1", exercise.get("versionId"));
    assertFalse(exercise.containsKey("answer"));
    assertFalse(exercise.containsKey("answer_key"));
  }
}
