package com.aitutor.modules.teacher.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.teacher.dto.TeacherRequests.CreateAssessmentAssignment;
import com.aitutor.modules.teacher.dto.TeacherRequests.CreateAssignment;
import com.aitutor.modules.teacher.dto.TeacherRequests.CreateClass;
import com.aitutor.modules.teacher.repository.TeacherCoreRepository;
import com.aitutor.modules.teacher.repository.AssignmentLearningRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpSession;

class TeacherCoreServiceTest {
  private final TeacherCoreRepository repo = Mockito.mock(TeacherCoreRepository.class);
  private final TeacherLearningRepository access = Mockito.mock(TeacherLearningRepository.class);
  private final CurriculumLearningService student = Mockito.mock(CurriculumLearningService.class);
  private final TeacherCoreService service = new TeacherCoreService(repo, access, student,
      Mockito.mock(AssignmentLearningRepository.class));

  private MockHttpSession teacher() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 7L);
    when(access.activeTeacher(7L)).thenReturn(true);
    return session;
  }

  @Test
  void rejectsAnonymousAndUnapprovedTeacher() {
    assertThrows(AuthenticationRequiredException.class, () -> service.classes(new MockHttpSession()));
    var session = new MockHttpSession();
    session.setAttribute("userId", 7L);
    assertThrows(AccountAccessDeniedException.class, () -> service.classes(session));
  }

  @Test
  void accountReturnsOnlyTheAuthenticatedTeachersName() {
    when(repo.teacherName(7L)).thenReturn("Cô Demo Lan");
    assertEquals("Cô Demo Lan", service.account(teacher()).fullName());
    verify(repo).teacherName(7L);
    assertThrows(AuthenticationRequiredException.class, () -> service.account(new MockHttpSession()));
  }

  @Test
  void createsOwnedClassAndRejectsUnknownGrade() {
    var session = teacher();
    assertThrows(IllegalArgumentException.class,
        () -> service.createClass(session, new CreateClass("1A", 99L, "2026-2027")));
    when(repo.gradeExists(1L)).thenReturn(true);
    when(repo.createClass(eq(7L), eq("1A"), eq(1L), any(), eq("2026-2027")))
        .thenReturn(12L);
    when(repo.classroom(7L, 12L, false)).thenReturn(Map.of("id", 12L,
        "name", "1A", "class_code", "C-TEST", "grade_id", 1L, "student_count", 0L));
    assertEquals(12L, service.createClass(session,
        new CreateClass(" 1A ", 1L, "2026-2027")).id());
  }

  @Test
  void rejectsForeignClassAndStudent() {
    var session = teacher();
    when(repo.classroom(7L, 66L, false)).thenReturn(null);
    when(repo.classroom(7L, 66L, true)).thenReturn(null);
    assertThrows(AccountAccessDeniedException.class, () -> service.students(session, 66L));
    assertThrows(AccountAccessDeniedException.class, () -> service.createAssignment(session,
        new CreateAssignment(66L, "Bài tập", null, "PRACTICE", List.of(1L),
            List.of(42L), null, null)));
    when(repo.classroom(7L, 11L, true)).thenReturn(Map.of("id", 11L, "grade_id", 1L));
    when(repo.approvedExercise(2L, 1L)).thenReturn(true);
    assertThrows(AccountAccessDeniedException.class, () -> service.createAssignment(session,
        new CreateAssignment(11L, "Bài tập", null, "PRACTICE", List.of(2L),
            List.of(42L), null, null)));
    verify(repo, never()).createAssignment(any(Long.class), any(Long.class), any(), any(), any(), any(), any());
  }

  @Test
  void requiresValidAssessmentWindowAndPublishedContent() {
    var session = teacher();
    when(repo.classroom(7L, 11L, true)).thenReturn(Map.of("id", 11L, "grade_id", 1L));
    var start = Instant.now().plusSeconds(3600);
    assertThrows(IllegalArgumentException.class, () -> service.createAssignment(session,
        new CreateAssignment(11L, "Kiểm tra", null, "ASSESSMENT", List.of(3L),
            List.of(42L), start, start)));
    assertThrows(IllegalArgumentException.class, () -> service.createAssignment(session,
        new CreateAssignment(11L, "Kiểm tra", null, "ASSESSMENT", List.of(3L),
            List.of(42L), start, start.plusSeconds(3600))));
    assertThrows(IllegalArgumentException.class, () -> service.createAssignment(session,
        new CreateAssignment(11L, "Kiểm tra", null, "ASSESSMENT", List.of(3L),
            List.of(42L), null, Instant.parse("2020-01-01T00:00:00Z"))));
  }

  @Test
  void preservesRosterWhenOpenAssignmentExists() {
    var session = teacher();
    when(repo.classroom(7L, 11L, true)).thenReturn(Map.of("id", 11L, "grade_id", 1L));
    when(repo.enrolled(11L, 42L)).thenReturn(true);
    when(repo.hasOpenAssignment(11L, 42L)).thenReturn(true);
    assertThrows(IllegalArgumentException.class, () -> service.removeStudent(session, 11L, 42L));
    verify(repo, never()).removeStudent(11L, 42L);
  }

  @Test
  void teacherAssessmentRequiresFiveExercisesFromSingleSkill() {
    var session = teacher();
    when(repo.classroom(7L, 11L, true)).thenReturn(Map.of("id", 11L, "grade_id", 1L));
    for (long id : List.of(1L, 2L, 3L, 4L, 5L)) {
      when(repo.supportedAssessmentExercise(id, 1L)).thenReturn(true);
    }
    when(repo.distinctSkillCount(List.of(1L, 2L, 3L, 4L, 5L))).thenReturn(2);

    assertThrows(IllegalArgumentException.class, () -> service.createTeacherAssessment(session,
        new CreateAssessmentAssignment(11L, "Kiểm tra hỗn hợp", null,
            List.of(1L, 2L, 3L, 4L, 5L), List.of(42L), null, Instant.now().plusSeconds(3600))));
    verify(repo, never()).createAssessment(any(Long.class), any(), any(), any(), any(), any());
  }

  @Test
  void teacherAssessmentRejectsElevenQuestionRecognitionSkills() {
    var session = teacher();
    when(repo.classroom(7L, 11L, true)).thenReturn(Map.of("id", 11L, "grade_id", 1L));
    when(repo.hasElevenQuestionSkill(List.of(1L, 2L, 3L, 4L, 5L))).thenReturn(true);

    assertThrows(IllegalArgumentException.class, () -> service.createTeacherAssessment(session,
        new CreateAssessmentAssignment(11L, "Kiểm tra đọc số 5 câu", null,
            List.of(1L, 2L, 3L, 4L, 5L), List.of(42L), null, Instant.now().plusSeconds(3600))));
    verify(repo, never()).createAssessment(any(Long.class), any(), any(), any(), any(), any());
  }

  @Test
  void enrollAllowsActiveStudentWithoutGradeId() {
    var session = teacher();
    when(repo.classroom(7L, 11L, true)).thenReturn(Map.of("id", 11L, "grade_id", 1L));
    var studentRow = new java.util.HashMap<String, Object>();
    studentRow.put("id", 55L);
    studentRow.put("username", "new_student");
    studentRow.put("full_name", "new_student");
    studentRow.put("grade_id", null);
    when(repo.activeStudent("new_student")).thenReturn(studentRow);

    var enrolled = service.enroll(session, 11L, " new_student ");
    assertEquals(55L, enrolled.id());
    assertEquals("new_student", enrolled.username());
    org.junit.jupiter.api.Assertions.assertNull(enrolled.gradeId());
    verify(repo).enroll(11L, 55L);
  }

  @Test
  void contentPreviewReturnsPublishedQuestionWithoutAnswerKey() {
    var session = teacher();
    when(repo.classroom(7L, 11L, false)).thenReturn(Map.of("id", 11L, "grade_id", 1L));
    when(repo.approvedExercise(22L, 1L)).thenReturn(true);
    when(repo.exerciseQuestionPreview(22L, 1L)).thenReturn(List.of(Map.of(
        "id", 22L, "code", "EX-22", "title", "Đếm quả", "content_title", "Đếm quả",
        "version_number", 3, "question_json", "{\"type\":\"MULTIPLE_CHOICE\",\"instruction\":\"Đếm quả\"}")));

    var preview = service.contentPreview(session, 11L, 22L, "EXERCISE");

    assertEquals("EXERCISE", preview.kind());
    assertEquals("Đếm quả", preview.title());
    assertEquals("MULTIPLE_CHOICE", preview.questions().get(0).question().get("type").asText());
    verify(repo, never()).assessmentQuestionPreviews(22L);
  }

  @Test
  void contentPreviewRejectsForeignClassBeforeReadingQuestions() {
    var session = teacher();
    when(repo.classroom(7L, 66L, false)).thenReturn(null);

    assertThrows(AccountAccessDeniedException.class,
        () -> service.contentPreview(session, 66L, 22L, "EXERCISE"));

    verify(repo, never()).exerciseQuestionPreview(any(Long.class), any(Long.class));
  }
}
