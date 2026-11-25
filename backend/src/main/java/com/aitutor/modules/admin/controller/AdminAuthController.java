package com.aitutor.modules.admin.controller;

import com.aitutor.modules.admin.dto.AdminAuthRequests.Login;
import com.aitutor.modules.admin.dto.AdminAuthRequests.RecoveryCode;
import com.aitutor.modules.admin.dto.AdminAuthRequests.Totp;
import com.aitutor.modules.admin.service.AdminAuthService;
import com.aitutor.modules.auth.security.AuthRateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/auth")
public class AdminAuthController {
  private final AdminAuthService service;
  private final AuthRateLimiter limiter;

  public AdminAuthController(AdminAuthService service, AuthRateLimiter limiter) {
    this.service = service;
    this.limiter = limiter;
  }

  @PostMapping("/login")
  Map<String, Object> login(
      @Valid @RequestBody Login request,
      HttpSession session,
      HttpServletRequest http) {
    limit("admin-login", request.identifier(), http, 5, 900);
    try {
      Map<String, Object> result = service.login(request.identifier(), request.password(), session);
      http.changeSessionId();
      return result;
    } catch (IllegalArgumentException error) {
      service.recordLoginFailure();
      throw error;
    }
  }

  @PostMapping("/mfa/setup")
  Map<String, String> setup(HttpSession session) { return service.setup(session); }

  @PostMapping("/mfa/confirm")
  Map<String, Object> confirm(@Valid @RequestBody Totp request, HttpSession session, HttpServletRequest http) {
    limit("admin-mfa", "setup", http, 5, 900);
    try {
      return service.confirm(request.code(), session);
    } catch (IllegalArgumentException error) {
      service.recordMfaFailure(session);
      throw error;
    }
  }

  @PostMapping("/mfa/verify")
  Map<String, Object> verify(@Valid @RequestBody Totp request, HttpSession session, HttpServletRequest http) {
    limit("admin-mfa", "verify", http, 5, 900);
    try {
      return service.verify(request.code(), session);
    } catch (IllegalArgumentException error) {
      service.recordMfaFailure(session);
      throw error;
    }
  }

  @PostMapping("/mfa/recovery")
  Map<String, Object> recovery(@Valid @RequestBody RecoveryCode request, HttpSession session, HttpServletRequest http) {
    limit("admin-mfa", "recovery", http, 5, 900);
    try {
      return service.verifyRecovery(request.code(), session);
    } catch (IllegalArgumentException error) {
      service.recordMfaFailure(session);
      throw error;
    }
  }

  @PostMapping("/logout")
  ResponseEntity<Void> logout(HttpSession session) { service.logout(session); return ResponseEntity.noContent().build(); }

  @GetMapping("/me")
  Map<String, Object> me(HttpSession session) { return service.me(session); }

  private void limit(String action, String identifier, HttpServletRequest request, int count, int seconds) {
    limiter.check(action, request.getRemoteAddr() + ":" + identifier, count, seconds);
  }
}
