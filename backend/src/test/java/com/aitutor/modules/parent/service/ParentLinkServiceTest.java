package com.aitutor.modules.parent.service;

import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aitutor.modules.parent.repository.ParentRepository;
import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpSession;

class ParentLinkServiceTest {
  private final ParentRepository repo = Mockito.mock(ParentRepository.class);
  private final ParentLinkService service = new ParentLinkService(repo);

  @Test
  void issuesOneTimeCodeButPersistsOnlyItsHash() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 15L);
    when(repo.activeStudent(15L)).thenReturn(true);
    when(repo.createLinkCode(eq(15L), anyString(), any(Instant.class)))
        .thenReturn(Instant.now().plusSeconds(900));

    var issued = service.issueCode(session);

    assertTrue(issued.code().length() >= 40);
    var storedHash = ArgumentCaptor.forClass(String.class);
    verify(repo).createLinkCode(eq(15L), storedHash.capture(), any(Instant.class));
    assertNotEquals(issued.code(), storedHash.getValue());
    assertTrue(storedHash.getValue().matches("[a-f0-9]{64}"));
  }

  @Test
  void rejectsMalformedCodeBeforeDatabaseLookup() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 22L);
    when(repo.activeParent(22L)).thenReturn(true);

    org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class,
        () -> service.redeemCode(session, "short"));
    Mockito.verify(repo, Mockito.never()).redeemLinkCode(anyLong(), anyString());
  }

  @Test
  void onlyAnActiveParentCanRedeemAStudentCode() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 15L);
    when(repo.activeParent(15L)).thenReturn(false);
    org.junit.jupiter.api.Assertions.assertThrows(AccountAccessDeniedException.class,
        () -> service.redeemCode(session, "a".repeat(43)));
    Mockito.verify(repo, Mockito.never()).redeemLinkCode(anyLong(), anyString());
  }

  @Test
  void skillsCarryTheTopicAndLessonTheChildSeesInTheStudentArea() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 22L);
    when(repo.activeParent(22L)).thenReturn(true);
    when(repo.linked(22L, 7L)).thenReturn(true);
    when(repo.child(7L)).thenReturn(java.util.Map.of("id", 7L));
    when(repo.skills(eq(7L), any(Instant.class), any(Instant.class))).thenReturn(java.util.List.of(
        java.util.Map.<String, Object>of("skill_code", "NUM-01", "skill_name", "Đếm đồ vật", "mastery_level", "DEVELOPING"),
        java.util.Map.<String, Object>of("skill_code", "NUM-99", "skill_name", "Chưa có bài", "mastery_level", "NOT_STARTED")));
    when(repo.skillLessons()).thenReturn(java.util.List.of(
        java.util.Map.<String, Object>of("skill_code", "NUM-01", "lesson_title", "Đếm đến 10", "lesson_order", 1,
            "topic_name", "Các số từ 0 đến 10", "topic_order", 1, "role", "PRIMARY"),
        java.util.Map.<String, Object>of("skill_code", "NUM-01", "lesson_title", "Bài khác", "lesson_order", 2,
            "topic_name", "Chủ đề khác", "topic_order", 2, "role", "SECONDARY")));

    var skills = service.report(session, 7L, null, null).skills();

    org.junit.jupiter.api.Assertions.assertEquals("Các số từ 0 đến 10", skills.get(0).topicName());
    org.junit.jupiter.api.Assertions.assertEquals("Đếm đến 10", skills.get(0).lessonTitle());
    org.junit.jupiter.api.Assertions.assertNull(skills.get(1).topicName());
    org.junit.jupiter.api.Assertions.assertNull(skills.get(1).lessonOrder());
  }
}
