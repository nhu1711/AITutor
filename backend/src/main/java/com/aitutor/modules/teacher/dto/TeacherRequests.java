package com.aitutor.modules.teacher.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class TeacherRequests {
  private TeacherRequests() {}

  public record CreateClass(
      @NotBlank @Size(max = 120) String name,
      @NotNull @Positive Long gradeId,
      @Size(max = 15) String schoolYear) {}

  public record UpdateClass(
      @NotBlank @Size(max = 120) String name,
      @Size(max = 15) String schoolYear) {}

  public record EnrollStudent(@NotBlank @Size(max = 80) String username) {}

  public record CreateAssignment(
      @NotNull @Positive Long classroomId,
      @NotBlank @Size(max = 150) String title,
      @Size(max = 1000) String description,
      @NotBlank String kind,
      @NotEmpty List<@NotNull @Positive Long> contentIds,
      @NotEmpty List<@NotNull @Positive Long> studentIds,
      Instant availableFrom,
      Instant dueAt) {}

  public record UpdatePracticeAssignment(
      @NotNull @Positive Long classroomId,
      @NotBlank @Size(max = 150) String title,
      @Size(max = 1000) String description,
      @NotEmpty List<@NotNull @Positive Long> contentIds,
      @NotEmpty List<@NotNull @Positive Long> studentIds,
      Instant availableFrom,
      Instant dueAt) {}

  public record CreateAssessmentAssignment(
      @NotNull @Positive Long classroomId,
      @NotBlank @Size(max = 150) String title,
      @Size(max = 1000) String description,
      @NotEmpty List<@NotNull @Positive Long> exerciseIds,
      @NotEmpty List<@NotNull @Positive Long> studentIds,
      Instant availableFrom,
      @NotNull Instant dueAt) {}
}
