package com.aitutor.modules.admin.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.aitutor.modules.admin.repository.AdminAssessmentSetRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.service.StudentLearningService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class AdminAssessmentSetServiceTest {
  @Test void missingMfaNeverAccessesAssessmentData() {
    var auth=mock(AdminAuthService.class);
    var repository=mock(AdminAssessmentSetRepository.class);
    var learning=mock(StudentLearningService.class);
    var session=new MockHttpSession();
    when(auth.mfaUser(session)).thenThrow(new AuthenticationRequiredException());
    var service=new AdminAssessmentSetService(auth,repository,learning);
    assertThrows(AuthenticationRequiredException.class, () -> service.list(session));
    assertThrows(AuthenticationRequiredException.class, () -> service.select(session,1));
    verifyNoInteractions(repository,learning);
  }
}
