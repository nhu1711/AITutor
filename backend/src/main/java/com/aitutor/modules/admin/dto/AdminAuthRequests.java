package com.aitutor.modules.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public final class AdminAuthRequests {
  private AdminAuthRequests() {}

  public record Login(@NotBlank String identifier, @NotBlank String password) {}

  public record Totp(@NotBlank @Pattern(regexp = "\\d{6}") String code) {}

  public record RecoveryCode(@NotBlank @Pattern(regexp = "\\d{8}") String code) {}
}
