package com.aitutor.modules.admin.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class AdminAiTutorConfigDtos {
  private AdminAiTutorConfigDtos() {}

  public record AiTutorConfigVersionItem(
      long id,
      int versionNumber,
      boolean enabled,
      String disableMode,
      boolean emergencyDisabled,
      List<Long> allowedGradeIds,
      List<Long> allowedTopicIds,
      List<String> allowedSkillCodes,
      int maxSupportLevel,
      List<String> allowedStrategies,
      int maxTurnsPerAttempt,
      int maxStudentMessageChars,
      int timeoutMs,
      boolean allowApprovedHintFallback,
      String changeSummary,
      Long updatedById,
      String updatedByEmail,
      Instant createdAt,
      boolean active) {}

  public record GradeOption(long id, int gradeNumber, String name) {}

  public record TopicOption(long id, long gradeId, String code, String name) {}

  public record SkillOption(long id, long gradeId, String code, String name, String reviewStatus) {}

  public record MandatoryGuardrail(String code, String title, String description) {}

  public record AiTutorConfigCurrentResponse(
      AiTutorConfigVersionItem activeConfig,
      boolean emergencyDisabled,
      List<GradeOption> grades,
      List<TopicOption> topics,
      List<SkillOption> skills,
      List<String> supportedStrategies,
      List<MandatoryGuardrail> mandatoryGuardrails) {}

  public record UpdateAiTutorConfigRequest(
      @NotNull @Min(1) Integer expectedVersion,
      @NotNull Boolean enabled,
      List<Long> allowedGradeIds,
      List<Long> allowedTopicIds,
      @NotEmpty List<String> allowedSkillCodes,
      @NotNull @Min(1) @Max(3) Integer maxSupportLevel,
      @NotEmpty List<String> allowedStrategies,
      @NotNull @Min(1) @Max(20) Integer maxTurnsPerAttempt,
      @NotNull @Min(50) @Max(1000) Integer maxStudentMessageChars,
      @NotNull @Min(1000) @Max(30000) Integer timeoutMs,
      @NotNull Boolean allowApprovedHintFallback,
      @Size(max = 500) String changeSummary) {}

  public record EmergencyDisableRequest(
      @NotNull @Min(1) Integer expectedVersion, @Size(max = 500) String reason) {}

  public record RestoreDefaultsRequest(
      @NotNull @Min(1) Integer expectedVersion, @Size(max = 500) String reason) {}

  public record AiTutorSkillMetricItem(
      String skillCode, String skillName, long sessionCount, long interactionCount) {}

  public record AiTutorMetricsResponse(
      long totalSessions,
      long totalResponses,
      long aiGeneratedCount,
      long fallbackCount,
      long safetyBlockedCount,
      long outOfScopeCount,
      long unavailableCount,
      int avgLatencyMs,
      List<AiTutorSkillMetricItem> topSkills) {}

  public record AiTutorUserTokenUsageItem(
      long userId,
      String maskedLabel,
      String fullName,
      String username,
      String role,
      long sessionCount,
      long interactionCount,
      long promptTokens,
      long candidateTokens,
      long totalTokens) {}

  public record AiTutorTokenUsageResponse(
      long totalPromptTokens,
      long totalCandidateTokens,
      long totalTokens,
      long activeAiUsers,
      List<AiTutorUserTokenUsageItem> users) {}
}
