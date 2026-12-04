package com.aitutor.modules.admin.service;

import com.aitutor.modules.admin.dto.AdminUserDtos.AdminUserSummary;
import com.aitutor.modules.admin.dto.AdminUserDtos.ReviewTeacherRequest;
import com.aitutor.modules.admin.dto.AdminUserDtos.UpdateUserRoleRequest;
import com.aitutor.modules.admin.dto.AdminUserDtos.UpdateUserStatusRequest;
import com.aitutor.modules.admin.repository.AdminUserRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class AdminUserService {
  private static final Set<String> VALID_ROLES = Set.of("STUDENT", "TEACHER", "PARENT", "ADMIN");
  private static final Set<String> VALID_STATUSES = Set.of("ACTIVE", "INACTIVE", "LOCKED");
  private static final Set<String> VALID_APPROVALS =
      Set.of("NOT_APPLICABLE", "PENDING", "APPROVED", "REJECTED");
  private static final Set<String> VALID_DECISIONS = Set.of("APPROVED", "REJECTED");

  private final AdminAuthService auth;
  private final AdminUserRepository repo;

  public AdminUserService(AdminAuthService auth, AdminUserRepository repo) {
    this.auth = auth;
    this.repo = repo;
  }

  private long requireAdmin(HttpSession session) {
    long actorId = auth.mfaUser(session);
    if (!repo.activeAdmin(actorId)) throw new AuthenticationRequiredException();
    return actorId;
  }

  @Transactional(readOnly = true)
  public List<AdminUserSummary> listUsers(
      HttpSession session,
      String role,
      String status,
      String teacherApprovalStatus,
      String query) {
    requireAdmin(session);
    String normalizedRole = normalizeOptional(role, VALID_ROLES, "Vai trò lọc không hợp lệ.");
    String normalizedStatus =
        normalizeOptional(status, VALID_STATUSES, "Trạng thái lọc không hợp lệ.");
    String normalizedApproval =
        normalizeOptional(
            teacherApprovalStatus, VALID_APPROVALS, "Trạng thái duyệt giáo viên không hợp lệ.");
    return repo.listUsers(normalizedRole, normalizedStatus, normalizedApproval, query).stream()
        .map(this::toSummary)
        .toList();
  }

  @Transactional
  public AdminUserSummary updateStatus(
      HttpSession session, long userId, UpdateUserStatusRequest request) {
    long actorId = requireAdmin(session);
    String nextStatus = request.status().trim().toUpperCase(Locale.ROOT);
    if (!VALID_STATUSES.contains(nextStatus)) {
      throw new IllegalArgumentException("Trạng thái tài khoản không hợp lệ.");
    }
    if (actorId == userId && !"ACTIVE".equals(nextStatus)) {
      throw new IllegalArgumentException(
          "Không thể tự khóa hoặc tạm ngưng tài khoản quản trị đang đăng nhập.");
    }
    var existing = repo.findById(userId, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy tài khoản.");
    String previousStatus = String.valueOf(existing.get("status"));
    if (!previousStatus.equals(nextStatus)) {
      repo.updateStatus(userId, nextStatus);
      repo.audit(
          actorId,
          userId,
          "ADMIN_USER_STATUS_UPDATED",
          "{\"previousStatus\":\"" + previousStatus + "\",\"nextStatus\":\"" + nextStatus + "\"}");
    }
    return toSummary(repo.findById(userId, false));
  }

  @Transactional
  public AdminUserSummary reviewTeacher(
      HttpSession session, long userId, ReviewTeacherRequest request) {
    long actorId = requireAdmin(session);
    String decision = request.decision().trim().toUpperCase(Locale.ROOT);
    if (!VALID_DECISIONS.contains(decision)) {
      throw new IllegalArgumentException("Quyết định duyệt giáo viên phải là APPROVED hoặc REJECTED.");
    }
    var existing = repo.findById(userId, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy tài khoản.");
    if (!"TEACHER".equals(existing.get("role"))) {
      throw new IllegalArgumentException("Chỉ có thể phê duyệt tài khoản có vai trò giáo viên.");
    }
    String previousApproval = String.valueOf(existing.get("teacher_approval_status"));
    repo.reviewTeacher(userId, decision, actorId);
    repo.audit(
        actorId,
        userId,
        "ADMIN_TEACHER_APPROVAL_REVIEWED",
        "{\"previousApprovalStatus\":\""
            + previousApproval
            + "\",\"decision\":\""
            + decision
            + "\"}");
    return toSummary(repo.findById(userId, false));
  }

  @Transactional
  public AdminUserSummary updateRole(
      HttpSession session, long userId, UpdateUserRoleRequest request) {
    long actorId = requireAdmin(session);
    String nextRole = request.role().trim().toUpperCase(Locale.ROOT);
    if (!VALID_ROLES.contains(nextRole)) {
      throw new IllegalArgumentException("Vai trò tài khoản không hợp lệ.");
    }
    if (actorId == userId && !"ADMIN".equals(nextRole)) {
      throw new IllegalArgumentException(
          "Không thể tự thay đổi vai trò của tài khoản quản trị đang đăng nhập.");
    }
    var existing = repo.findById(userId, true);
    if (existing == null) throw new IllegalArgumentException("Không tìm thấy tài khoản.");
    String previousRole = String.valueOf(existing.get("role"));
    if (!previousRole.equals(nextRole)) {
      String approvalStatus = "TEACHER".equals(nextRole) ? "APPROVED" : "NOT_APPLICABLE";
      Long reviewer = "TEACHER".equals(nextRole) ? actorId : null;
      repo.updateRole(userId, nextRole, approvalStatus, reviewer);
      repo.audit(
          actorId,
          userId,
          "ADMIN_USER_ROLE_UPDATED",
          "{\"previousRole\":\"" + previousRole + "\",\"nextRole\":\"" + nextRole + "\"}");
    }
    return toSummary(repo.findById(userId, false));
  }

  private String normalizeOptional(String value, Set<String> allowed, String errorMessage) {
    if (value == null || value.isBlank()) return null;
    String normalized = value.trim().toUpperCase(Locale.ROOT);
    if (!allowed.contains(normalized)) throw new IllegalArgumentException(errorMessage);
    return normalized;
  }

  private AdminUserSummary toSummary(Map<String, Object> row) {
    return new AdminUserSummary(
        ((Number) row.get("id")).longValue(),
        String.valueOf(row.get("username")),
        (String) row.get("email"),
        (String) row.get("full_name"),
        String.valueOf(row.get("role")),
        String.valueOf(row.get("status")),
        row.get("grade_id") instanceof Number n ? n.longValue() : null,
        (String) row.get("grade_name"),
        row.get("email_verified_at") != null,
        String.valueOf(row.get("teacher_approval_status")),
        instant(row.get("teacher_reviewed_at")),
        (String) row.get("teacher_reviewed_by"),
        instant(row.get("created_at")));
  }

  private Instant instant(Object value) {
    if (value instanceof Date date) return date.toInstant();
    if (value instanceof java.time.OffsetDateTime date) return date.toInstant();
    return null;
  }
}
