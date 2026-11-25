package com.aitutor.modules.auth.controller;

import com.aitutor.modules.auth.dto.AuthRequests.Change;
import com.aitutor.modules.auth.dto.AuthRequests.EmailAddress;
import com.aitutor.modules.auth.dto.AuthRequests.Login;
import com.aitutor.modules.auth.dto.AuthRequests.Otp;
import com.aitutor.modules.auth.dto.AuthRequests.Register;
import com.aitutor.modules.auth.dto.AuthRequests.Reset;
import com.aitutor.modules.auth.dto.AuthRequests.OAuthCompleteRegistration;
import com.aitutor.modules.auth.security.AuthRateLimiter;
import com.aitutor.modules.auth.service.AuthService;
import com.aitutor.modules.auth.service.GoogleOAuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
  private final AuthService authService;
  private final AuthRateLimiter rateLimiter;
  private final boolean secureCookies;
  private final GoogleOAuthService googleOAuthService;

  public AuthController(
      AuthService authService,
      GoogleOAuthService googleOAuthService,
      AuthRateLimiter rateLimiter,
      @Value("${COOKIE_SECURE:false}") boolean secureCookies) {
    this.authService = authService;
    this.googleOAuthService = googleOAuthService;
    this.rateLimiter = rateLimiter;
    this.secureCookies = secureCookies;
  }

  @PostMapping("/register")
  ResponseEntity<Void> register(
      @Valid @RequestBody Register request, HttpServletRequest httpRequest) {
    limit("register", request.email(), httpRequest, 5, 3600);
    authService.register(request);
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/verify-email")
  ResponseEntity<Void> verifyEmail(@Valid @RequestBody Otp request) {
    authService.verifyEmail(request);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/resend-verification-otp")
  ResponseEntity<Void> resendVerification(
      @Valid @RequestBody EmailAddress request, HttpServletRequest httpRequest) {
    limit("resend-verification", request.email(), httpRequest, 5, 3600);
    authService.resendVerification(request.email());
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/login")
  Map<String, Object> login(
      @Valid @RequestBody Login request, HttpSession session, HttpServletRequest httpRequest) {
    limit("login", request.identifier(), httpRequest, 10, 900);
    return authService.login(request, session);
  }

  @PostMapping("/logout")
  ResponseEntity<Void> logout(HttpSession session) {
    session.invalidate();
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/me")
  Map<String, Object> me(HttpSession session) {
    return authService.currentUser(session);
  }

  @GetMapping("/csrf")
  Map<String, String> csrf(CsrfToken token) {
    return Map.of("headerName", token.getHeaderName(), "token", token.getToken());
  }

  @GetMapping("/oauth/status")
  Map<String, Boolean> oauthStatus(HttpSession session) {
    return Map.of("pendingRegistration", session.getAttribute("oauthRegistrationToken") instanceof String);
  }

  @PostMapping("/oauth/complete-registration")
  Map<String, String> completeOAuthRegistration(
      @Valid @RequestBody OAuthCompleteRegistration request, HttpSession session) {
    String role = googleOAuthService.completeRegistration(request.username(), request.role(), session);
    return Map.of("role", role);
  }


  @PostMapping("/forgot-password")
  ResponseEntity<Void> forgotPassword(
      @Valid @RequestBody EmailAddress request, HttpServletRequest httpRequest) {
    limit("forgot-password", request.email(), httpRequest, 5, 3600);
    authService.requestPasswordReset(request.email());
    return ResponseEntity.accepted().build();
  }

  @PostMapping("/verify-reset-otp")
  ResponseEntity<Void> verifyResetOtp(@Valid @RequestBody Otp request) {
    String authorization = authService.verifyResetOtp(request);
    return ResponseEntity.noContent()
        .header(HttpHeaders.SET_COOKIE, resetAuthorizationCookie(authorization, 600).toString())
        .build();
  }

  @PostMapping("/reset-password")
  ResponseEntity<Void> resetPassword(
      @Valid @RequestBody Reset request,
      @CookieValue(name = "RESET_AUTHORIZATION", required = false) String authorization) {
    authService.resetPassword(request, authorization);
    return ResponseEntity.noContent()
        .header(HttpHeaders.SET_COOKIE, resetAuthorizationCookie("", 0).toString())
        .build();
  }

  @PostMapping("/change-password")
  ResponseEntity<Void> changePassword(@Valid @RequestBody Change request, HttpSession session) {
    authService.changePassword(request, session);
    return ResponseEntity.noContent().build();
  }

  private void limit(
      String action, String identifier, HttpServletRequest request, int limit, int windowSeconds) {
    String clientKey = request.getRemoteAddr() + ":" + identifier.trim().toLowerCase();
    rateLimiter.check(action, clientKey, limit, windowSeconds);
  }

  private ResponseCookie resetAuthorizationCookie(String value, long maxAgeSeconds) {
    return ResponseCookie.from("RESET_AUTHORIZATION", value)
        .httpOnly(true)
        .secure(secureCookies)
        .sameSite("Lax")
        .path("/api/v1/auth/reset-password")
        .maxAge(maxAgeSeconds)
        .build();
  }
}
