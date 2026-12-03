package com.aitutor.modules.learning.controller;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import com.aitutor.common.ApiExceptionHandler;
import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.learning.service.StudentProfileService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class StudentProfileControllerTest {
  @Test void derivesIdentityFromSessionAndRejectsAnonymousAndOtherRoles() throws Exception {
    var curriculum=mock(CurriculumLearningService.class); var service=mock(StudentProfileService.class);
    var mvc=MockMvcBuilders.standaloneSetup(new StudentProfileController(service,curriculum)).setControllerAdvice(new ApiExceptionHandler()).build();
    var student=new MockHttpSession(); when(curriculum.student(student)).thenReturn(42L);
    when(service.history(42L,"ALL",0)).thenReturn(new StudentProfileService.Page<>(List.of(),false));
    mvc.perform(get("/api/v1/learning/profile/history").session(student).param("studentId","99")).andExpect(status().isOk());
    verify(service).history(42L,"ALL",0); verify(service,never()).history(eq(99L),anyString(),anyInt());
    var anonymous=new MockHttpSession(); when(curriculum.student(anonymous)).thenThrow(new AuthenticationRequiredException());
    mvc.perform(get("/api/v1/learning/profile/skills").session(anonymous)).andExpect(status().isUnauthorized());
    var teacher=new MockHttpSession(); when(curriculum.student(teacher)).thenThrow(new AccountAccessDeniedException("Student access required"));
    mvc.perform(get("/api/v1/learning/profile/skills").session(teacher)).andExpect(status().isForbidden());
  }
}
