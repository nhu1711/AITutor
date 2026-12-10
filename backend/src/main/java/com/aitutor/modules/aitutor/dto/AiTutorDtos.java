package com.aitutor.modules.aitutor.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class AiTutorDtos {
  private AiTutorDtos() {}

  public record AiTutorMessageItem(
      long id,
      int turnNumber,
      String role,
      String requestType,
      String responseType,
      Integer supportLevel,
      String message,
      String outcome,
      Instant createdAt) {}

  public record AiTutorStateResponse(
      boolean available,
      boolean enabled,
      boolean emergencyDisabled,
      String unavailableReason,
      String skillCode,
      int maxSupportLevel,
      int currentSupportLevel,
      int maxTurns,
      int usedTurns,
      String sessionStatus,
      List<String> quickReplies,
      List<AiTutorMessageItem> messages) {}

  public record AiTutorInteractRequest(
      @NotBlank String requestType, @Size(max = 1000) String studentMessage) {}

  public record AiTutorInteractResponse(
      String outcome,
      String responseType,
      Integer supportLevel,
      String message,
      boolean requiresStudentResponse,
      List<String> quickReplies,
      int usedTurns,
      int maxTurns,
      String sessionStatus,
      AiTutorMessageItem interaction) {}
}
