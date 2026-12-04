package com.aitutor.modules.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.aitutor.modules.admin.dto.AdminUserDtos.ReviewTeacherRequest;
import com.aitutor.modules.admin.dto.AdminUserDtos.UpdateUserRoleRequest;
import com.aitutor.modules.admin.dto.AdminUserDtos.UpdateUserStatusRequest;
import com.aitutor.modules.admin.repository.AdminUserRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class AdminUserServiceTest {
  private final AdminAuthService auth = mock(AdminAuthService.class);
  private final AdminUserRepository repo = mock(AdminUserRepository.class);
  private final AdminUserService service = new AdminUserService(auth, repo);
  private final MockHttpSession session = new MockHttpSession();

  private Map<String, Object> userRow(long id, String username, String role, String status, String approval) {
    var row = new HashMap<String, Object>();
    row.put("id", id);
    row.put("username", username);
    row.put("email", username + "@example.test");
    row.put("full_name", "User " + username);
    row.put("role", role);
    row.put("status", status);
    row.put("grade_id", null);
    row.put("grade_name", null);
    row.put("email_verified_at", Timestamp.from(Instant.now()));
    row.put("teacher_approval_status", approval);
    row.put("teacher_reviewed_at", null);
    row.put("teacher_reviewed_by", null);
    row.put("created_at", Timestamp.from(Instant.now()));
    return row;
  }

  private void mockActiveAdmin(long adminId) {
    when(auth.mfaUser(session)).thenReturn(adminId);
    when(repo.activeAdmin(adminId)).thenReturn(true);
  }

  @Test
  void rejectsMissingMfaSessionBeforeTouchingRepository() {
    when(auth.mfaUser(session)).thenThrow(new AuthenticationRequiredException());
    assertThrows(
        AuthenticationRequiredException.class,
        () -> service.listUsers(session, null, null, null, null));
    verifyNoInteractions(repo);
  }

  @Test
  void approvesPendingTeacherAndRejectsNonTeacherApproval() {
    mockActiveAdmin(1L);
    when(repo.findById(20L, true)).thenReturn(userRow(20L, "co_lan", "TEACHER", "ACTIVE", "PENDING"));
    when(repo.findById(20L, false)).thenReturn(userRow(20L, "co_lan", "TEACHER", "ACTIVE", "APPROVED"));

    var updated = service.reviewTeacher(session, 20L, new ReviewTeacherRequest("APPROVED"));
    assertEquals("APPROVED", updated.teacherApprovalStatus());
    verify(repo).reviewTeacher(20L, "APPROVED", 1L);
    verify(repo).audit(eq(1L), eq(20L), eq("ADMIN_TEACHER_APPROVAL_REVIEWED"), any());

    when(repo.findById(30L, true)).thenReturn(userRow(30L, "be_an", "STUDENT", "ACTIVE", "NOT_APPLICABLE"));
    assertThrows(
        IllegalArgumentException.class,
        () -> service.reviewTeacher(session, 30L, new ReviewTeacherRequest("APPROVED")));
  }

  @Test
  void preventsAdminFromLockingOrDemotingOwnAccount() {
    mockActiveAdmin(1L);
    assertThrows(
        IllegalArgumentException.class,
        () -> service.updateStatus(session, 1L, new UpdateUserStatusRequest("LOCKED")));
    assertThrows(
        IllegalArgumentException.class,
        () -> service.updateRole(session, 1L, new UpdateUserRoleRequest("TEACHER")));
    verify(repo, never()).updateStatus(anyLong(), any());
    verify(repo, never()).updateRole(anyLong(), any(), any(), any());
  }

  @Test
  void updatesRoleAndStatusWithAuditLogging() {
    mockActiveAdmin(1L);
    when(repo.findById(25L, true)).thenReturn(userRow(25L, "user25", "STUDENT", "ACTIVE", "NOT_APPLICABLE"));
    when(repo.findById(25L, false)).thenReturn(userRow(25L, "user25", "TEACHER", "ACTIVE", "APPROVED"));

    var roleResult = service.updateRole(session, 25L, new UpdateUserRoleRequest("TEACHER"));
    assertEquals("TEACHER", roleResult.role());
    verify(repo).updateRole(25L, "TEACHER", "APPROVED", 1L);
    verify(repo).audit(eq(1L), eq(25L), eq("ADMIN_USER_ROLE_UPDATED"), any());

    when(repo.findById(25L, true)).thenReturn(userRow(25L, "user25", "TEACHER", "ACTIVE", "APPROVED"));
    when(repo.findById(25L, false)).thenReturn(userRow(25L, "user25", "TEACHER", "LOCKED", "APPROVED"));
    var statusResult = service.updateStatus(session, 25L, new UpdateUserStatusRequest("LOCKED"));
    assertEquals("LOCKED", statusResult.status());
    verify(repo).updateStatus(25L, "LOCKED");
    verify(repo).audit(eq(1L), eq(25L), eq("ADMIN_USER_STATUS_UPDATED"), any());
  }
}
