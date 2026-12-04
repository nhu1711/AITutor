package com.aitutor.modules.auth.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aitutor.modules.auth.dto.AuthRequests.Register;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {
  @Mock JdbcTemplate database;
  @Mock PasswordEncoder passwordEncoder;
  @Mock AuthMailService mailService;

  @Test
  void registerHashesPasswordAndStoresOnlyOtpHmac() {
    when(database.queryForObject(anyString(), eq(Integer.class), any(), any())).thenReturn(0);
    when(database.queryForList(anyString(), eq(Long.class), anyString())).thenReturn(List.of(42L));
    when(database.queryForObject(anyString(), eq(Integer.class), anyLong(), anyString(), anyInt()))
        .thenReturn(0);
    when(passwordEncoder.encode("long-password")).thenReturn("encoded-password");

    AuthService service =
        new AuthService(database, passwordEncoder, mailService, "test-hmac-secret", 300, 60, 5);
    service.register(
        new Register(
            "STUDENT", "student01", "student@example.test", "long-password", "long-password"));

    verify(passwordEncoder).encode("long-password");
    verify(mailService)
        .sendOtp(eq("student@example.test"), anyString(), eq("EMAIL_VERIFICATION"), eq(5));
    verify(database, times(3)).update(anyString(), any(Object[].class));
  }

  @Test
  void registerSetsTeacherApprovalStatusToPendingForTeacherRole() {
    when(database.queryForObject(anyString(), eq(Integer.class), any(), any())).thenReturn(0);
    when(database.queryForList(anyString(), eq(Long.class), anyString())).thenReturn(List.of(77L));
    when(database.queryForObject(anyString(), eq(Integer.class), anyLong(), anyString(), anyInt()))
        .thenReturn(0);
    when(passwordEncoder.encode("LongPassword123")).thenReturn("encoded-password");

    AuthService service =
        new AuthService(database, passwordEncoder, mailService, "test-hmac-secret", 300, 60, 5);
    service.register(
        new Register(
            "TEACHER", "teacher01", "teacher@example.test", "LongPassword123", "LongPassword123"));

    verify(database)
        .update(
            anyString(),
            eq("teacher01"),
            eq("teacher@example.test"),
            eq("encoded-password"),
            eq("TEACHER"),
            eq("INACTIVE"),
            eq("PENDING"));
  }
}
