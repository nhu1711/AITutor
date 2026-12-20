package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.times;

import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

class StudentLearningServiceTest {
  private final LearningRepository repo = Mockito.mock(LearningRepository.class);
  private final CurriculumLearningService curriculum = Mockito.mock(CurriculumLearningService.class);
  private final StudentLearningService service = new StudentLearningService(repo,
      curriculum, new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
      new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));

  @Test void completedPracticeIsScopedToStudentAndLesson() {
    when(curriculum.lessonDatabaseId("lesson-num-read")).thenReturn(31L);
    when(repo.rows(Sql.COMPLETED_PRACTICE_IDS, 42L, 31L)).thenReturn(List.of(Map.of("exercise_id", "exercise-n02-speak-8")));
    assertEquals(Map.of("exerciseIds", List.of("exercise-n02-speak-8")), service.completedPractice(42L, "lesson-num-read"));
    verify(repo).rows(Sql.COMPLETED_PRACTICE_IDS, 42L, 31L);
  }

  @Test void num02PracticeRunReturnsItsOwnLessonAndSkill() {
    when(repo.one(Sql.OWNED_ATTEMPT, 8L, 42L)).thenReturn(Map.of("id", 8L, "context", "PRACTICE", "status", "IN_PROGRESS",
        "question", "question", "started_at", "2026-01-01", "hint_count", 0));
    when(repo.object("question")).thenReturn(Map.of("id", "exercise-n02-speak-8", "versionId", "exercise-n02-speak-8-v1", "skillId", "skill-num-02"));
    var run = service.run(42L, "attempt-8");
    assertEquals("lesson-num-read", run.get("lessonId"));
    assertEquals("skill-num-02", run.get("skillId"));
  }

  @Test void completedSnapshotIsReturnedWithoutRegradingOrPolicyEvaluation() {
    when(repo.one(Sql.OWNED_SESSION, 12L, 42L)).thenReturn(Map.of("id", 12L, "status", "COMPLETED"));
    when(repo.rows(Sql.RESULT_SNAPSHOT, 12L)).thenReturn(List.of(Map.of("correct_count", 5,
        "independent_correct_count", 2, "question_count", 5, "mastery_level", "MASTERED",
        "policy_id", "NUM-01", "policy_version", "retired-policy")));
    var result = service.complete(42L, "session-12");
    assertEquals("MASTERED", result.get("mastery"));
    assertEquals(true, result.get("countedEvidence"));
    verify(repo, never()).update(eq(Sql.UPSERT_MASTERY), org.mockito.ArgumentMatchers.<Object[]>any());
    verify(repo, never()).update(eq(Sql.INSERT_RESULT_SNAPSHOT), org.mockito.ArgumentMatchers.<Object[]>any());
  }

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

  @Test
  void submittingCorrectPracticeDoesNotUpdateMastery() throws Exception {
    var active = Map.<String, Object>of("id", 8L, "context", "PRACTICE", "status", "IN_PROGRESS",
        "question", "question", "answer_key", "key");
    var submitted = Map.<String, Object>of("id", 8L, "context", "PRACTICE", "status", "SUBMITTED", "is_correct", true);
    when(repo.one(Sql.OWNED_ATTEMPT, 8L, 42L)).thenReturn(active, submitted);
    when(repo.object("question")).thenReturn(Map.of("type", "MULTIPLE_CHOICE", "options", List.of(Map.of("id", "a"))));
    when(repo.object("key")).thenReturn(Map.of("optionId", "a"));
    when(repo.encode(org.mockito.ArgumentMatchers.any())).thenReturn("{}");
    var result = service.submitPractice(42L, "attempt-8", new ObjectMapper().readTree(
        "{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"a\"}"));
    assertEquals(true, result.get("correct"));
    // Submission must grade the owned attempt's stored version, not re-resolve the current exercise.
    verify(repo, never()).exercise(anyString());
    verify(repo, never()).update(eq(Sql.UPSERT_MASTERY), org.mockito.ArgumentMatchers.<Object[]>any());
    verify(repo, times(1)).update(eq(Sql.SUBMIT_PRACTICE), org.mockito.ArgumentMatchers.<Object>any(),
        org.mockito.ArgumentMatchers.<Object>any(), org.mockito.ArgumentMatchers.<Object>any(),
        org.mockito.ArgumentMatchers.<Object>any(), org.mockito.ArgumentMatchers.<Object>any(),
        org.mockito.ArgumentMatchers.<Object>any());
  }

  @Test
  void unverifiedSpeechErrorIsStoredWithLowerConfidence() throws Exception {
    var active = Map.<String, Object>of("id", 8L, "context", "PRACTICE", "status", "IN_PROGRESS",
        "question", "question", "answer_key", "key");
    var submitted = Map.<String, Object>of("id", 8L, "context", "PRACTICE", "status", "SUBMITTED", "is_correct", false);
    when(repo.one(Sql.OWNED_ATTEMPT, 8L, 42L)).thenReturn(active, submitted);
    when(repo.object("question")).thenReturn(Map.of("type", "SPEAK_NUMBER"));
    when(repo.object("key")).thenReturn(Map.of("value", 5));
    when(repo.encode(org.mockito.ArgumentMatchers.any())).thenReturn("{}");

    service.submitPractice(42L, "attempt-8", new ObjectMapper().readTree(
        "{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"4\"}"));

    verify(repo).update(Sql.INSERT_ERROR_EVIDENCE, 8L, new java.math.BigDecimal("0.500"), "OFF_BY_ONE", 8L);
  }

  @Test
  void incompleteAssessmentCannotUpdateMastery() {
    when(repo.one(Sql.OWNED_SESSION, 12L, 42L)).thenReturn(Map.of("status", "IN_PROGRESS", "total_count", 5));
    when(repo.rows(Sql.SESSION_ATTEMPTS_FOR_GRADE, 12L)).thenReturn(List.of());
    assertThrows(IllegalArgumentException.class, () -> service.complete(42L, "session-12"));
    verify(repo, never()).update(eq(Sql.UPSERT_MASTERY), org.mockito.ArgumentMatchers.<Object[]>any());
  }

  @Test
  void attemptOwnedByAnotherStudentCannotBeRead() {
    when(repo.one(Sql.OWNED_ATTEMPT, 8L, 99L)).thenThrow(new IllegalArgumentException("Not found"));
    assertThrows(IllegalArgumentException.class, () -> service.run(99L, "attempt-8"));
  }

  @Test
  void opensPracticeWithTheLinkedLessonAndPreservesVersion() {
    when(curriculum.lessonDatabaseId("lesson-num-count")).thenReturn(3L);
    when(repo.exercise("exercise-n01-01")).thenReturn(Map.of(
        "numeric_id", 4L, "version_numeric_id", 5L, "question", "question"));
    when(repo.rows(Sql.PRACTICE_LINK, 3L, 4L)).thenReturn(List.of(Map.of("linked", 1)));
    when(repo.rows(Sql.ACTIVE_PRACTICE, 42L, 4L)).thenReturn(List.of());
    when(repo.rows(Sql.PRACTICE_HISTORY, 42L, 4L)).thenReturn(List.of());
    when(repo.one(Sql.PRACTICE_ATTEMPT_COUNT, 42L, 4L)).thenReturn(Map.of("n", 0));
    when(repo.object("question")).thenReturn(Map.of("id", "exercise-n01-01",
        "versionId", "exercise-n01-01-v1", "representationId", "apples"));
    when(repo.id(Sql.INSERT_PRACTICE, 42L, 4L, 5L, 3L, 1, "apples")).thenReturn(8L);
    when(repo.one(Sql.OWNED_ATTEMPT, 8L, 42L)).thenReturn(Map.of(
        "id", 8L, "context", "PRACTICE", "status", "IN_PROGRESS", "question", "question",
        "started_at", "2026-01-01", "hint_count", 0));
    var result = service.openPractice(42L, "exercise-n01-01", "lesson-num-count", false);
    var run = (Map<?, ?>) result.get("run");
    assertEquals("exercise-n01-01-v1", run.get("exerciseVersionId"));
    assertEquals("attempt-8", run.get("id"));
  }

  @Test
  void reopensExistingPracticeWithoutCreatingAnotherAttempt() {
    when(curriculum.lessonDatabaseId("lesson-num-count")).thenReturn(3L);
    when(repo.exercise("exercise-n01-01")).thenReturn(Map.of("numeric_id", 4L, "version_numeric_id", 5L));
    when(repo.rows(Sql.PRACTICE_LINK, 3L, 4L)).thenReturn(List.of(Map.of("linked", 1)));
    when(repo.rows(Sql.ACTIVE_PRACTICE, 42L, 4L)).thenReturn(List.of(Map.of("id", 8L)));
    when(repo.one(Sql.OWNED_ATTEMPT, 8L, 42L)).thenReturn(Map.of(
        "id", 8L, "context", "PRACTICE", "status", "IN_PROGRESS", "question", "question",
        "started_at", "2026-01-01", "hint_count", 0));
    when(repo.object("question")).thenReturn(Map.of("id", "exercise-n01-01", "versionId", "exercise-n01-01-v1"));
    var run = (Map<?, ?>) service.openPractice(42L, "exercise-n01-01", "lesson-num-count", false).get("run");
    assertEquals("attempt-8", run.get("id"));
    verify(repo, never()).id(eq(Sql.INSERT_PRACTICE), org.mockito.ArgumentMatchers.<Object[]>any());
  }

  @Test
  void progressReturnsLatestSubmittedAnswerAndVersion() {
    when(repo.exercise("exercise-n01-01")).thenReturn(Map.of("numeric_id", 4L));
    when(repo.rows(Sql.PRACTICE_HISTORY, 42L, 4L)).thenReturn(List.of(Map.of(
        "question", "question", "answer_data", "answer", "is_correct", true,
        "hint_count", 1, "submitted_at", "2026-01-01")));
    when(repo.object("question")).thenReturn(Map.of("id", "exercise-n01-01", "versionId", "exercise-n01-01-v1", "type", "MULTIPLE_CHOICE"));
    when(repo.object("answer")).thenReturn(Map.of("type", "MULTIPLE_CHOICE", "optionId", "a"));
    var progress = service.progress(42L, "exercise-n01-01");
    assertEquals("exercise-n01-01-v1", progress.get("exerciseVersionId"));
    assertEquals(1, progress.get("lastHintCount"));
    assertEquals(Map.of("type", "MULTIPLE_CHOICE", "optionId", "a"), progress.get("latestAnswer"));
  }

  @Test
  void resumesExistingAssessmentWithPinnedVersionsAndNoNewSession() {
    when(repo.rows(Sql.ASSESSMENT_ID_BY_LESSON_SKILL, "Kiểm tra đếm đối tượng trong phạm vi 10", "L-NUM-COUNT", "NUM-01")).thenReturn(List.of(Map.of("id", 6L)));
    when(repo.rows(Sql.ACTIVE_ASSESS, 42L, 6L)).thenReturn(List.of(Map.of("id", 12L)));
    when(repo.one(Sql.OWNED_SESSION, 12L, 42L)).thenReturn(Map.of(
        "started_at", "2026-01-01", "status", "IN_PROGRESS", "question_set_version", "set-b",
        "total_count", 5, "attempt_number", 1));
    when(repo.rows(Sql.SESSION_QUESTIONS, 12L)).thenReturn(List.of(Map.of("question", "question")));
    when(repo.object("question")).thenReturn(Map.of("id", "assessment-question", "versionId", "version-1"));
    var result = service.startSession(42L, "assessment-num-01-a");
    assertEquals("set-b", result.get("questionSetVersion"));
    assertEquals(List.of("version-1"), result.get("exerciseVersionIds"));
    verify(repo, never()).id(eq(Sql.INSERT_SESSION), org.mockito.ArgumentMatchers.<Object[]>any());
  }

  @Test
  void ambiguousAssessmentRelationshipFailsClosed() {
    when(repo.rows(Sql.ASSESSMENT_ID_BY_LESSON_SKILL, "Kiểm tra đếm đối tượng trong phạm vi 10", "L-NUM-COUNT", "NUM-01"))
        .thenReturn(List.of(Map.of("id", 6L), Map.of("id", 7L)));
    assertThrows(IllegalStateException.class, () -> service.startSession(42L, "assessment-num-01-a"));
  }

  @Test
  void createsAssessmentWithFivePinnedQuestionVersions() {
    when(repo.rows(Sql.ASSESSMENT_ID_BY_LESSON_SKILL, "Kiểm tra đếm đối tượng trong phạm vi 10", "L-NUM-COUNT", "NUM-01")).thenReturn(List.of(Map.of("id", 6L)));
    when(repo.id(Sql.SKILL_ID_BY_CODE, "NUM-01")).thenReturn(7L);
    when(repo.id(Sql.LESSON_ID_BY_CODE, "L-NUM-COUNT")).thenReturn(3L);
    when(repo.one(Sql.SESSION_COUNT, 42L, 6L)).thenReturn(Map.of("n", 0));
    var questions = java.util.stream.IntStream.rangeClosed(1, 5)
        .mapToObj(i -> Map.<String, Object>of("numeric_id", i, "version_numeric_id", i + 10)).toList();
    when(repo.exercises(Sql.ASSESSMENT_SET_CLAUSE, "ASMT-N01-0%")).thenReturn(questions);
    when(repo.id(Sql.INSERT_SESSION, 6L, 42L, 7L, 3L, "num01-assessment-set-a", 1)).thenReturn(12L);
    when(repo.one(Sql.OWNED_SESSION, 12L, 42L)).thenReturn(Map.of(
        "started_at", "2026-01-01", "status", "IN_PROGRESS", "question_set_version", "num01-assessment-set-a",
        "total_count", 5, "attempt_number", 1));
    var result = service.startSession(42L, "assessment-num-01-a");
    assertEquals("session-12", result.get("id"));
    verify(repo, times(5)).update(eq(Sql.INSERT_SESSION_QUESTION), org.mockito.ArgumentMatchers.<Object>any(),
        org.mockito.ArgumentMatchers.<Object>any(), org.mockito.ArgumentMatchers.<Object>any(),
        org.mockito.ArgumentMatchers.<Object>any());
  }

  @Test
  void completedAssessmentGradesAnswersAndUpdatesMastery() {
    var session = Map.<String, Object>of("id", 12L, "status", "IN_PROGRESS", "total_count", 5, "skill_id", 7L);
    when(repo.one(Sql.SKILL_CODE_BY_ID, 7L)).thenReturn(Map.of("code", "NUM-01"));
    var completed = Map.<String, Object>of("id", 12L, "status", "COMPLETED", "total_count", 5, "correct_count", 5);
    when(repo.one(Sql.OWNED_SESSION, 12L, 42L)).thenReturn(session, completed);
    var attempt = Map.<String, Object>of("id", 8L, "question", "question", "answer_key", "key", "answer_data", "answer");
    when(repo.rows(Sql.SESSION_ATTEMPTS_FOR_GRADE, 12L)).thenReturn(List.of(attempt, attempt, attempt, attempt, attempt));
    when(repo.object("question")).thenReturn(Map.of("type", "MULTIPLE_CHOICE", "representationId", "apples", "options", List.of(Map.of("id", "a"))));
    when(repo.object("key")).thenReturn(Map.of("optionId", "a"));
    when(repo.object("answer")).thenReturn(Map.of("type", "MULTIPLE_CHOICE", "optionId", "a"));
    when(repo.encode(org.mockito.ArgumentMatchers.any())).thenAnswer(call -> new ObjectMapper().writeValueAsString(call.getArgument(0)));
    when(repo.id(Sql.SKILL_ID_BY_CODE, "NUM-01")).thenReturn(7L);
    var graded = Map.<String, Object>of("question", "question", "is_correct", true, "counted_evidence", false);
    when(repo.rows(Sql.SESSION_ATTEMPTS_RESULT, 12L)).thenReturn(List.of(graded, graded, graded, graded, graded));
    var result = service.complete(42L, "session-12");
    assertEquals(5, result.get("correctCount"));
    assertEquals("NEARLY_MASTERED", result.get("mastery"));
    verify(repo).update(Sql.UPSERT_MASTERY, 42L, 7L, "NEARLY_MASTERED", 1.0, 5, 0);
  }

  @Test
  void recognitionFailureDoesNotPersistAnIncorrectAnswer() throws Exception {
    when(repo.one(Sql.OWNED_ATTEMPT, 8L, 42L)).thenReturn(Map.of(
        "id", 8L, "context", "PRACTICE", "status", "IN_PROGRESS", "question", "question", "answer_key", "key"));
    when(repo.object("question")).thenReturn(Map.of("type", "SPEAK_NUMBER"));
    when(repo.object("key")).thenReturn(Map.of("value", 5));
    var answer = new ObjectMapper().readTree("{\"type\":\"SPEAK_NUMBER\",\"recognitionStatus\":\"ERROR\"}");
    var error = assertThrows(GradingDispatcher.GradingException.class, () -> service.submitPractice(42L, "attempt-8", answer));
    assertEquals(GradingDispatcher.Failure.RECOGNITION_FAILURE, error.failure());
    verify(repo, never()).update(eq(Sql.SUBMIT_PRACTICE), org.mockito.ArgumentMatchers.<Object[]>any());
    verify(repo, never()).update(eq(Sql.UPSERT_MASTERY), org.mockito.ArgumentMatchers.<Object[]>any());
  }

  @Test
  void assessmentDraftReturnsOnlySavedWithoutGradingFeedback() throws Exception {
    when(repo.one(Sql.OWNED_ATTEMPT, 8L, 42L)).thenReturn(Map.of(
        "id", 8L, "context", "ASSESSMENT", "status", "IN_PROGRESS", "assessment_session_id", 12L, "question", "question"));
    when(repo.one(Sql.OWNED_SESSION, 12L, 42L)).thenReturn(Map.of("status", "IN_PROGRESS"));
    when(repo.object("question")).thenReturn(Map.of("type", "MULTIPLE_CHOICE", "options", List.of(Map.of("id", "a"))));
    var answer = new ObjectMapper().readTree("{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"a\"}");
    assertEquals(Map.of("saved", true), service.saveDraft(42L, "attempt-8", answer));
    verify(repo).update(Sql.SAVE_DRAFT, answer.toString(), 8L);
  }
}
