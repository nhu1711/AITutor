package com.aitutor.modules.teacher.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import com.aitutor.modules.teacher.repository.TeacherInsightsRepository;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class TeacherAttemptReviewTest {
  private final TeacherInsightsRepository repo = mock(TeacherInsightsRepository.class);
  private final TeacherLearningRepository access = mock(TeacherLearningRepository.class);
  private final TeacherCoreService assignments = mock(TeacherCoreService.class);
  private final TeacherInsightsService service = new TeacherInsightsService(repo, access, assignments);

  @Test
  void returnsTheSubmittedVersionAndHintsForAnEnrolledStudent() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 7L);
    when(access.activeTeacher(7L)).thenReturn(true);
    when(repo.ownsClass(7L, 3L)).thenReturn(true);
    when(repo.studentInClass(3L, 11L)).thenReturn(true);
    Map<String, Object> row = new HashMap<>();
    row.put("exercise_title", "Cùng đếm quả táo");
    row.put("context", "PRACTICE");
    row.put("attempt_number", 2);
    row.put("is_correct", false);
    row.put("submitted_at", Timestamp.from(Instant.parse("2026-12-20T10:00:00Z")));
    row.put("question_json", "{\"type\":\"TAP_TO_COUNT\",\"objects\":[{\"id\":\"apple\"}]}");
    row.put("answer_json", "{\"selectedIds\":[]}");
    row.put("correct_answer_json", "{\"objectIds\":[\"apple\"]}");
    when(repo.attemptReview(11L, 13L)).thenReturn(List.of(row));
    when(repo.attemptHints(13L)).thenReturn(List.of(Map.of("source", "AI",
        "content_json", "{\"text\":\"Hãy đếm từng quả\"}",
        "requested_at", Timestamp.from(Instant.parse("2026-12-20T09:59:00Z")))));

    var review = service.attemptReview(session, 3L, 11L, 13L);

    assertEquals("TAP_TO_COUNT", review.question().get("type").asText());
    assertEquals("apple", review.correctAnswer().get("objectIds").get(0).asText());
    assertEquals("AI", review.hints().get(0).source());
  }

  @Test
  void deniesAccessToAStudentOutsideTheTeachersClass() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 7L);
    when(access.activeTeacher(7L)).thenReturn(true);
    when(repo.ownsClass(7L, 3L)).thenReturn(true);

    assertThrows(AccountAccessDeniedException.class,
        () -> service.attemptReview(session, 3L, 11L, 13L));
    verifyNoInteractions(assignments);
  }
}
