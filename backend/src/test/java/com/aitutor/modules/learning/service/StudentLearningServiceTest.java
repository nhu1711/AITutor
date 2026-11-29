package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

class StudentLearningServiceTest {
  private final LearningRepository repo = Mockito.mock(LearningRepository.class);
  private final StudentLearningService service = new StudentLearningService(repo,
      Mockito.mock(CurriculumLearningService.class), new Num01Grader(), new Num01MasteryPolicy(), new Num01Evidence());

  @Test
  void repeatingSubmittedPracticeReturnsOriginalGradeWithoutWriting() throws Exception {
    var submitted = Map.<String, Object>of("id", 8L, "context", "PRACTICE", "status", "SUBMITTED", "is_correct", true);
    when(repo.one(eq(Sql.OWNED_ATTEMPT), eq(8L), eq(42L))).thenReturn(submitted);
    var result = service.submitPractice(42L, "attempt-8", new ObjectMapper().readTree(
        "{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"wrong\"}"));
    assertEquals("attempt-8", result.get("attemptId"));
    assertEquals(true, result.get("correct"));
    verify(repo, never()).update(anyString(), org.mockito.ArgumentMatchers.<Object>any());
  }

  @Test
  void requestingHintStoresUsageForDatabaseTrigger() {
    when(repo.one(eq(Sql.OWNED_ATTEMPT), eq(8L), eq(42L))).thenReturn(Map.of(
        "id", 8L, "context", "PRACTICE", "status", "IN_PROGRESS", "exercise_version_id", 5L));
    when(repo.one(eq(Sql.HINT_COUNT), eq(8L))).thenReturn(Map.of("n", 0));
    when(repo.one(eq(Sql.NEXT_HINT), eq(5L), eq(1))).thenReturn(Map.of("id", 3L,
        "content", "{\"text\":\"Đếm từng đồ vật.\",\"supportLevel\":\"LOW\"}"));
    when(repo.id(eq(Sql.INSERT_HINT_USAGE), eq(8L), eq(3L), eq(1), org.mockito.ArgumentMatchers.any()))
        .thenReturn(10L);
    when(repo.object(org.mockito.ArgumentMatchers.any())).thenReturn(Map.of(
        "text", "Đếm từng đồ vật.", "supportLevel", "LOW"));

    var hint = service.nextHint(42L, "attempt-8");

    assertEquals("hint-10", hint.get("id"));
    verify(repo).id(eq(Sql.INSERT_HINT_USAGE), eq(8L), eq(3L), eq(1), org.mockito.ArgumentMatchers.any());
  }

  @Test
  void hintDoesNotWriteIfAttemptWasSubmittedWhileWaitingForLock() {
    var inProgress = Map.<String, Object>of("id", 8L, "context", "PRACTICE",
        "status", "IN_PROGRESS", "exercise_version_id", 5L);
    var submitted = Map.<String, Object>of("id", 8L, "context", "PRACTICE",
        "status", "SUBMITTED", "exercise_version_id", 5L);
    when(repo.one(eq(Sql.OWNED_ATTEMPT), eq(8L), eq(42L))).thenReturn(inProgress, submitted);
    when(repo.one(eq(Sql.LOCK_HINT_ATTEMPT), eq(8L))).thenReturn(Map.of("id", 8L));

    assertThrows(IllegalArgumentException.class, () -> service.nextHint(42L, "attempt-8"));
    verify(repo, never()).id(eq(Sql.INSERT_HINT_USAGE),
        org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
        org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
  }
}
