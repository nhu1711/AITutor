package com.aitutor.modules.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class AdminErrorDtos {
  private AdminErrorDtos() {}

  public record MappedSkill(long id, String code, String name, String topicName) {}

  public record AdminErrorType(
      long id,
      String code,
      String name,
      String description,
      long evidenceCount,
      List<MappedSkill> skills) {}

  public record AdminSkillOption(
      long id, String code, String name, String topicName, String reviewStatus) {}

  public record CreateErrorTypeRequest(
      @NotBlank @Size(max = 40) String code,
      @NotBlank @Size(max = 200) String name,
      @Size(max = 1000) String description,
      List<Long> skillIds) {}

  public record UpdateErrorTypeRequest(
      @NotBlank @Size(max = 200) String name,
      @Size(max = 1000) String description) {}

  public record UpdateErrorTypeSkillsRequest(@NotNull List<Long> skillIds) {}
}
