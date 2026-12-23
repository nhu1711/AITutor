package com.aitutor.modules.teacher.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import com.aitutor.modules.learning.service.StudentProfileService;
import com.aitutor.modules.teacher.repository.TeacherCoreRepository;
import com.aitutor.modules.teacher.repository.TeacherInsightsRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class TeacherStudentProfileControllerTest {
  @Test void checksTeacherClassAndMembershipBeforeReading() {
    var profiles = mock(StudentProfileService.class);
    var access = mock(TeacherLearningRepository.class);
    var classes = mock(TeacherInsightsRepository.class);
    var controller = new TeacherStudentProfileController(profiles, access, classes, mock(TeacherCoreRepository.class));
    var session = new MockHttpSession();
    assertThrows(AuthenticationRequiredException.class, () -> controller.skills(10, 42, session));
    session.setAttribute("userId", 7L);
    when(access.activeTeacher(7)).thenReturn(true);
    assertThrows(AccountAccessDeniedException.class, () -> controller.skills(10, 42, session));
    when(classes.ownsClass(7, 10)).thenReturn(true);
    assertThrows(AccountAccessDeniedException.class, () -> controller.history(10, 42, "ALL", null, null, null, null, 0, session));
    verifyNoInteractions(profiles);
    when(classes.studentInClass(10, 42)).thenReturn(true);
    when(profiles.skills(42)).thenReturn(List.of());
    assertEquals(List.of(), controller.skills(10, 42, session));
    verify(profiles).skills(42);
    assertThrows(AccountAccessDeniedException.class, () -> controller.practice(10, 43, 123, session));
  }
}
