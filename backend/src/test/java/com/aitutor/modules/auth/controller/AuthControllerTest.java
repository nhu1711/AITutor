package com.aitutor.modules.auth.controller;

import static org.mockito.Mockito.doThrow;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.aitutor.config.SecurityConfig;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.auth.security.AuthRateLimiter;
import com.aitutor.modules.auth.security.GoogleOAuthSuccessHandler;
import com.aitutor.modules.auth.service.AuthService;
import com.aitutor.modules.auth.service.GoogleOAuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(AuthController.class)
@Import(SecurityConfig.class)
class AuthControllerTest {
  @Autowired MockMvc mvc;
  @MockBean AuthService auth;
  @MockBean AuthRateLimiter rateLimiter;
  @MockBean GoogleOAuthService googleOAuthService;
  @MockBean GoogleOAuthSuccessHandler googleOAuthSuccessHandler;

  @Test
  void registerRequiresCsrf() throws Exception {
    mvc.perform(
            post("/api/v1/auth/register")
                .contentType("application/json")
                .content(
                    "{\"role\":\"STUDENT\",\"username\":\"student01\",\"email\":\"s@example.test\",\"password\":\"LongPassword123\",\"confirmPassword\":\"LongPassword123\"}"))
        .andExpect(status().isForbidden());
  }

  @Test
  void registerAcceptsValidCsrfRequest() throws Exception {
    mvc.perform(
            post("/api/v1/auth/register")
                .with(csrf())
                .contentType("application/json")
                .content(
                    "{\"role\":\"STUDENT\",\"username\":\"student01\",\"email\":\"s@example.test\",\"password\":\"LongPassword123\",\"confirmPassword\":\"LongPassword123\"}"))
        .andExpect(status().isAccepted());
  }

  @Test
  void registerAcceptsParentRoleThroughTheExistingVerificationFlow() throws Exception {
    mvc.perform(
            post("/api/v1/auth/register")
                .with(csrf())
                .contentType("application/json")
                .content(
                    "{\"role\":\"PARENT\",\"username\":\"parent01\",\"email\":\"p@example.test\",\"password\":\"LongPassword123\",\"confirmPassword\":\"LongPassword123\"}"))
        .andExpect(status().isAccepted());
  }

  @Test
  void registerRejectsPasswordWithoutRequiredCharacterTypes() throws Exception {
    mvc.perform(
            post("/api/v1/auth/register")
                .with(csrf())
                .contentType("application/json")
                .content(
                    "{\"role\":\"STUDENT\",\"username\":\"student01\",\"email\":\"s@example.test\",\"password\":\"onlylowercase\",\"confirmPassword\":\"onlylowercase\"}"))
        .andExpect(status().isBadRequest());
  }

  @Test
  void meReturnsUnauthorizedWhenThereIsNoAuthenticatedSession() throws Exception {
    doThrow(new AuthenticationRequiredException())
        .when(auth)
        .currentUser(org.mockito.ArgumentMatchers.any());

    mvc.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
  }
}
