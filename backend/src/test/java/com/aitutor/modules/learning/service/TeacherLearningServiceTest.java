package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpSession;

class TeacherLearningServiceTest {
  private final TeacherLearningRepository repo = Mockito.mock(TeacherLearningRepository.class);
  private final TeacherLearningService service = new TeacherLearningService(repo);

  @Test
  void rejectsAnonymousAndUnlinkedTeacher() {
    assertThrows(AuthenticationRequiredException.class,
        () -> service.summary(new MockHttpSession(), 42));
    var session = new MockHttpSession();
    session.setAttribute("userId", 7L);
    when(repo.activeTeacher(7L)).thenReturn(true);
    assertThrows(AccountAccessDeniedException.class, () -> service.summary(session, 42));
  }

  @Test
  void practiceWithoutAssessmentDoesNotImplyMastery() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 7L);
    when(repo.activeTeacher(7L)).thenReturn(true);
    when(repo.teaches(7L, 42L)).thenReturn(true);
    when(repo.skills(42L)).thenReturn(List.of(Map.of("id", 4L, "code", "NUM-01",
        "name", "Đếm số", "mastery_level", "NOT_STARTED")));
    when(repo.practiceMetrics(42L, 4L)).thenReturn(Map.of("attempts", 3L,
        "correct", 3L, "hints", 2L));
    when(repo.sessions(42L, 4L)).thenReturn(List.of());

    var skill = service.summary(session, 42L).skills().get(0);
    assertEquals("NOT_ASSESSED", skill.evidenceStatus());
    assertEquals("ASSESS", skill.suggestedAction());
    assertEquals(2, skill.practiceHintUses());
  }

  @Test
  void historyExposesOnlyEvidenceSummaryAndAttemptMetadata() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 7L);
    when(repo.activeTeacher(7L)).thenReturn(true);
    when(repo.teaches(7L, 42L)).thenReturn(true);
    when(repo.skills(42L)).thenReturn(List.of(Map.of("id", 4L, "code", "NUM-01",
        "name", "Đếm số", "mastery_level", "DEVELOPING")));
    when(repo.practiceAttempts(42L, 4L)).thenReturn(List.of(Map.of("id", 9L,
        "exercise_code", "exercise-n01-01", "version_number", 1, "context", "PRACTICE",
        "attempt_number", 1, "is_correct", false, "hint_count", 1)));
    when(repo.assessmentAttempts(42L, 4L)).thenReturn(List.of());
    when(repo.sessions(42L, 4L)).thenReturn(List.of());
    when(repo.errors(42L, 4L)).thenReturn(List.of());

    var history = service.history(session, 42L, "NUM-01");
    assertEquals(1, history.practice().size());
    assertEquals("exercise-n01-01", history.practice().get(0).exerciseCode());
    assertEquals(1, history.practice().get(0).hintCount());
  }
}
