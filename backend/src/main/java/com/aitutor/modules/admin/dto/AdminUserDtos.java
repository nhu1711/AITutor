package com.aitutor.modules.admin.dto;

import jakarta.validation.constraints.NotBlank;
import java.time.Instant;

public final class AdminUserDtos {
  private AdminUserDtos() {}

  public record AdminUserSummary(
      long id,
      String username,
      String email,
      String fullName,
      String role,
      String status,
      Long gradeId,
      String gradeName,
      boolean emailVerified,
      String teacherApprovalStatus,
      Instant teacherReviewedAt,
      String teacherReviewedBy,
      Instant createdAt) {}

  public record UpdateUserStatusRequest(@NotBlank String status) {}

  public record UpdateUserRoleRequest(@NotBlank String role) {}

  public record ReviewTeacherRequest(@NotBlank String decision) {}
}
