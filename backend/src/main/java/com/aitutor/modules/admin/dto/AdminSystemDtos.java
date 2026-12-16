package com.aitutor.modules.admin.dto;

import java.time.Instant;
import java.util.List;

public final class AdminSystemDtos {
  private AdminSystemDtos() {}

  public record AdminAuditLogItem(
      long id,
      Long actorUserId,
      String actorFullName,
      String actorEmail,
      String action,
      String metadataJson,
      Instant createdAt) {}

  public record AdminAuditLogPageResponse(
      List<AdminAuditLogItem> items,
      long totalCount,
      int page,
      int pageSize,
      int totalPages) {}

  public record AdminDashboardSummaryResponse(
      long totalUsers,
      long activeStudents,
      long pendingTeachers,
      long publishedLessons,
      long approvedMaterials,
      long publishedAssessmentSets,
      boolean aiTutorEnabled,
      boolean aiTutorEmergencyDisabled,
      long totalAiSessions,
      long totalAiTokens,
      List<AdminAuditLogItem> recentAuditLogs) {}
}
