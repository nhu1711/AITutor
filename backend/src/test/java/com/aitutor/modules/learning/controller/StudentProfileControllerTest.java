package com.aitutor.modules.learning.controller;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.aitutor.common.ApiExceptionHandler;
import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.learning.service.StudentProfileService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;

class StudentProfileControllerTest {
  @Test
  void derivesIdentityFromSessionAndRejectsAnonymousOtherRolesAndInvalidQueries() throws Exception {
    var curriculum = mock(CurriculumLearningService.class);
    var service = mock(StudentProfileService.class);
    var mvc =
        MockMvcBuilders.standaloneSetup(new StudentProfileController(service, curriculum))
            .setControllerAdvice(new ApiExceptionHandler())
            .build();

    var student = new MockHttpSession();
    when(curriculum.student(student)).thenReturn(42L);
    when(service.history(42L, "ALL", 0))
        .thenReturn(new StudentProfileService.Page<>(List.of(), false));

    mvc.perform(get("/api/v1/learning/profile/history").session(student).param("studentId", "99"))
        .andExpect(status().isOk());
    verify(service).history(42L, "ALL", 0);
    verify(service, never()).history(eq(99L), anyString(), anyInt());

    when(service.history(42L, "ASSESSMENT", 1, "MATH", "TOP-NUM10", "NUM-01", 0))
        .thenReturn(new StudentProfileService.Page<>(List.of(), false));
    mvc.perform(
            get("/api/v1/learning/profile/history")
                .session(student)
                .param("type", "ASSESSMENT")
                .param("grade", "1")
                .param("subject", "MATH")
                .param("topic", "TOP-NUM10")
                .param("skill", "NUM-01"))
        .andExpect(status().isOk());
    verify(service).history(42L, "ASSESSMENT", 1, "MATH", "TOP-NUM10", "NUM-01", 0);

    when(service.history(42L, "BAD", 0))
        .thenThrow(new IllegalArgumentException("Loại hoạt động không hợp lệ."));
    mvc.perform(get("/api/v1/learning/profile/history").session(student).param("type", "BAD"))
        .andExpect(status().isBadRequest());

    when(service.assessment(42L, 777L)).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));
    mvc.perform(get("/api/v1/learning/profile/assessment/777").session(student))
        .andExpect(status().isNotFound());

    var anonymous = new MockHttpSession();
    when(curriculum.student(anonymous)).thenThrow(new AuthenticationRequiredException());
    mvc.perform(get("/api/v1/learning/profile/skills").session(anonymous))
        .andExpect(status().isUnauthorized());

    var teacher = new MockHttpSession();
    when(curriculum.student(teacher))
        .thenThrow(new AccountAccessDeniedException("Student access required"));
    mvc.perform(get("/api/v1/learning/profile/skills").session(teacher))
        .andExpect(status().isForbidden());
  }
}
