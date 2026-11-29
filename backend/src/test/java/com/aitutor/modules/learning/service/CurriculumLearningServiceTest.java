package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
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
}
