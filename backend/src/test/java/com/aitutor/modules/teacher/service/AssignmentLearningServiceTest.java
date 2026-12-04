package com.aitutor.modules.teacher.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.learning.service.MasteryPolicyRegistry;
import com.aitutor.modules.learning.service.StudentLearningService;
import com.aitutor.modules.teacher.repository.AssignmentLearningRepository;
import com.aitutor.modules.teacher.repository.TeacherCoreRepository;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpSession;

class AssignmentLearningServiceTest {
  private final AssignmentLearningRepository assignments = Mockito.mock(AssignmentLearningRepository.class);
  private final TeacherCoreRepository teacherContent = Mockito.mock(TeacherCoreRepository.class);
  private final StudentLearningService learning = Mockito.mock(StudentLearningService.class);
  private final LearningRepository learningRepo = Mockito.mock(LearningRepository.class);
  private final CurriculumLearningService curriculum = new CurriculumLearningService(learningRepo);
  private final MasteryPolicyRegistry policies = Mockito.mock(MasteryPolicyRegistry.class);
  private final AssignmentLearningService service = new AssignmentLearningService(
      assignments, teacherContent, learning, learningRepo, curriculum, policies);
  private final MockHttpSession session = new MockHttpSession();

  @BeforeEach
  void setup() {
    when(learning.student(session)).thenReturn(42L);
  }

  private Map<String, Object> assignmentRow(String type, String studentStatus, Instant availableFrom, Instant dueAt) {
    var row = new HashMap<String, Object>();
    row.put("id", 10L);
    row.put("title", "Bài giao thử nghiệm");
    row.put("assignment_type", type);
    row.put("status", "PUBLISHED");
    row.put("student_status", studentStatus);
    row.put("available_from", availableFrom == null ? null : Timestamp.from(availableFrom));
    row.put("due_at", dueAt == null ? null : Timestamp.from(dueAt));
    row.put("classroom_name", "Lớp 1A");
    return row;
  }

  @Test
  void practiceExercisesResolvesMultiSkillLessonIdsAndBlocksEarlyPeeking() {
    when(assignments.assigned(42L, 10L, false)).thenReturn(null);
    assertThrows(AccountAccessDeniedException.class, () -> service.practiceExercises(session, 10L));

    when(assignments.assigned(42L, 10L, false))
        .thenReturn(assignmentRow("PRACTICE", "ASSIGNED", Instant.now().plusSeconds(3600), null));
    assertThrows(IllegalArgumentException.class, () -> service.practiceExercises(session, 10L));

    when(assignments.assigned(42L, 10L, false))
        .thenReturn(assignmentRow("PRACTICE", "IN_PROGRESS", Instant.now().minusSeconds(60), null));
    var item = new HashMap<String, Object>();
    item.put("exercise_id", 99L);
    item.put("public_id", "ops01-p1");
    item.put("question", "{\"id\":\"ops01-p1\",\"type\":\"OPS_ACTIVITY\"}");
    item.put("lesson_code", "L-OPS-01");
    item.put("lesson_title", "Phép cộng trong phạm vi 10");
    item.put("skill_code", "OPS-01");
    item.put("skill_name", "Cộng phạm vi 10");
    item.put("completed", false);
    item.put("latest_correct", null);
    item.put("active_attempt_id", 77L);
    when(assignments.practiceExercises(10L, 42L)).thenReturn(List.of(item));
    when(learningRepo.object(item.get("question")))
        .thenReturn(Map.of("id", "ops01-p1", "type", "OPS_ACTIVITY"));

    var result = service.practiceExercises(session, 10L);
    assertEquals(1, result.size());
    assertEquals("ops01-p1", result.get(0).get("exerciseId"));
    assertEquals("lesson-ops-01", result.get(0).get("lessonId"));
    assertEquals("OPS-01", result.get(0).get("skillCode"));
    assertFalse((Boolean) result.get(0).get("completed"));
    assertNull(result.get(0).get("latestCorrect"));
    assertEquals("attempt-77", result.get(0).get("activeRunId"));
    assertTrue(result.get(0).get("exercise") instanceof Map<?, ?>);
  }

  @Test
  void openPracticeSupportsNonNum01Lessons() {
    when(assignments.assigned(42L, 10L, true))
        .thenReturn(assignmentRow("PRACTICE", "ASSIGNED", null, Instant.now().plusSeconds(3600)));
    when(assignments.practiceItem(10L, "ops01-p1")).thenReturn(Map.of(
        "exercise_id", 99L, "public_id", "ops01-p1", "lesson_id", 20L, "lesson_code", "L-OPS-01"));
    when(assignments.activePractice(42L, 99L)).thenReturn(null);
    when(learning.openPractice(42L, "ops01-p1", "lesson-ops-01", true))
        .thenReturn(Map.of("run", Map.of("id", "attempt-501")));

    var opened = service.openPractice(session, 10L, "ops01-p1");
    assertEquals(10L, opened.get("assignmentId"));
    verify(learning).openPractice(42L, "ops01-p1", "lesson-ops-01", true);
    verify(assignments).linkPractice(42L, 501L, 10L);
  }

  @Test
  void startAssessmentBlocksRetakeAfterCompletion() {
    when(assignments.assigned(42L, 10L, true))
        .thenReturn(assignmentRow("ASSESSMENT", "COMPLETED", null, Instant.now().plusSeconds(3600)));

    assertThrows(IllegalArgumentException.class, () -> service.startAssessment(session, 10L));
    verify(assignments, never()).createSession(anyLong(), anyLong(), anyLong(), anyLong(), anyLong(), anyInt(), anyInt());
  }

  @Test
  void startAssessmentSupportsNonNum01Skills() {
    when(assignments.assigned(42L, 10L, true))
        .thenReturn(assignmentRow("ASSESSMENT", "ASSIGNED", null, Instant.now().plusSeconds(3600)));
    var assessment = new HashMap<String, Object>();
    assessment.put("assessment_id", 55L);
    assessment.put("code", "assessment-teacher-num04");
    assessment.put("status", "PUBLISHED");
    assessment.put("created_by_teacher_id", 7L);
    when(assignments.assessmentItem(10L)).thenReturn(assessment);
    when(learningRepo.one(Sql.LOCK_STUDENT_ASSESS, 42L)).thenReturn(Map.of("id", 42L));
    when(assignments.activeSession(42L, 55L)).thenReturn(null);
    when(assignments.sessionCount(42L, 55L)).thenReturn(0L);
    var question = Map.<String, Object>of(
        "exercise_id", 1L, "version_id", 10L, "skill_id", 4L,
        "skill_code", "NUM-04", "lesson_id", 8L, "lesson_code", "L-NUM-ORDER");
    when(assignments.assessmentQuestions(55L, "")).thenReturn(List.of(question, question, question, question, question));
    when(policies.supports("NUM-04", "num04-v1")).thenReturn(true);
    when(assignments.createSession(10L, 55L, 42L, 4L, 8L, 1, 5)).thenReturn(888L);
    when(learning.resumeSession(42L, 888L)).thenReturn(Map.of("id", "session-888"));

    var started = service.startAssessment(session, 10L);
    assertEquals("session-888", started.get("id"));
    verify(assignments).createSession(10L, 55L, 42L, 4L, 8L, 1, 5);
    verify(assignments).markInProgress(42L, 10L);
  }
}
