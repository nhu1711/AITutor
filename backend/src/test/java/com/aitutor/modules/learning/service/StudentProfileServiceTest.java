package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aitutor.modules.learning.repository.StudentProfileRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class StudentProfileServiceTest {
  private final StudentProfileRepository repo = mock(StudentProfileRepository.class);
  private final StudentProfileService service =
      new StudentProfileService(repo, new ObjectMapper());

  @Test
  void rejectsCrossStudentDetailsAndBoundsHistory() {
    when(repo.practice(2, 10)).thenReturn(List.of());
    assertThrows(ResponseStatusException.class, () -> service.practice(2, 10));
    assertThrows(ResponseStatusException.class, () -> service.assessment(2, 10));
    assertThrows(IllegalArgumentException.class, () -> service.history(1, "ALL", -1));
    assertThrows(IllegalArgumentException.class, () -> service.history(1, "ALL", 501));
    assertThrows(IllegalArgumentException.class, () -> service.history(1, "INVALID", 0));
    assertThrows(IllegalArgumentException.class, () -> service.history(1, "ALL", "DROP TABLE", 0));
    assertThrows(IllegalArgumentException.class, () -> service.history(1, "ALL", 13, null, null, 0));
    assertThrows(
        IllegalArgumentException.class,
        () -> service.history(1, "ALL", 1, "bad subject!", null, null, 0));
    assertThrows(
        IllegalArgumentException.class,
        () -> service.history(1, "ALL", 1, "bad topic!", null, 0));
    verify(repo, never())
        .history(
            anyLong(),
            anyString(),
            any(),
            anyString(),
            anyString(),
            anyString(),
            anyInt(),
            anyInt());
  }

  @Test
  void paginatesHistoryTo20ItemsAndMapsCurriculumHierarchy() {
    var rows = new ArrayList<Map<String, Object>>();
    for (int i = 1; i <= 21; i++) {
      var row = new HashMap<String, Object>();
      row.put("kind", "PRACTICE");
      row.put("id", (long) i);
      row.put("grade_number", 1);
      row.put("grade_name", "Lớp 1");
      row.put("subject_code", "MATH");
      row.put("subject_name", "Toán");
      row.put("topic_code", "TOP-NUM10");
      row.put("topic_name", "Các số từ 0 đến 10");
      row.put("lesson_code", "L-NUM-COUNT");
      row.put("lesson_title", "Đếm số");
      row.put("skill_code", "NUM-01");
      row.put("title", "Câu " + i);
      row.put("completed_at", "2026-12-03T10:00:00Z");
      row.put("is_correct", true);
      rows.add(row);
    }
    when(repo.history(1L, "PRACTICE", 1, "MATH", "TOP-NUM10", "NUM-01", 21, 20)).thenReturn(rows);

    var page = service.history(1L, "PRACTICE", 1, "MATH", "TOP-NUM10", "NUM-01", 1);
    assertEquals(20, page.items().size());
    assertTrue(page.hasMore());
    assertEquals("Lớp 1", page.items().get(0).gradeName());
    assertEquals("Toán", page.items().get(0).subjectName());
    assertEquals("Các số từ 0 đến 10", page.items().get(0).topicName());
  }

  @Test
  void legacyAssessmentDoesNotInventMasteryAndSnapshotUsesStoredCounts() {
    var legacy =
        Map.<String, Object>of(
            "grade_name", "Lớp 1",
            "subject_name", "Toán",
            "topic_name", "Các số từ 0 đến 10",
            "title", "Kiểm tra",
            "lesson_title", "Bài học",
            "skill_name", "Kỹ năng",
            "correct_count", 3,
            "total_count", 5);
    when(repo.assessment(1, 10)).thenReturn(List.of(legacy));

    var item = service.assessment(1, 10);
    assertFalse(item.snapshotAvailable());
    assertNull(item.recordedMastery());
    assertEquals(3, item.correctCount());
    assertEquals("Lớp 1", item.gradeName());

    var snapshot = new HashMap<>(legacy);
    snapshot.put("snapshot_id", 10L);
    snapshot.put("mastery_level", "MASTERED");
    snapshot.put("snapshot_correct", 4);
    snapshot.put("valid_count", 5);
    when(repo.assessment(1, 11)).thenReturn(List.of(snapshot));

    var saved = service.assessment(1, 11);
    assertTrue(saved.snapshotAvailable());
    assertEquals(4, saved.correctCount());
    assertEquals("MASTERED", saved.recordedMastery());
  }

  @Test
  void practiceShowsSubmittedMatchingLabelsWithoutPrivateKeyAndHandlesNullHints() {
    var row = new HashMap<String, Object>();
    row.put("grade_name", "Lớp 1");
    row.put("subject_name", "Toán");
    row.put("topic_name", "Các số từ 0 đến 10");
    row.put("lesson_title", "Nối số");
    row.put("title", "Nối thẻ");
    row.put("exercise_id", 55L);
    row.put("lesson_id", 3L);
    row.put("hint_count", null);
    row.put("is_correct", true);
    row.put(
        "question",
        "{\"matchingLeftCards\":[{\"id\":\"l\",\"label\":\"Ba\"}],"
            + "\"matchingRightCards\":[{\"id\":\"r\",\"label\":\"3\"}]}");
    row.put("answer", "{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"l\",\"rightId\":\"r\"}]}");
    when(repo.practice(1, 10)).thenReturn(List.of(row));
    var attempt1 = new HashMap<String, Object>(row);
    attempt1.put("id", 9L);
    attempt1.put("attempt_number", 1);
    attempt1.put("is_correct", false);
    attempt1.put("hint_count", 2);
    attempt1.put("submitted_at", "2026-12-03T08:00:00Z");
    attempt1.put("total_attempts", 2);
    attempt1.put("correct_attempts", 1);
    var attempt2 = new HashMap<String, Object>(row);
    attempt2.put("id", 10L);
    attempt2.put("attempt_number", 2);
    attempt2.put("is_correct", true);
    attempt2.put("hint_count", 0);
    attempt2.put("submitted_at", "2026-12-03T09:00:00Z");
    attempt2.put("total_attempts", 2);
    attempt2.put("correct_attempts", 1);
    when(repo.practiceAttemptsForExercise(1, 55L, 3L, 20)).thenReturn(List.of(attempt2, attempt1));

    var detail = service.practice(1, 10);
    assertEquals("Ba ↔ 3", detail.answerText());
    assertEquals(0, detail.hintCount());
    assertEquals("Lớp 1", detail.gradeName());
    assertEquals("Nối số", detail.lessonTitle());
    assertEquals(2, detail.attemptCount());
    assertEquals(1, detail.correctAttemptCount());
    assertEquals(2, detail.attempts().size());

    var blankSpeak =
        Map.<String, Object>of(
            "title", "Đọc số",
            "hint_count", 0,
            "is_correct", false,
            "question", "{}",
            "answer", "{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"   \"}");
    when(repo.practice(1, 11)).thenReturn(List.of(blankSpeak));
    assertEquals("Chưa có câu trả lời", service.practice(1, 11).answerText());
  }
}
