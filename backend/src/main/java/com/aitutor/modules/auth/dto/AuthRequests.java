package com.aitutor.modules.auth.dto;

import jakarta.validation.constraints.*;

public final class AuthRequests {
  private AuthRequests() {}

  public record Register(
      @NotBlank @Pattern(regexp = "STUDENT|TEACHER|PARENT") String role,
      @NotBlank @Pattern(regexp = "[A-Za-z0-9_.-]{3,80}") String username,
      @NotBlank @Email String email,
      @NotBlank
          @Pattern(
              regexp = "(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{10,128}",
              message = "Password must contain upper-case, lower-case, and numeric characters")
          String password,
      @NotBlank String confirmPassword) {}

  public record Otp(
      @NotBlank @Email String email, @NotBlank @Pattern(regexp = "\\d{6}") String code) {}

  public record EmailAddress(@NotBlank @jakarta.validation.constraints.Email String email) {}

  public record Login(@NotBlank String identifier, @NotBlank String password) {}

  public record Reset(
      @NotBlank
          @Pattern(
              regexp = "(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{10,128}",
              message = "Password must contain upper-case, lower-case, and numeric characters")
          String password,
      @NotBlank String confirmPassword) {}

  public record Change(
      @NotBlank String currentPassword,
      @NotBlank
          @Pattern(
              regexp = "(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{10,128}",
              message = "Password must contain upper-case, lower-case, and numeric characters")
          String newPassword,
      @NotBlank String confirmPassword) {}

  public record OAuthCompleteRegistration(
      @NotBlank @Pattern(regexp = "STUDENT|TEACHER|PARENT") String role,
      @NotBlank @Pattern(regexp = "[A-Za-z0-9_.-]{3,80}") String username) {}
}
